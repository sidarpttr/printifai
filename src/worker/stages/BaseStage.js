/**
 * Base Stage Template
 * All stages should follow this pattern for consistency
 */

class BaseStage {
    constructor(stageName) {
        this.stageName = stageName;
    }

    /**
     * Standard stage execution method
     * @param {Object} params - Stage parameters
     * @param {string} params.pipelineId - Pipeline ID
     * @param {string} params.stageName - Current stage name
     * @param {Object} params.previousData - Data from previous stage
     * @param {Object} params.config - User configuration
     * @param {Object} params.services - Available services
     * @returns {Object} Standardized stage result
     */
    async execute({ pipelineId, stageName, previousData, config, services }) {
        const { pipelineService } = services;

        try {
            // 1. Log stage start
            console.log(
                ` Starting ${stageName} stage for pipeline ${pipelineId}`
            );

            // 2. Update status to processing
            await this.updateStatus(
                pipelineService,
                pipelineId,
                stageName,
                "processing",
                10
            );

            // 3. Execute stage-specific logic
            const result = await this.processStage({
                pipelineId,
                stageName,
                previousData,
                config,
                services,
            });

            // 4. Update status to completed
            await this.updateStatus(
                pipelineService,
                pipelineId,
                stageName,
                "completed",
                100,
                result
            );

            // 5. Log completion
            console.log(
                ` Completed ${stageName} stage for pipeline ${pipelineId}`
            );

            // 6. Return standardized result
            return {
                ...previousData, // Preserve all previous data
                ...result, // Add new stage results
                timestamp: new Date().toISOString(),
            };
        } catch (error) {
            console.error(` Error in ${stageName} stage:`, error);
            await this.updateStatus(
                pipelineService,
                pipelineId,
                stageName,
                "failed",
                null,
                { error: error.message }
            );
            throw error;
        }
    }

    /**
     * Update stage status in Firebase
     */
    async updateStatus(
        pipelineService,
        pipelineId,
        stageName,
        status,
        progress,
        result = null
    ) {
        await pipelineService.updateStageStatus(
            pipelineId,
            stageName,
            status,
            progress,
            result
        );
    }

    /**
     * Stage-specific processing logic - to be overridden by each stage
     */
    async processStage({
        pipelineId,
        stageName,
        previousData,
        config,
        services,
    }) {
        throw new Error("processStage method must be implemented by subclass");
    }
}

module.exports = BaseStage;
