/**
 * Simplified and Centralized Stage Manager
 * Handles pipeline configuration and orchestration
 */

class StageManager {
    constructor() {
        // Simple, linear pipeline configuration
        this.stageOrder = [
            "imageAnalysis",
            "imageGeneration",
            "product",
            "publishing",
        ];

        this.stageConfigs = {
            imageAnalysis: {
                name: "imageAnalysis",
                displayName: "Image Analysis",
                description: "Analyze uploaded image with AI",
                maxRetries: 3,
                timeout: 120000, // 2 minutes
                estimatedDuration: 30000, // 30 seconds
            },

            imageGeneration: {
                name: "imageGeneration",
                displayName: "Image Generation",
                description: "Generate AI image using Google Imagen",
                maxRetries: 3,
                timeout: 300000, // 5 minutes
                estimatedDuration: 120000, // 2 minutes
            },
            product: {
                name: "product",
                displayName: "Product Metadata",
                description: "Generate product info with AI",
                maxRetries: 2,
                timeout: 90000, // 1.5 minutes
                estimatedDuration: 30000, // 30 seconds
            },
            publishing: {
                name: "publishing",
                displayName: "Store Publishing",
                description: "Publish product to Printify store",
                maxRetries: 2,
                timeout: 60000, // 1 minute
                estimatedDuration: 20000, // 20 seconds
            },
        };
    }

    /**
     * Get stage configuration
     */
    getStageConfig(stageName) {
        const config = this.stageConfigs[stageName];
        if (!config) {
            throw new Error(`Unknown stage: ${stageName}`);
        }
        return config;
    }

    /**
     * Get next stage in pipeline
     */
    getNextStage(currentStage) {
        const currentIndex = this.stageOrder.indexOf(currentStage);
        if (currentIndex === -1) {
            throw new Error(`Invalid current stage: ${currentStage}`);
        }
        if (currentIndex >= this.stageOrder.length - 1) {
            return null; // Final stage
        }
        return this.stageOrder[currentIndex + 1];
    }

    /**
     * Get previous stage in pipeline
     */
    getPreviousStage(currentStage) {
        const currentIndex = this.stageOrder.indexOf(currentStage);
        if (currentIndex <= 0) return null;
        return this.stageOrder[currentIndex - 1];
    }

    /**
     * Check if stage is final
     */
    isFinalStage(stageName) {
        return this.getNextStage(stageName) === null;
    }

    /**
     * Get total estimated duration for entire pipeline
     */
    getEstimatedTotalDuration() {
        return this.stageOrder.reduce((total, stageName) => {
            return total + this.stageConfigs[stageName].estimatedDuration;
        }, 0);
    }

    /**
     * Create standardized pipeline data structure
     */
    createPipelineData(initialData = {}) {
        return {
            // Temel
            imageUrl: initialData.imageUrl || null,
            originalImageUrl:
                initialData.originalImageUrl || initialData.imageUrl || null,

            // Yapayzeka prompt
            generatedPrompt: initialData.generatedPrompt || null,
            enhancedPrompt: initialData.enhancedPrompt || null,
            refinedPrompt: initialData.refinedPrompt || null,
            cleanedPrompt: initialData.cleanedPrompt || null,

            // Görüntü işleem için
            printifyImageId: initialData.printifyImageId || null,
            printifyImageUrl: initialData.printifyImageUrl || null,
            aiImageUrl: initialData.aiImageUrl || null,

            // Ürün bilgi
            productTitle: initialData.productTitle || null,
            productDescription: initialData.productDescription || null,
            productTags: initialData.productTags || [],
            productCategory: initialData.productCategory || null,

            // yayın
            productId: initialData.productId || null,
            productUrl: initialData.productUrl || null,
            isPublished: initialData.isPublished || false,

            // config
            config: initialData.config || {},
            timestamp: new Date().toISOString(),
        };
    }

    /**
     * Validate pipeline configuration
     */
    validatePipeline() {
        const errors = [];

        // Check if all stages have configs
        for (const stageName of this.stageOrder) {
            if (!this.stageConfigs[stageName]) {
                errors.push(`Missing config for stage: ${stageName}`);
            }
        }

        // Check for circular dependencies
        const visited = new Set();
        for (const stageName of this.stageOrder) {
            if (visited.has(stageName)) {
                errors.push(`Duplicate stage in order: ${stageName}`);
            }
            visited.add(stageName);
        }

        return {
            isValid: errors.length === 0,
            errors,
        };
    }

    /**
     * Calculate overall pipeline progress
     */
    calculateOverallProgress(stageStatuses = {}) {
        let totalProgress = 0;
        let completedStages = 0;

        for (const stageName of this.stageOrder) {
            const stageStatus = stageStatuses[stageName];
            if (!stageStatus) continue;

            if (stageStatus.status === "completed") {
                totalProgress += 100;
                completedStages++;
            } else if (
                stageStatus.status === "running" &&
                stageStatus.progress
            ) {
                totalProgress += stageStatus.progress;
            }
        }

        return Math.round(totalProgress / this.stageOrder.length);
    }
}

// Export singleton instance
module.exports = new StageManager();
