const BaseStageResult = require("./BaseStageResult");

/**
 * Publishing Stage Result
 * Stage 5: Creates final product on Printify platform
 */
class PublishingResult extends BaseStageResult {
    constructor(data = {}) {
        super("publishing", 5, data);

        this.productId = data.productId || null;
        this.productUrl = data.productUrl || null;
        this.printifyProductData = data.printifyProductData || null;
        this.shopId = data.shopId || null;
        this.blueprintId = data.blueprintId || null;
        this.printProviderId = data.printProviderId || null;
        this.variants = data.variants || [];
        this.isPublished = data.isPublished || false;
        this.publishingError = data.publishingError || null;
    }

    validate() {
        const baseValidation = super.validate();
        const errors = [...baseValidation.errors];

        if (this.success) {
            if (!this.productId) {
                errors.push("Product ID is missing");
            }

            if (!this.printifyProductData) {
                errors.push("Printify product data is missing");
            }

            if (!this.shopId) {
                errors.push("Shop ID is missing");
            }

            if (!this.blueprintId) {
                errors.push("Blueprint ID is missing");
            }

            if (!this.printProviderId) {
                errors.push("Print provider ID is missing");
            }

            if (
                !this.variants ||
                !Array.isArray(this.variants) ||
                this.variants.length === 0
            ) {
                errors.push("Product variants are missing or invalid");
            }
        }

        return {
            isValid: errors.length === 0,
            errors: errors,
        };
    }

    static success(data) {
        return new PublishingResult({
            ...data,
            success: true,
            timestamp: new Date().toISOString(),
        });
    }

    toObject() {
        return {
            ...super.toObject(),
            productId: this.productId,
            productUrl: this.productUrl,
            printifyProductData: this.printifyProductData,
            shopId: this.shopId,
            blueprintId: this.blueprintId,
            printProviderId: this.printProviderId,
            variants: this.variants,
            isPublished: this.isPublished,
            publishingError: this.publishingError,
        };
    }
}

module.exports = PublishingResult;
