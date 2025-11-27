const BaseStageResult = require("./BaseStageResult");

/**
 * Product Metadata Generation Stage Result
 * Stage 4: Generates product metadata (title, description, tags) from image
 */
class ProductMetadataResult extends BaseStageResult {
    constructor(data = {}) {
        super("product", 4, data);

        this.productTitle = data.productTitle || null;
        this.productDescription = data.productDescription || null;
        this.productTags = data.productTags || [];
        this.productCategory = data.productCategory || null;
        this.targetAudience = data.targetAudience || null;
        this.keyFeatures = data.keyFeatures || [];
        this.aiAnalysisRaw = data.aiAnalysisRaw || null;
        this.imageUrl = data.imageUrl || null;
    }

    validate() {
        const baseValidation = super.validate();
        const errors = [...baseValidation.errors];

        if (this.success) {
            if (!this.productTitle || this.productTitle.trim().length === 0) {
                errors.push("Product title is missing or empty");
            }

            if (this.productTitle && this.productTitle.length > 100) {
                errors.push("Product title exceeds maximum length (100 chars)");
            }

            if (
                !this.productDescription ||
                this.productDescription.trim().length === 0
            ) {
                errors.push("Product description is missing or empty");
            }

            if (
                this.productDescription &&
                this.productDescription.length > 500
            ) {
                errors.push(
                    "Product description exceeds maximum length (500 chars)"
                );
            }

            if (
                !this.productTags ||
                !Array.isArray(this.productTags) ||
                this.productTags.length === 0
            ) {
                errors.push("Product tags are missing or invalid");
            }

            if (this.productTags && this.productTags.length > 10) {
                errors.push("Too many product tags (max 10)");
            }
        }

        return {
            isValid: errors.length === 0,
            errors: errors,
        };
    }

    static success(data) {
        return new ProductMetadataResult({
            ...data,
            success: true,
            timestamp: new Date().toISOString(),
        });
    }

    toObject() {
        return {
            ...super.toObject(),
            productTitle: this.productTitle,
            productDescription: this.productDescription,
            productTags: this.productTags,
            productCategory: this.productCategory,
            targetAudience: this.targetAudience,
            keyFeatures: this.keyFeatures,
            aiAnalysisRaw: this.aiAnalysisRaw,
            imageUrl: this.imageUrl,
        };
    }
}

module.exports = ProductMetadataResult;
