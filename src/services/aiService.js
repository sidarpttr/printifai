const axios = require("axios");
const FormData = require("form-data");
const CustomError = require("../utils/CustomError");

class AIService {
    constructor() {
        this.googleApiKey = process.env.GOOGLE_API_KEY;
        this.googleProjectId = process.env.GOOGLE_PROJECT_ID;

        if (!this.googleApiKey) {
            console.warn("GOOGLE_API_KEY not found in environment variables");
        }

        if (!this.googleProjectId) {
            console.warn(
                "GOOGLE_PROJECT_ID not found in environment variables"
            );
        }
    }

    /**
     * Generate image using Google Imagen (Main method)
     */
    async generateImageFromPrompt(prompt, { style = "none" } = {}) {
        try {
            if (!this.googleApiKey || !this.googleProjectId) {
                throw new CustomError(
                    "Google API credentials not configured",
                    500
                );
            }

            const endpoint = `https://us-central1-aiplatform.googleapis.com/v1/projects/${this.googleProjectId}/locations/us-central1/publishers/google/models/imagegeneration:predict`;

            // Burada kendi clean fonksiyonunu gerçekten kullan
            const basePrompt = this._cleanPromptForImagen(prompt);
            const styleText = style === "none" ? "" : `, in ${style} style`;

            const qualityText =
                "high quality, detailed, well-lit, visually appealing";

            const finalPrompt =
                `${basePrompt}${styleText}, ${qualityText}`.slice(0, 400);

            const safetyFilterLevel = "block_few";

            const personGeneration = "allow_adult";

            const requestBody = {
                instances: [
                    {
                        prompt: finalPrompt,
                    },
                ],
                parameters: {
                    sampleCount: 1,
                    aspectRatio: "3:4",
                    safetyFilterLevel,
                    personGeneration,
                },
            };

            const response = await axios.post(endpoint, requestBody, {
                headers: {
                    Authorization: `Bearer ${await this.getGoogleAccessToken()}`,
                    "Content-Type": "application/json",
                },
            });

            console.log("Google Imagen API Response:", {
                status: response.status,
                hasData: !!response.data,
                hasPredictions: !!(response.data && response.data.predictions),
                predictionsLength: response.data?.predictions?.length || 0,
                dataKeys: response.data ? Object.keys(response.data) : [],
            });

            if (
                !response.data ||
                !response.data.predictions ||
                response.data.predictions.length === 0
            ) {
                console.error(
                    " Invalid response from Google Imagen:",
                    response.data
                );
                throw new Error("Invalid response from Google Imagen API");
            }

            const imageBase64 = response.data.predictions[0].bytesBase64Encoded;

            return {
                success: true,
                imageBase64,
                imageUrl: `data:image/png;base64,${imageBase64}`,
                prompt,
                style,
                model: "google-imagen",
            };
        } catch (error) {
            console.error(
                "Error generating image with Google Imagen:",
                error.response?.data || error.message
            );
            throw new CustomError(
                "Failed to generate image with Google Imagen",
                500
            );
        }
    }

    /**
     * Get Google Cloud access token
     */
    async getGoogleAccessToken() {
        try {
            const { GoogleAuth } = require("google-auth-library");
            const path = require("path");

            const keyFilePath =
                process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH ||
                "./config/google-service-account.json";
            const fullPath = path.resolve(keyFilePath);

            const auth = new GoogleAuth({
                keyFile: fullPath,
                scopes: ["https://www.googleapis.com/auth/cloud-platform"],
            });

            const authClient = await auth.getClient();
            const accessToken = await authClient.getAccessToken();

            return accessToken.token;
        } catch (error) {
            console.error("Error getting Google access token:", error.message);
            throw new CustomError(
                "Failed to authenticate with Google Cloud",
                500
            );
        }
    }

    /**
     * Alternative: Use DALL-E for image generation
     */
    async generateImageWithDalle(prompt, size = "1024x1024") {
        try {
            const response = await axios.post(
                "https://api.openai.com/v1/images/generations",
                {
                    model: "dall-e-3",
                    prompt: prompt,
                    n: 1,
                    size: size,
                    quality: "hd",
                },
                {
                    headers: {
                        Authorization: `Bearer ${this.openaiApiKey}`,
                        "Content-Type": "application/json",
                    },
                }
            );

            const imageUrl = response.data.data[0].url;

            return {
                success: true,
                imageUrl,
                prompt,
                model: "dall-e-3",
                size,
            };
        } catch (error) {
            console.error(
                "Error generating image with DALL-E:",
                error.response?.data || error.message
            );
            throw new CustomError(
                "Failed to generate AI image with DALL-E",
                500
            );
        }
    }

    /**
     * Clean and shorten prompt for Google Imagen API
     * @private
     */
    _cleanPromptForImagen(rawPrompt) {
        // Remove problematic words for content policy
        const problematicWords = [
            "unsettling",
            "disturbing",
            "scary",
            "frightening",
            "horror",
            "violence",
            "weapon",
            "blood",
            "death",
            "kill",
            "murder",
            "darkened",
            "shadowed",
            "obscured",
            "theatrical",
            "dramatic",
        ];

        let cleanedPrompt = rawPrompt;

        // Remove problematic words
        problematicWords.forEach((word) => {
            const regex = new RegExp(`\\b${word}\\b`, "gi");
            cleanedPrompt = cleanedPrompt.replace(regex, "");
        });

        // Extract main subject description more smartly
        const sections = cleanedPrompt.split("\n\n");
        let mainDescription = "";
        let colors = "";

        for (const section of sections) {
            const sectionLower = section.toLowerCase();

            // Get main subjects section
            if (
                sectionLower.includes("main subjects") ||
                sectionLower.includes("objects")
            ) {
                // Extract key description, remove section headers
                const content = section.replace(/^\s*[^:]*:\s*/i, "");
                const sentences = content.split(".").slice(0, 3);
                mainDescription = sentences.join(".").trim();
            }

            // Get color information
            if (sectionLower.includes("color")) {
                const colorMatches = section.match(
                    /black|white|red|blue|green|yellow|orange|purple|pink|brown|grey|gray/gi
                );
                colors = colorMatches
                    ? [...new Set(colorMatches)].slice(0, 3).join(", ")
                    : "";
            }
        }

        // Build smart prompt
        let finalPrompt = mainDescription.substring(0, 200).trim();

        if (colors) {
            finalPrompt += `, ${colors} colors`;
        }

        // Fallback if extraction failed - use original but cleaned
        if (!finalPrompt || finalPrompt.length < 30) {
            finalPrompt = rawPrompt
                .replace(
                    /IMAGE ANALYSIS|Main Subjects|Objects|Materials|Lighting|Color Palette|Composition|Emotional Tone/gi,
                    ""
                )
                .replace(/\s+/g, " ")
                .substring(0, 200)
                .trim();
        }

        // Clean up formatting
        finalPrompt = finalPrompt
            .replace(/\s+/g, " ")
            .replace(/[^\w\s,.-]/g, " ")
            .replace(/\s*,\s*/g, ", ")
            .trim();

        console.log(
            ` Cleaned prompt: "${finalPrompt}" (${finalPrompt.length} chars)`
        );
        console.log(` Original was: ${rawPrompt.length} chars`);

        return finalPrompt;
    }
}

module.exports = new AIService();
