const { Worker } = require("bullmq");
const Redis = require("ioredis");
require("dotenv").config();

//Firebase
const admin = require("firebase-admin");
try {
    if (admin.apps.length === 0) {
        admin.initializeApp({
            credential: admin.credential.cert({
                projectId: process.env.FIREBASE_PROJECT_ID,
                privateKeyId: process.env.FIREBASE_PRIVATE_KEY_ID,
                privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(
                    /\\n/g,
                    "\n"
                ),
                clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
                clientId: process.env.FIREBASE_CLIENT_ID,
            }),
            databaseURL: process.env.FIREBASE_DATABASE_URL,
        });
        console.log("firebase başarıyla başlatıldı (WORKER)");
    }
} catch (error) {
    console.error("firebase başlatırken hatası (WORKER):", error);
    process.exit(1);
}

const StageManager = require("./StageManager");
const stageProcessors = require("./stages");
const { MemoryCache } = require("./memoryCache");

const geminiService = require("../services/geminiService");
const aiService = require("../services/aiService");
const printifyService = require("../services/printifyService");
const pipelineService = require("../services/pipelineService");

// Redis
const redis = new Redis({
    host: process.env.REDIS_HOST || "localhost",
    port: process.env.REDIS_PORT || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
});

const cache = new MemoryCache();

/**
 * Ana işlemci
 */
const processStage = async (job) => {
    const { pipelineId, stageName, ...jobData } = job.data;

    try {
        console.log(` ${stageName} başladı - ${pipelineId}`);
        console.log(Object.keys(jobData).join(", "));

        const cachedData = cache.getPreviousData(pipelineId, stageName, {});

        const mergedData = StageManager.createPipelineData({
            ...cachedData,
            ...jobData,
        });

        // aşama işlemcisini çağırıyoz
        const processor = stageProcessors[stageName];
        if (!processor) {
            throw new Error(`bilinmeyen: ${stageName}`);
        }

        const result = await processor({
            pipelineId,
            stageName,
            previousData: mergedData,
            config: mergedData.config || {},
            services: {
                geminiService,
                aiService,
                printifyService,
                pipelineService,
            },
        });

        console.log(`${stageName} başarılı`);
        console.log(`çıktı: ${Object.keys(result).join(", ")}`);

        cache.store(pipelineId, stageName, result);

        const nextStage = StageManager.getNextStage(stageName);

        if (nextStage) {
            console.log(`sonraki aşama: ${nextStage}`);
            console.log("---------------------------");
            console.log("---------------------------");
            console.log("---------------------------");
            await pipelineService.startStage(nextStage, pipelineId, result);
        } else {
            console.log(`pipeline ${pipelineId} bitti!`);

            await pipelineService.completePipeline(pipelineId, {
                success: true,
                completedAt: new Date().toISOString(),
                finalResult: result,
            });
        }

        return result;
    } catch (error) {
        console.error(`Hata: ${stageName}:`, error.message);
        console.error(`stack trace:`, error.stack);

        await handleStageError(pipelineId, stageName, error);
        throw error;
    }
};

const handleStageError = async (pipelineId, stageName, error) => {
    try {
        await pipelineService.updateStageStatus(
            pipelineId,
            stageName,
            "failed",
            null,
            { error: error.message }
        );

        await pipelineService.failPipeline(
            pipelineId,
            `Stage ${stageName} failed: ${error.message}`
        );

        console.log(
            ` Marked ${stageName} as failed for pipeline ${pipelineId}`
        );
    } catch (dbError) {
        console.warn(` Failed to update pipeline status:`, dbError.message);
    }
};

//worker oluşturma
const workers = StageManager.stageOrder.map((stageName) => {
    const stageConfig = StageManager.getStageConfig(stageName);

    const worker = new Worker(stageName, processStage, {
        connection: redis,
        concurrency: 1,
    });

    worker.on("completed", (job) => {
        console.log(` ${stageConfig.displayName} job ${job.id} completed!`);
    });

    worker.on("failed", (job, err) => {
        console.error(
            ` ${stageConfig.displayName} job ${job?.id} failed: ${err.message}`
        );
    });

    worker.on("progress", (job, progress) => {
        console.log(` ${stageConfig.displayName} job ${job.id}: ${progress}%`);
    });

    worker.on("error", (err) => {
        console.error(` ${stageConfig.displayName} Worker error:`, err.message);
    });

    return worker;
});

const shutdown = async (signal) => {
    try {
        await Promise.all(workers.map((worker) => worker.close()));
        await redis.quit();
        console.log("workerlar kapndı");
        process.exit(0);
    } catch (error) {
        console.error("Kapatırken hataa:", error);
        process.exit(1);
    }
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

module.exports = { workers };
