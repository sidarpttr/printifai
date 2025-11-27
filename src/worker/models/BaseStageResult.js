class BaseStageResult {
    constructor(stageName, stageNumber, data = {}) {
        this.stageName = stageName;
        this.stageNumber = stageNumber;
        this.success = data.success || false;
        this.error = data.error || null;
        this.timestamp = data.timestamp || new Date().toISOString();
        this.processingTime = data.processingTime || null;
        this.pipelineId = data.pipelineId || null;
    }

    validate() {
        const errors = [];

        if (!this.success) {
            errors.push("Stage marked as unsuccessful");
        }

        return {
            isValid: errors.length === 0,
            errors: errors,
        };
    }

    toObject() {
        return {
            stageName: this.stageName,
            stageNumber: this.stageNumber,
            success: this.success,
            error: this.error,
            timestamp: this.timestamp,
            processingTime: this.processingTime,
            pipelineId: this.pipelineId,
        };
    }

    static error(stageName, stageNumber, error, partialData = {}) {
        return new this(stageName, stageNumber, {
            ...partialData,
            success: false,
            error: error instanceof Error ? error.message : error,
            timestamp: new Date().toISOString(),
        });
    }
}

module.exports = BaseStageResult;
