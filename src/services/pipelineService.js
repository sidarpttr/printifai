const { Queue } = require("bullmq");
const Redis = require("ioredis");
const admin = require("firebase-admin");
const CustomError = require("../utils/CustomError");
const StageManager = require("../worker/StageManager");

class PipelineService {
    constructor() {
        this.redis = new Redis({
            host: process.env.REDIS_HOST || "localhost",
            port: process.env.REDIS_PORT || 6379,
            password: process.env.REDIS_PASSWORD || undefined,
            maxRetriesPerRequest: null,
            enableReadyCheck: false,
            lazyConnect: true,
        });

        try {
            this.db = admin.firestore();
            this.db.settings({ ignoreUndefinedProperties: true });
        } catch (error) {
            console.error("Firestore initialization error:", error);
            throw new Error("Failed to initialize Firestore");
        }

        this.queues = {};
        StageManager.stageOrder.forEach((stageName) => {
            this.queues[stageName] = new Queue(stageName, {
                connection: this.redis,
            });
        });

        const validation = StageManager.validatePipeline();
        if (!validation.isValid) {
            console.error("Pipeline validation errors:", validation.errors);
            throw new Error("Pipeline configuration is invalid");
        }
    }

    async startPipeline(imageUrl, config = {}) {
        const pipelineId = `pipeline_${Date.now()}_${Math.random()
            .toString(36)
            .substr(2, 9)}`;

        try {
            const stages = {};
            StageManager.stageOrder.forEach((stageName) => {
                stages[stageName] = { status: "pending", progress: 0 };
            });

            await this.createPipelineRecord(pipelineId, {
                originalImageUrl: imageUrl,
                config,
                status: "started",
                stages,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
            });

            const firstStage = StageManager.stageOrder[0];

            const initialData = StageManager.createPipelineData({
                imageUrl,
                originalImageUrl: imageUrl,
                config,
                pipelineId,
            });

            await this.startStage(firstStage, pipelineId, initialData);

            const estimatedMinutes = Math.ceil(
                StageManager.getEstimatedTotalDuration() / 60000
            );

            return {
                success: true,
                pipelineId,
                status: "started",
                message: "AI design pipeline initiated - Full product creation",
                estimatedTime: `${estimatedMinutes} minutes`,
                totalStages: Object.keys(stages).length,
                stages: StageManager.stageOrder.map(
                    (s) => StageManager.getStageConfig(s).displayName
                ),
                description:
                    "Complete AI pipeline: Image analysis → Prompt generation → AI image creation → Product metadata → Store publishing",
            };
        } catch (error) {
            throw new CustomError(
                `Pipeline start failed: ${error.message}`,
                500
            );
        }
    }

    /**
     * Start a specific pipeline stage
     */
    async startStage(stageName, pipelineId, data) {
        try {
            const stageConfig = StageManager.getStageConfig(stageName);

            const job = await this.queues[stageName].add(
                `${stageName}-${pipelineId}`,
                {
                    pipelineId,
                    stageName,
                    ...data,
                },
                {
                    attempts: stageConfig.maxRetries,
                    backoff: {
                        type: "exponential",
                        delay: 2000,
                    },
                    removeOnComplete: 20,
                    removeOnFail: 10,
                    jobId: `${pipelineId}-${stageName}-${Date.now()}`,
                }
            );

            await this.updateStageStatus(pipelineId, stageName, "running", 0);
            return job;
        } catch (error) {
            throw new CustomError(
                `Failed to start stage ${stageName}: ${error.message}`,
                500
            );
        }
    }

    /**
     * Complete a stage and trigger next stage
     */
    async completeStage(pipelineId, stageName, result, nextStage = null) {
        try {
            const stageConfig = StageManager.getStageConfig(stageName);

            // Create proper result object if it's not already one
            let stageResult;
            try {
                stageResult = StageManager.createSuccessResult(
                    stageName,
                    result
                );

                // Validate the result
                const validation = StageManager.validateStageResult(
                    stageName,
                    stageResult
                );
                if (!validation.isValid) {
                    console.warn(
                        ` Stage result validation failed for ${stageName}:`,
                        validation.errors
                    );
                }
            } catch (validationError) {
                console.warn(
                    `Could not validate stage result for ${stageName}:`,
                    validationError.message
                );
                stageResult = result;
            }

            // Store complete result in cache
            await this._storeResultInCache(pipelineId, stageName, stageResult);

            await this.updateStageStatus(
                pipelineId,
                stageName,
                "completed",
                100,
                stageResult
            );

            console.log(
                `Completed stage "${stageConfig.displayName}" for pipeline ${pipelineId}`
            );

            // Determine next stage
            const actualNextStage =
                nextStage || StageManager.getNextStage(stageName);

            if (actualNextStage) {
                // Start next stage
                await this.startStage(actualNextStage, pipelineId, {
                    ...result,
                    previousStage: stageName,
                });
            } else {
                // Final stage - mark pipeline as completed
                await this.completePipeline(pipelineId, stageResult);
            }
        } catch (error) {
            console.error(`Error completing stage ${stageName}:`, error);
            await this.failStage(pipelineId, stageName, error.message);
        }
    }

    /**
     * Fail a stage and potentially retry or fail entire pipeline
     */
    async failStage(pipelineId, stageName, error) {
        try {
            await this.updateStageStatus(
                pipelineId,
                stageName,
                "failed",
                null,
                { error }
            );

            // Check if we should retry or fail the entire pipeline
            const pipeline = await this.getPipelineStatus(pipelineId);
            const stage = pipeline.stages[stageName];

            if ((stage.retryCount || 0) < 2) {
                // Retry the stage
                setTimeout(() => {
                    this.retryStage(pipelineId, stageName);
                }, 5000);
            } else {
                // Fail entire pipeline
                await this.failPipeline(
                    pipelineId,
                    `Stage ${stageName} failed: ${error}`
                );
            }
        } catch (err) {
            console.error(`Error handling stage failure:`, err);
        }
    }

    /**
     * Get pipeline status with all stages
     */
    async getPipelineStatus(pipelineId) {
        try {
            const doc = await this.db
                .collection("pipelines")
                .doc(pipelineId)
                .get();

            if (!doc.exists) {
                throw new CustomError("Pipeline not found", 404);
            }

            const data = doc.data();

            // Calculate overall progress using StageManager
            const overallProgress = StageManager.calculateOverallProgress(
                data.stages
            );

            return {
                success: true,
                pipeline: {
                    id: pipelineId,
                    ...data,
                    overallProgress,
                },
            };
        } catch (error) {
            throw new CustomError(
                `Failed to get pipeline status: ${error.message}`,
                500
            );
        }
    }

    /**
     * Cancel entire pipeline
     */
    async cancelPipeline(pipelineId) {
        try {
            // Cancel all pending jobs in all queues
            for (const [stageName, queue] of Object.entries(this.queues)) {
                const jobs = await queue.getJobs(["waiting", "active"]);
                for (const job of jobs) {
                    if (job.data.pipelineId === pipelineId) {
                        await job.remove();
                        console.log(
                            `Cancelled ${stageName} job for pipeline ${pipelineId}`
                        );
                    }
                }
            }

            // Update pipeline status
            await this.db.collection("pipelines").doc(pipelineId).update({
                status: "cancelled",
                cancelledAt: admin.firestore.FieldValue.serverTimestamp(),
            });

            return {
                success: true,
                pipelineId,
                message: "Pipeline cancelled successfully",
            };
        } catch (error) {
            throw new CustomError(
                `Failed to cancel pipeline: ${error.message}`,
                500
            );
        }
    }

    /**
     * Get pipeline statistics
     */
    async getPipelineStats() {
        try {
            const stats = {};

            for (const [stageName, queue] of Object.entries(this.queues)) {
                const waiting = await queue.getWaiting();
                const active = await queue.getActive();
                const completed = await queue.getCompleted();
                const failed = await queue.getFailed();

                stats[stageName] = {
                    waiting: waiting.length,
                    active: active.length,
                    completed: completed.length,
                    failed: failed.length,
                };
            }

            return {
                success: true,
                queueStats: stats,
            };
        } catch (error) {
            throw new CustomError(
                `Failed to get pipeline stats: ${error.message}`,
                500
            );
        }
    }

    async createPipelineRecord(pipelineId, data) {
        try {
            const sanitizedData = this._sanitizeForFirestore(data);

            await this.db
                .collection("pipelines")
                .doc(pipelineId)
                .set(sanitizedData);
        } catch (error) {
            console.error("Error creating pipeline record:", error);
            throw error;
        }
    }

    /**
     * Aggressively sanitize data for Firestore - flatten complex objects
     */
    _sanitizeForFirestore(obj, depth = 0) {
        // Prevent infinite recursion and limit depth
        if (depth > 3) return "[Complex Object]";

        if (obj === null || obj === undefined) return null;

        // Primitive types are safe
        if (typeof obj !== "object") return obj;

        // Arrays - sanitize each item
        if (Array.isArray(obj)) {
            return obj.map((item) =>
                this._sanitizeForFirestore(item, depth + 1)
            );
        }

        // Special Firebase objects
        if (
            obj.constructor &&
            obj.constructor.name &&
            (obj.constructor.name.includes("FieldValue") ||
                obj.constructor.name.includes("Timestamp"))
        ) {
            return obj; // Keep Firebase special objects as-is
        }

        // Regular objects - be very aggressive about flattening
        const sanitized = {};

        for (const [key, value] of Object.entries(obj)) {
            if (value === undefined) continue;

            if (
                typeof value === "object" &&
                value !== null &&
                !Array.isArray(value)
            ) {
                // For any nested object, check if it's simple enough
                const keys = Object.keys(value);
                const isVerySimple =
                    keys.length <= 5 &&
                    keys.every(
                        (k) => typeof value[k] !== "object" || value[k] === null
                    );

                if (isVerySimple && depth < 2) {
                    // Only allow very simple nested objects at shallow depth
                    sanitized[key] = this._sanitizeForFirestore(
                        value,
                        depth + 1
                    );
                } else {
                    // Convert complex objects to a simple string representation
                    try {
                        const jsonStr = JSON.stringify(value);
                        // If JSON is too long, truncate it
                        sanitized[key] =
                            jsonStr.length > 500
                                ? jsonStr.substring(0, 500) + "..."
                                : jsonStr;
                    } catch (e) {
                        sanitized[key] = "[Unserializable Object]";
                    }
                }
            } else {
                sanitized[key] = this._sanitizeForFirestore(value, depth + 1);
            }
        }

        return sanitized;
    }

    /**
     * Ultra-safe method - convert everything to primitive values
     */
    _ultraSafeForFirestore(obj) {
        if (obj === null || obj === undefined) return null;

        if (typeof obj !== "object") return obj;

        if (Array.isArray(obj)) {
            return obj.map((item) => {
                if (typeof item === "object" && item !== null) {
                    return JSON.stringify(item);
                }
                return item;
            });
        }

        // Special Firebase objects
        if (
            obj.constructor &&
            obj.constructor.name &&
            (obj.constructor.name.includes("FieldValue") ||
                obj.constructor.name.includes("Timestamp"))
        ) {
            return obj;
        }

        const flattened = {};
        for (const [key, value] of Object.entries(obj)) {
            if (value === undefined) continue;

            if (typeof value === "object" && value !== null) {
                // Convert ALL objects to strings
                try {
                    flattened[key] = JSON.stringify(value);
                } catch (e) {
                    flattened[key] = "[Object]";
                }
            } else {
                flattened[key] = value;
            }
        }

        return flattened;
    }

    async updateStageStatus(
        pipelineId,
        stageName,
        status,
        progress,
        result = null
    ) {
        try {
            const updateData = {};
            updateData[`stages.${stageName}.status`] = status;

            if (progress !== null) {
                updateData[`stages.${stageName}.progress`] = progress;
            }

            if (result) {
                const simpleResult = {};

                if (typeof result.aiImageUrl === "string") {
                    simpleResult.imageUrl = result.aiImageUrl;
                }
                if (typeof result.printifyImageId === "string") {
                    simpleResult.printifyImageId = result.printifyImageId;
                }
                if (typeof result.productTitle === "string") {
                    simpleResult.productTitle = result.productTitle;
                }
                if (typeof result.status === "string") {
                    simpleResult.status = result.status;
                }

                if (typeof result.productId === "string") {
                    simpleResult.productId = result.productId;
                }
                if (typeof result.productDescription === "string") {
                    simpleResult.productDescription = result.productDescription;
                }
                if (Array.isArray(result.tags)) {
                    simpleResult.tagCount = result.tags.length;
                }
                if (typeof result.productUrl === "string") {
                    simpleResult.productUrl = result.productUrl;
                }

                if (result.generatedPrompt) simpleResult.hasPrompt = true;
                if (result.refinedPrompt) simpleResult.hasRefinedPrompt = true;
                if (result.analysis) simpleResult.hasAnalysis = true;
                if (result.generatedMetadata)
                    simpleResult.hasProductMetadata = true;
                if (result.isPublished) simpleResult.isPublished = true;

                updateData[`stages.${stageName}.result`] = simpleResult;
            }

            updateData[`stages.${stageName}.updatedAt`] =
                admin.firestore.FieldValue.serverTimestamp();

            console.log(` Updating stage ${stageName} with simple data only`);

            await this.db
                .collection("pipelines")
                .doc(pipelineId)
                .update(updateData);
        } catch (error) {
            console.error(
                `Failed to update stage ${stageName} for pipeline ${pipelineId}:`,
                error
            );
            throw new CustomError(
                `Failed to update stage status: ${error.message}`,
                500
            );
        }
    }

    /**
     * Emergency method - update only status and progress, no result objects
     */
    async updateStageStatusSimple(
        pipelineId,
        stageName,
        status,
        progress = null
    ) {
        try {
            const updateData = {};
            updateData[`stages.${stageName}.status`] = status;

            if (progress !== null) {
                updateData[`stages.${stageName}.progress`] = progress;
            }

            updateData[`stages.${stageName}.updatedAt`] =
                admin.firestore.FieldValue.serverTimestamp();

            console.log(
                ` Simple update for stage ${stageName} (status: ${status}, progress: ${progress})`
            );

            await this.db
                .collection("pipelines")
                .doc(pipelineId)
                .update(updateData);

            console.log(` Simple update successful for stage ${stageName}`);
        } catch (error) {
            console.error(
                ` Even simple update failed for ${stageName}:`,
                error
            );
            throw error;
        }
    }

    async completePipeline(pipelineId, finalResult) {
        const sanitizedResult = this._sanitizeForFirestore(finalResult);

        await this.db.collection("pipelines").doc(pipelineId).update({
            status: "completed",
            finalResult: sanitizedResult,
            completedAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        console.log(` Pipeline ${pipelineId} completed successfully!`);
    }

    async failPipeline(pipelineId, error) {
        await this.db
            .collection("pipelines")
            .doc(pipelineId)
            .update({
                status: "failed",
                error:
                    typeof error === "string"
                        ? error
                        : error.message || "Unknown error",
                failedAt: admin.firestore.FieldValue.serverTimestamp(),
            });

        console.log(` Pipeline ${pipelineId} failed: ${error}`);
    }

    /**
     * Get pipeline result/details
     */
    async getPipelineResult(pipelineId) {
        try {
            const doc = await this.db
                .collection("pipelines")
                .doc(pipelineId)
                .get();

            if (!doc.exists) {
                throw new CustomError("Pipeline not found", 404);
            }

            const data = doc.data();

            return {
                success: true,
                pipeline: {
                    id: pipelineId,
                    ...data,
                },
            };
        } catch (error) {
            throw new CustomError(
                `Failed to get pipeline result: ${error.message}`,
                500
            );
        }
    }

    /**
     * Delete pipeline
     */
    async deletePipeline(pipelineId) {
        try {
            // First check if pipeline exists
            const doc = await this.db
                .collection("pipelines")
                .doc(pipelineId)
                .get();

            if (!doc.exists) {
                throw new CustomError("Pipeline not found", 404);
            }

            // Cancel pipeline if still running
            const data = doc.data();
            if (data.status === "running" || data.status === "pending") {
                await this.cancelPipeline(pipelineId);
            }

            // Delete from Firestore
            await this.db.collection("pipelines").doc(pipelineId).delete();

            return {
                success: true,
                pipelineId,
                message: "Pipeline deleted successfully",
            };
        } catch (error) {
            if (error instanceof CustomError) {
                throw error;
            }
            throw new CustomError(
                `Failed to delete pipeline: ${error.message}`,
                500
            );
        }
    }

    /**
     * Store detailed result in Redis cache
     */
    async _storeResultInCache(pipelineId, stageName, result) {
        try {
            const cacheKey = `pipeline:${pipelineId}:${stageName}:result`;
            await this.redis.setex(cacheKey, 86400, JSON.stringify(result)); // 24 hours TTL
            console.log(` Cached result for ${stageName}: ${cacheKey}`);
        } catch (error) {
            console.warn(
                `Failed to cache result for ${stageName}:`,
                error.message
            );
            // Don't throw - caching is optional
        }
    }

    /**
     * Get detailed result from Redis cache
     */
    async getResultFromCache(pipelineId, stageName) {
        try {
            const cacheKey = `pipeline:${pipelineId}:${stageName}:result`;
            const cachedResult = await this.redis.get(cacheKey);
            return cachedResult ? JSON.parse(cachedResult) : null;
        } catch (error) {
            console.warn(
                `Failed to get cached result for ${stageName}:`,
                error.message
            );
            return null;
        }
    }

    /**
     * Extract only essential metadata for Firebase storage
     */
    _extractMinimalMetadata(result) {
        const minimal = {};

        // Only store simple, essential fields
        if (result.aiImageUrl) minimal.imageUrl = result.aiImageUrl;
        if (result.printifyImageId)
            minimal.printifyImageId = result.printifyImageId;
        if (result.generatedPrompt) minimal.hasPrompt = true;
        if (result.refinedPrompt) minimal.hasRefinedPrompt = true;
        if (result.productTitle) minimal.productTitle = result.productTitle;
        if (result.status) minimal.status = result.status;

        // Store simple counters/flags only
        if (result.analysis) {
            minimal.hasAnalysis = true;
            if (result.analysis.objects)
                minimal.objectsCount = result.analysis.objects.length;
            if (result.analysis.environment)
                minimal.environment = result.analysis.environment;
            if (result.analysis.mood) minimal.mood = result.analysis.mood;
        }

        minimal.timestamp = new Date().toISOString();
        minimal.cached = true; // Flag to indicate full data is in cache

        return minimal;
    }

    /**
     * Get complete stage result (from cache + Firebase metadata)
     */
    async getCompleteStageResult(pipelineId, stageName) {
        try {
            // Try to get from cache first
            const cachedResult = await this.getResultFromCache(
                pipelineId,
                stageName
            );
            if (cachedResult) {
                console.log(
                    ` Retrieved complete result from cache for ${stageName}`
                );
                return cachedResult;
            }

            // Fallback to Firebase minimal data
            const pipeline = await this.getPipelineStatus(pipelineId);
            const stageData = pipeline.stages?.[stageName];

            console.log(
                ` Using minimal result from Firebase for ${stageName} (cache miss)`
            );
            return stageData?.result || {};
        } catch (error) {
            console.error(
                `Failed to get complete result for ${stageName}:`,
                error.message
            );
            return {};
        }
    }
}

module.exports = new PipelineService();
