const BaseStage = require("./BaseStage");

class ImageAnalysisStage extends BaseStage {
    constructor() {
        super("imageAnalysis");
    }

    async processStage({
        pipelineId,
        stageName,
        previousData,
        config,
        services,
    }) {
        const { geminiService, aiService } = services;
        const { imageUrl } = previousData;

        if (!imageUrl) {
            throw new Error("Image URL şart");
        }

        console.log(`Görsel analiz ediliyor: ${imageUrl}`);

        let promptResult = await geminiService.analyzeImageAndGeneratePrompt(
            imageUrl,
            config.designType || "creative"
        );

        const analysisResult = {
            generatedPrompt: promptResult.prompt,
            analysisData: promptResult.analysis,
            aiProvider: "gemini",
            designType: config.designType || "creative",
        };

        console.log(`Üretilen prompt: "${promptResult.prompt}"`);

        return analysisResult;
    }
}

module.exports = async (params) => {
    const stage = new ImageAnalysisStage();
    return await stage.execute(params);
};
