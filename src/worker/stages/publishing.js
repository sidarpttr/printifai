const BaseStage = require("./BaseStage");

class PublishingStage extends BaseStage {
    constructor() {
        super("publishing");
    }

    async processStage({
        pipelineId,
        stageName,
        previousData,
        config,
        services,
    }) {
        const { printifyService, pipelineService } = services;

        const printifyImageId = previousData?.printifyImageId;
        if (!printifyImageId) {
            throw new Error("PrintifyImageId is required for publishing stage");
        }

        const productTitle =
            previousData?.productTitle || "AI Generated Design";
        const productDescription =
            previousData?.productDescription || "Beautiful AI generated design";
        const tags = previousData?.productTags || ["creative", "design", "ai"];

        console.log(`Ürün paylaşılıyor: "${productTitle}"`);

        await this.updateStatus(
            pipelineService,
            pipelineId,
            stageName,
            "creating",
            30
        );

        const productData = {
            title: productTitle,
            description: productDescription,
            tags: tags,
            images: [printifyImageId],
            blueprint_id: config.productType === "mug" ? 384 : 384,
            print_provider_id: 1,
        };

        const productResult = await printifyService.createProduct(productData);

        console.log(`Ürün oluşturuldu: ${productResult.id}`);

        await this.updateStatus(
            pipelineService,
            pipelineId,
            stageName,
            "publishing",
            70
        );

        let publishResult = null;
        if (config.autoPublish !== false) {
            try {
                publishResult = await printifyService.publishProduct(
                    productResult.id
                );
                console.log(`Ürün yayınlandı`);
            } catch (publishError) {
                console.warn(`Ürün yayınlamada hata: ${publishError.message}`);
            }
        }

        const publishingResult = {
            productId: productResult.id,
            productUrl:
                productResult.url ||
                `https://printify.com/app/products/${productResult.id}`,
            isPublished: publishResult ? true : false,
            publishedAt: publishResult ? new Date().toISOString() : null,
            storeUrl: publishResult?.store_url || null,
            productHandle: productResult.handle || null,
            productMetadata: {
                blueprint_id: productData.blueprint_id,
                print_provider_id: productData.print_provider_id,
                created_at: productResult.created_at,
            },
        };

        return publishingResult;
    }
}

// Export as function for backward compatibility
module.exports = async (params) => {
    const stage = new PublishingStage();
    return await stage.execute(params);
};
