const BaseStageResult = require("./BaseStageResult");

class ImageAnalysisResult extends BaseStageResult {
    constructor(data = {}) {
        super("imageAnalysis", 1, data);

        this.generatedPrompt = data.generatedPrompt || null;
        this.analysisData = data.analysisData || null;
        this.imageUrl = data.imageUrl || null;
        this.analysisMetadata = data.analysisMetadata || {};
    }

    validate() {
        const baseValidation = super.validate();
        const errors = [...baseValidation.errors];

        if (this.success) {
            if (
                !this.generatedPrompt ||
                this.generatedPrompt.trim().length === 0
            ) {
                errors.push("Generated prompt is missing or empty");
            }

            if (!this.analysisData) {
                errors.push("Analysis data is missing");
            }

            if (!this.imageUrl) {
                errors.push("Image URL is missing");
            }
        }

        return {
            isValid: errors.length === 0,
            errors: errors,
        };
    }

    static success(data) {
        return new ImageAnalysisResult({
            ...data,
            success: true,
            timestamp: new Date().toISOString(),
        });
    }

    toObject() {
        return {
            ...super.toObject(),
            generatedPrompt: this.generatedPrompt,
            analysisData: this.analysisData,
            imageUrl: this.imageUrl,
            analysisMetadata: this.analysisMetadata,
        };
    }
}

module.exports = ImageAnalysisResult;
