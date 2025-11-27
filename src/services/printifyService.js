const axios = require("axios");
const FormData = require("form-data");
const CustomError = require("../utils/CustomError");

class PrintifyService {
    constructor() {
        this.apiKey = process.env.PRINTIFY_API_KEY;
        this.shopId = process.env.PRINTIFY_SHOP_ID;
        this.baseUrl = "https://api.printify.com/v1";

        if (!this.apiKey) {
            console.warn("PRINTIFY_API_KEY not found in environment variables");
        }

        if (!this.shopId) {
            console.warn("PRINTIFY_SHOP_ID not found in environment variables");
        }
    }

    get headers() {
        return {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
        };
    }

    /**
     * Upload image to Printify (accepts URL or base64)
     */
    async uploadImage(imageInput, options = {}) {
        try {
            const { fileName = "ai-generated-design.png" } = options;
            let imageBase64;

            // Check if input is URL, data URL, or base64
            if (imageInput.startsWith("http")) {
                // Download image and convert to base64
                console.log(
                    "Downloading image from URL for Printify upload..."
                );
                const imageResponse = await axios.get(imageInput, {
                    responseType: "arraybuffer",
                    timeout: 30000,
                    maxContentLength: 10 * 1024 * 1024, // 10MB limit
                });

                imageBase64 = Buffer.from(imageResponse.data).toString(
                    "base64"
                );
                console.log(
                    `Image downloaded and converted to base64 (${Math.round(
                        imageBase64.length / 1024
                    )}KB)`
                );
            } else if (imageInput.startsWith("data:image/")) {
                // Extract base64 from data URL
                console.log("Processing data URL for Printify upload...");
                const base64Index = imageInput.indexOf(",");
                if (base64Index === -1) {
                    throw new Error("Invalid data URL format");
                }
                imageBase64 = imageInput.substring(base64Index + 1);
                console.log(
                    `Data URL converted to base64 (${Math.round(
                        imageBase64.length / 1024
                    )}KB)`
                );
            } else {
                // Assume it's already base64
                console.log("Using provided base64 data...");
                imageBase64 = imageInput;
            }

            const response = await axios.post(
                `${this.baseUrl}/uploads/images.json`,
                {
                    file_name: fileName,
                    contents: imageBase64,
                },
                {
                    headers: this.headers,
                }
            );

            console.log(
                `Image successfully uploaded to Printify: ${response.data.id}`
            );

            return {
                success: true,
                imageId: response.data.id,
                imageUrl: response.data.preview_url,
                fileName: response.data.file_name,
            };
        } catch (error) {
            console.error(
                "Error uploading image to Printify:",
                error.response?.data || error.message
            );

            // More detailed error info
            if (error.code === "ECONNABORTED") {
                throw new CustomError(
                    "Image download timeout - image too large",
                    408
                );
            }
            if (error.response?.status === 413) {
                throw new CustomError("Image too large for Printify", 413);
            }

            throw new CustomError("Failed to upload image to Printify", 500);
        }
    }

    /**
     * Get uploaded image URL from Printify by image ID
     */
    async getImageUrl(imageId) {
        try {
            const response = await axios.get(
                `${this.baseUrl}/uploads/${imageId}.json`,
                {
                    headers: this.headers,
                }
            );

            // Return the preview URL for Gemini analysis
            return response.data.preview_url;
        } catch (error) {
            console.error(
                "Error getting image URL from Printify:",
                error.response?.data || error.message
            );
            throw new CustomError(
                `Failed to get image URL for ID: ${imageId}`,
                500
            );
        }
    }

    /**
     * Create product on Printify
     */
    async createProduct(imageId, productConfig) {
        try {
            const {
                title = "Design",
                description = "",
                safety_information = "",
                blueprintId = 384, // T-shirt blueprint ID
                printProviderId = 1, // Print provider ID
                variants = [],
                printAreas = [],
            } = productConfig;

            const productData = {
                title,
                description,
                blueprint_id: blueprintId,
                print_provider_id: printProviderId,
                variants:
                    variants.length > 0 ? variants : this.getDefaultVariants(),
                print_areas:
                    printAreas.length > 0
                        ? printAreas
                        : [
                              {
                                  variant_ids:
                                      variants.length > 0
                                          ? variants.map((v) => v.id)
                                          : [45740, 45742, 45744, 45746], // Default T-shirt sizes
                                  placeholders: [
                                      {
                                          position: "front",
                                          images: [
                                              {
                                                  id: imageId,
                                                  x: 0.5,
                                                  y: 0.5,
                                                  scale: 1,
                                                  angle: 0,
                                              },
                                          ],
                                      },
                                  ],
                              },
                          ],
            };

            // Add safety information if provided
            if (safety_information) {
                productData.safety_information = safety_information;
            }

            const response = await axios.post(
                `${this.baseUrl}/shops/${this.shopId}/products.json`,
                productData,
                {
                    headers: this.headers,
                }
            );

            return {
                success: true,
                productId: response.data.id,
                title: response.data.title,
                handle: response.data.handle,
                previewUrl: response.data.images?.[0]?.src,
                variants: response.data.variants,
            };
        } catch (error) {
            console.error(
                "Error creating product on Printify:",
                error.response?.data || error.message
            );
            throw new CustomError("Failed to create product on Printify", 500);
        }
    }

    /**
     * Publish product to store
     */
    async publishProduct(productId, publishConfig = {}) {
        try {
            const {
                title = null,
                description = null,
                tags = ["ai-generated", "custom-design"],
                keyFeatures = [],
                chargeTaxes = true,
                shippingTemplate = null,
            } = publishConfig;

            const publishData = {
                title,
                description,
                tags,
                key_features: keyFeatures,
                charge_taxes: chargeTaxes,
            };

            // Remove null values
            Object.keys(publishData).forEach(
                (key) => publishData[key] === null && delete publishData[key]
            );

            const response = await axios.post(
                `${this.baseUrl}/shops/${this.shopId}/products/${productId}/publishing_succeeded.json`,
                publishData,
                { headers: this.headers }
            );

            return {
                success: true,
                productId,
                published: true,
                storeUrl: response.data?.external?.handle,
            };
        } catch (error) {
            console.error(
                "Error publishing product:",
                error.response?.data || error.message
            );
            throw new CustomError("Failed to publish product", 500);
        }
    }

    /**
     * Get default variants for t-shirt
     */
    getDefaultVariants() {
        return [
            { id: 4011, price: 2000 }, // S
            { id: 4012, price: 2000 }, // M
            { id: 4013, price: 2000 }, // L
            { id: 4014, price: 2000 }, // XL
            { id: 4015, price: 2200 }, // XXL
        ];
    }

    /**
     * Get available blueprints (product types)
     */
    async getBlueprints() {
        try {
            const response = await axios.get(
                `${this.baseUrl}/catalog/blueprints.json`,
                {
                    headers: this.headers,
                }
            );

            return {
                success: true,
                blueprints: response.data,
            };
        } catch (error) {
            console.error(
                "Error fetching blueprints:",
                error.response?.data || error.message
            );
            throw new CustomError("Failed to fetch product blueprints", 500);
        }
    }

    /**
     * Get print providers for a blueprint
     */
    async getPrintProviders(blueprintId) {
        try {
            const response = await axios.get(
                `${this.baseUrl}/catalog/blueprints/${blueprintId}/print_providers.json`,
                {
                    headers: this.headers,
                }
            );

            return {
                success: true,
                printProviders: response.data,
            };
        } catch (error) {
            console.error(
                "Error fetching print providers:",
                error.response?.data || error.message
            );
            throw new CustomError("Failed to fetch print providers", 500);
        }
    }

    /**
     * Get blueprint details by ID
     */
    async getBlueprintDetails(blueprintId) {
        try {
            const response = await axios.get(
                `${this.baseUrl}/catalog/blueprints/${blueprintId}.json`,
                {
                    headers: this.headers,
                }
            );

            return {
                success: true,
                blueprint: response.data,
                id: response.data.id,
                title: response.data.title,
                description: response.data.description,
                brand: response.data.brand,
                model: response.data.model,
            };
        } catch (error) {
            console.error(
                "Error fetching blueprint details:",
                error.response?.data || error.message
            );
            throw new CustomError("Failed to fetch blueprint details", 500);
        }
    }

    /**
     * Get product type from blueprint ID
     */
    async getProductTypeFromBlueprint(blueprintId) {
        try {
            const blueprintDetails = await this.getBlueprintDetails(
                blueprintId
            );

            if (!blueprintDetails.success) {
                throw new Error("Failed to get blueprint details");
            }

            const title = blueprintDetails.title.toLowerCase();
            const description =
                blueprintDetails.description?.toLowerCase() || "";

            if (title.includes("t-shirt") || title.includes("tee")) {
                return "t-shirt";
            } else if (
                title.includes("hoodie") ||
                title.includes("sweatshirt")
            ) {
                return "hoodie";
            } else if (title.includes("mug") || title.includes("cup")) {
                return "mug";
            } else if (title.includes("poster") || title.includes("print")) {
                return "poster";
            } else if (title.includes("phone case") || title.includes("case")) {
                return "phone-case";
            } else if (title.includes("bag") || title.includes("tote")) {
                return "bag";
            } else if (title.includes("cap") || title.includes("hat")) {
                return "hat";
            } else if (title.includes("sticker")) {
                return "sticker";
            } else {
                // Generic product type
                return "apparel";
            }
        } catch (error) {
            console.error(
                "Error getting product type from blueprint:",
                error.message
            );

            const knownBlueprints = {
                384: "t-shirt",
                5: "t-shirt",
                380: "hoodie",
                6: "mug",
                7: "poster",
                41: "phone-case",
            };

            return knownBlueprints[blueprintId] || "product";
        }
    }
}

module.exports = new PrintifyService();
