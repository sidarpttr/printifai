class MemoryCache {
    constructor() {
        this.cache = new Map();
    }

    store(pipelineId, stageName, data) {
        const key = `${pipelineId}:${stageName}`;
        this.cache.set(key, data);
    }

    get(pipelineId, stageName) {
        const key = `${pipelineId}:${stageName}`;
        const data = this.cache.get(key);
        return data || {};
    }

    getPreviousData(pipelineId, stageName, previousResult) {
        const previousStages = {
            promptGeneration: "imageAnalysis",
            imageGeneration: "promptGeneration",
            product: "imageGeneration",
            publishing: "product",
        };

        const prevStageName = previousStages[stageName];
        if (prevStageName) {
            const cachedData = this.get(pipelineId, prevStageName);
            return { ...previousResult, ...cachedData };
        }

        return previousResult;
    }

    clear(pipelineId) {
        const keysToDelete = [];
        for (const key of this.cache.keys()) {
            if (key.startsWith(`${pipelineId}:`)) {
                keysToDelete.push(key);
            }
        }
        keysToDelete.forEach((key) => this.cache.delete(key));
    }
}

module.exports = { MemoryCache };
