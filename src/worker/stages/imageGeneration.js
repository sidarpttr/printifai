const BaseStage = require("./BaseStage");

class ImageGenerationStage extends BaseStage {
    constructor() {
        super("imageGeneration");
    }

    async processStage({
        pipelineId,
        stageName,
        previousData,
        config,
        services,
    }) {
        const { aiService, printifyService, pipelineService } = services;

        const prompt = previousData?.generatedPrompt;

        if (!prompt) {
            throw new Error("Görüntü oluşturma adımında prompt yok");
        }

        console.log(
            `Görüntü oluşturuluyor, prompt: "${prompt.substring(0, 100)}..."`
        );

        await this.updateStatus(
            pipelineService,
            pipelineId,
            stageName,
            "generating",
            30
        );

        const imageResult = await aiService.generateImageFromPrompt(
            prompt,
            config?.aiStyle || "none"
        );

        console.log(`Görüntü başarıyla oluşturuldu: ${imageResult.imageUrl}`);

        await this.updateStatus(
            pipelineService,
            pipelineId,
            stageName,
            "uploading",
            70
        );

        // Görüntüyü Printifyaa yükle
        const uploadResult = await printifyService.uploadImage(
            imageResult.imageUrl,
            {
                fileName: `ai_design_${pipelineId}_${Date.now()}.png`,
            }
        );

        console.log(`Görüntü Printify'a yüklendi, ID: ${uploadResult.imageId}`);

        const generationResult = {
            ...previousData, // Preserve all previous data
            aiImageUrl: imageResult.imageUrl,
            printifyImageId: uploadResult.imageId,
            printifyImageUrl: uploadResult.imageUrl,
            generatedImageUrl: uploadResult.imageUrl, // For next stages
            usedPrompt: prompt,
            aiStyle: config?.aiStyle || "none",
            generationMetadata: {
                generatedAt: new Date().toISOString(),
                model: imageResult.model || "imagen",
                dimensions: imageResult.dimensions || "1024x1024",
            },
        };

        return generationResult;
    }
}

// Export as function for backward compatibility
module.exports = async (params) => {
    const stage = new ImageGenerationStage();
    return await stage.execute(params);
};
