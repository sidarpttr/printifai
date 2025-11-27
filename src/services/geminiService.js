const { GoogleGenerativeAI } = require("@google/generative-ai");
const axios = require("axios");
const CustomError = require("../utils/CustomError");

class GeminiService {
    constructor() {
        this.apiKey = process.env.GEMINI_API_KEY;

        if (!this.apiKey) {
            console.warn("GEMINI_API_KEY not found in environment variables");
            this.genAI = null; // API Key yoksa objeyi null yap
            return;
        }

        this.genAI = new GoogleGenerativeAI(this.apiKey);

        // Model adlarını güncel ve hatasız olanlarla değiştiriyoruz:
        this.textModelName = "gemini-2.5-flash"; // Metin ve hızlı işler
        this.visionModelName = "gemini-2.5-flash"; // Görsel analiz

        // Modelleri alıyoruz
        this.textModel = this.genAI.getGenerativeModel({
            model: this.textModelName,
        });
        this.visionModel = this.genAI.getGenerativeModel({
            model: this.visionModelName,
        });
    }

    /**
     * Check API status and configuration
     * @private
     */
    _checkApiStatus() {
        if (!this.apiKey) {
            throw new CustomError("Gemini API key not configured", 500);
        }
        if (!this.genAI) {
            throw new CustomError("Gemini AI not initialized", 500);
        }
    }

    /**
     * Create a GenerativePart object from file data
     * @private
     */
    _fileToGenerativePart(base64Data, mimeType) {
        return {
            inlineData: {
                data: base64Data,
                mimeType: mimeType,
            },
        };
    }

    /**
     * Analyze image and generate creative prompt
     */
    async analyzeImageAndGeneratePrompt(imageUrl, designType = "creative") {
        try {
            this._checkApiStatus();

            const imageResponse = await axios.get(imageUrl, {
                responseType: "arraybuffer",
                timeout: 30000,
                maxContentLength: 10 * 1024 * 1024,
            });

            const imageBase64 = Buffer.from(imageResponse.data).toString(
                "base64"
            );
            const mimeType =
                imageResponse.headers["content-type"] || "image/jpeg";

            const imagePart = this._fileToGenerativePart(imageBase64, mimeType);

            const prompt = `Conduct a comprehensive and highly detailed analysis of the provided image, structuring your report under the following headings and subheadings:

IMAGE ANALYSIS

    Main Subjects, Objects, Structures, Shapes: Provide a thorough description of the primary subjects, prominent objects (animate and inanimate), structural elements, and the dominant geometric or organic shapes visible in the image.

    Materials and Textures: Detail the materials (e.g., wood, metal, water, feather, fabric) and distinct textures (e.g., smooth, rough, feathered, reflective) of the surfaces and objects within the image.

    Lighting Conditions and Atmosphere: Characterize the type, intensity, and direction of lighting (e.g., natural, artificial, direct, indirect). Describe the overall atmosphere conveyed by the lighting (e.g., calm, dramatic, joyful, melancholic), noting any prominent highlights and shadows.

    Color Palette with Approximate Hex Values: Identify the dominant colors within the image and, where feasible, provide an approximate hexadecimal value (#RRGGBB format) for each. Specify which elements or areas correspond to each color.

    Composition and Perspective: Explain the arrangement of main elements (e.g., central, asymmetrical, horizontal, vertical), the framing, the viewpoint or perspective (e.g., bird's-eye, eye-level, worm's-eye), and any discernible sense of depth (e.g., horizon line, vanishing points).

    Repeated Patterns or Architectural Motifs: Indicate whether there are any repeating patterns, rhythmic structures, or distinct architectural motifs present in the image.

    Emotional Tone and Environment: Describe the emotional tone (e.g., serenity, tension, curiosity) the image conveys to the viewer and characterize the environment or setting where the image takes place (e.g., natural, urban, indoor).

Ensure your analysis is objective, descriptive, and strictly focused on the physical and visual attributes perceived within the image, refraining from personal interpretations or subjective opinions.
`;

            // Görsel analizini çalıştır
            const result = await this.visionModel.generateContent([
                prompt,
                imagePart,
            ]);

            if (!result || !result.response) {
                throw new Error("Invalid response from Gemini API");
            }

            const analysisText = result.response.text().trim();

            if (!analysisText || analysisText.length < 50) {
                throw new Error("Analysis response too short or empty");
            }

            return {
                success: true,
                prompt: analysisText,
                analysis: analysisText,
                originalImage: imageUrl,
                designType,
                model: this.visionModelName,
            };
        } catch (error) {
            console.error("Error generating prompt with Gemini:", {
                message: error.message,
                imageUrl: imageUrl?.substring(0, 100),
                designType,
                stack: error.stack?.substring(0, 200),
            });

            if (
                error.code === "ECONNABORTED" ||
                error.message.includes("timeout")
            ) {
                throw new CustomError(
                    "Image download timeout - image too large or server slow",
                    408
                );
            }

            if (error.message.includes("Invalid response")) {
                throw new CustomError(
                    "Gemini API returned invalid response",
                    502
                );
            }

            throw new CustomError(
                `Failed to analyze image: ${error.message}`,
                500
            );
        }
    }

    /**
     * Analyze image with custom prompt
     */
    async analyzeImageWithPrompt(imageUrl, customPrompt) {
        try {
            this._checkApiStatus();

            // Download image and convert to base64
            const imageResponse = await axios.get(imageUrl, {
                responseType: "arraybuffer",
                timeout: 30000,
                maxContentLength: 10 * 1024 * 1024,
            });

            const imageBase64 = Buffer.from(imageResponse.data).toString(
                "base64"
            );
            const mimeType =
                imageResponse.headers["content-type"] || "image/jpeg";

            const imagePart = this._fileToGenerativePart(imageBase64, mimeType);

            // Analyze image with custom prompt
            const result = await this.visionModel.generateContent([
                customPrompt,
                imagePart,
            ]);

            if (!result || !result.response) {
                throw new Error("Invalid response from Gemini API");
            }

            const analysisText = result.response.text().trim();

            if (!analysisText || analysisText.length < 10) {
                throw new Error("Analysis response too short or empty");
            }

            return analysisText;
        } catch (error) {
            console.error("Error analyzing image with custom prompt:", {
                message: error.message,
                imageUrl: imageUrl?.substring(0, 100),
                promptLength: customPrompt?.length || 0,
            });

            if (
                error.code === "ECONNABORTED" ||
                error.message.includes("timeout")
            ) {
                throw new CustomError(
                    "Image download timeout - image too large or server slow",
                    408
                );
            }

            if (error.message.includes("Invalid response")) {
                throw new CustomError(
                    "Gemini API returned invalid response",
                    502
                );
            }

            throw new CustomError(
                `Failed to analyze image with prompt: ${error.message}`,
                500
            );
        }
    }
}

module.exports = new GeminiService();
