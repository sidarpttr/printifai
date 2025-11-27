const BaseStage = require("./BaseStage");

class ProductStage extends BaseStage {
    async processStage(data) {
        const { services, config, pipelineId } = data;
        const { printifyService, geminiService } = services;

        console.log(`Ürünleştirme başladı - ${pipelineId}`);

        if (!data.generatedImageUrl) {
            throw new Error("Görüntü urlsii bulunamadı");
        }

        const blueprintId = config.blueprint_id || 384;
        let productType = "product";

        try {
            productType = await printifyService.getProductTypeFromBlueprint(
                blueprintId
            );
        } catch (error) {
            console.warn(`Blueprint bulunamadı kullanılan -> ${error.message}`);
            productType = blueprintId === 384 ? "t-shirt" : "product";
        }

        console.log(`AI ile ürün analizi yapılıyor - ${productType}`);

        const aiAnalysisPrompt = `
Analyze this generated image for a ${productType} product on Printify.
Generate a catchy product title and 13 relevant tags for marketing.

Requirements:
- Title: Catchy, descriptive, max 50 characters
- Tags: 13 SEO-friendly tags, comma separated
- Focus on style, mood, colors, and target audience
- Make it marketable and appealing

Please respond in this exact JSON format:
{
    "title": "Generated Title Here",
    "tags": ["tag1", "tag2", "tag3", "tag4", "tag5", "tag6", "tag7", "tag8", "tag9", "tag10", "tag11", "tag12", "tag13"]
}
        `;

        let aiProductData;
        try {
            const aiResponse = await geminiService.analyzeImageWithPrompt(
                data.generatedImageUrl,
                aiAnalysisPrompt
            );

            const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                aiProductData = JSON.parse(jsonMatch[0]);
            } else {
                throw new Error("AI response format hatası");
            }

            console.log(`AI analizi tamamlandı title: ${aiProductData.title}`);
            console.log(`tags: ${aiProductData.tags.join(", ")}`);
        } catch (error) {
            console.warn(
                `ai analizi başarısız, varsayılan değerler kullanılıyor: ${error.message}`
            );
            aiProductData = {
                title: `AI Generated Design ${pipelineId}`,
                tags: [
                    "ai-art",
                    "digital",
                    "design",
                    "creative",
                    "modern",
                    "unique",
                    "custom",
                    "artwork",
                    "graphic",
                    "style",
                    "trending",
                    "cool",
                    "awesome",
                ],
            };
        }

        const productConfig = {
            title: aiProductData.title,
            description: `${aiProductData.title} - ${aiProductData.tags
                .slice(0, 5)
                .join(", ")}`,
            tags: aiProductData.tags,
            blueprint_id: config.productConfig?.blueprint_id || 384,
            print_provider_id: config.productConfig?.print_provider_id || 1,
            ...config.productConfig,
        };

        try {
            const productResult = await printifyService.createProduct({
                title: productConfig.title,
                description: productConfig.description,
                blueprint_id: productConfig.blueprint_id,
                print_provider_id: productConfig.print_provider_id,
                tags: productConfig.tags,
                imageUrl: data.generatedImageUrl,
                pipelineId,
            });

            console.log(`Ürün oluşturuldu: ${productResult.productId}`);
            console.log(`Title: ${productConfig.title}`);
            console.log(`Tags: ${productConfig.tags.join(", ")}`);

            return {
                ...data,
                productId: productResult.productId,
                productData: productResult.productData,
                productUrl: productResult.productUrl,
                productTitle: productConfig.title,
                productTags: productConfig.tags,
                productDescription: productConfig.description,
                printifyResponse: productResult,
            };
        } catch (error) {
            console.error(`Ürün oluşturma hatası:`, error.message);
            throw new Error(`Ürün oluşturma hatası: ${error.message}`);
        }
    }
}

module.exports = new ProductStage();
