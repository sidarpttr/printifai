const BaseStageResult = require("./BaseStageResult");

/**
 * Prompt Generation Stage Result
 * Stage 2: Processes image analysis and generates enhanced AI prompts
 */
class PromptGenerationResult extends BaseStageResult {
    constructor(data = {}) {
        super("promptGeneration", 2, data);

        this.enhancedPrompt = data.enhancedPrompt || null;
        this.cleanedPrompt = data.cleanedPrompt || null;
        this.promptMetadata = data.promptMetadata || {};
        this.originalAnalysis = data.originalAnalysis || null;
    }

    validate() {
        const baseValidation = super.validate();
        const errors = [...baseValidation.errors];

        if (this.success) {
            if (
                !this.enhancedPrompt ||
                this.enhancedPrompt.trim().length === 0
            ) {
                errors.push("Enhanced prompt is missing or empty");
            }

            if (!this.cleanedPrompt || this.cleanedPrompt.trim().length === 0) {
                errors.push("Cleaned prompt is missing or empty");
            }

            if (this.cleanedPrompt && this.cleanedPrompt.length > 400) {
                errors.push(
                    "Cleaned prompt exceeds maximum length (400 chars)"
                );
            }
        }

        return {
            isValid: errors.length === 0,
            errors: errors,
        };
    }

    static success(data) {
        return new PromptGenerationResult({
            ...data,
            success: true,
            timestamp: new Date().toISOString(),
        });
    }

    toObject() {
        return {
            ...super.toObject(),
            enhancedPrompt: this.enhancedPrompt,
            cleanedPrompt: this.cleanedPrompt,
            promptMetadata: this.promptMetadata,
            originalAnalysis: this.originalAnalysis,
        };
    }
}

module.exports = PromptGenerationResult;
