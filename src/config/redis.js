const Redis = require("ioredis");

let redisClient = null;

const initializeRedis = () => {
    try {
        redisClient = new Redis({
            host: process.env.REDIS_HOST || "localhost",
            port: process.env.REDIS_PORT || 6379,
            password: process.env.REDIS_PASSWORD || undefined,
            retryDelayOnFailover: 100,
            enableReadyCheck: false,
            maxRetriesPerRequest: null,
        });

        redisClient.on("connect", () => {
            console.log("Redis connected successfully");
        });

        redisClient.on("error", (err) => {
            console.error("Redis connection error:", err);
        });

        redisClient.on("ready", () => {
            console.log("Redis ready to accept commands");
        });

        return redisClient;
    } catch (error) {
        console.error("Redis initialization error:", error);
        throw error;
    }
};

const getRedisClient = () => {
    if (!redisClient) {
        throw new Error(
            "Redis client not initialized. Call initializeRedis() first."
        );
    }
    return redisClient;
};

module.exports = {
    initializeRedis,
    getRedisClient,
};
