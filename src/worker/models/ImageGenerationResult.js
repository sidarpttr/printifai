const BaseStageResult = require("./BaseStageResult");

/**
 * Image Generation Stage Result
 * Stage 3: Generates AI image using processed prompts
 */
class ImageGenerationResult extends BaseStageResult {
    constructor(data = {}) {
        super("imageGeneration", 3, data);

        this.generatedImagePath = data.generatedImagePath || null;
        this.uploadedImageId = data.uploadedImageId || null;
        this.printifyImageUrl = data.printifyImageUrl || null;
        this.imageMetadata = data.imageMetadata || {};
        this.usedPrompt = data.usedPrompt || null;
        this.generationConfig = data.generationConfig || {};
    }

    validate() {
        const baseValidation = super.validate();
        const errors = [...baseValidation.errors];

        if (this.success) {
            if (!this.generatedImagePath) {
                errors.push("Generated image path is missing");
            }

            if (!this.uploadedImageId) {
                errors.push("Printify image upload ID is missing");
            }

            if (!this.printifyImageUrl) {
                errors.push("Printify image URL is missing");
            }

            if (!this.usedPrompt || this.usedPrompt.trim().length === 0) {
                errors.push("Used prompt is missing");
            }
        }

        return {
            isValid: errors.length === 0,
            errors: errors,
        };
    }

    static success(data) {
        return new ImageGenerationResult({
            ...data,
            success: true,
            timestamp: new Date().toISOString(),
        });
    }

    toObject() {
        return {
            ...super.toObject(),
            generatedImagePath: this.generatedImagePath,
            uploadedImageId: this.uploadedImageId,
            printifyImageUrl: this.printifyImageUrl,
            imageMetadata: this.imageMetadata,
            usedPrompt: this.usedPrompt,
            generationConfig: this.generationConfig,
        };
    }
}

module.exports = ImageGenerationResult;
