const asyncErrorHandler = require("../utils/asyncErrorHandler");
const CustomError = require("../utils/CustomError");
const pipelineService = require("../services/pipelineService");

const startPipeline = asyncErrorHandler(async (req, res, next) => {
    console.log(req.body);
    let imageUrl;
    let config = {};

    // Handle both JSON and form-data requests
    if (req.files && req.files.image) {
        // Multipart form data with file upload
        const uploadedFile = req.files.image;
        imageUrl = `http://localhost:${process.env.PORT || 5000}/uploads/${
            uploadedFile.name
        }`;

        // Move uploaded file to uploads directory
        const uploadPath = `./uploads/${uploadedFile.name}`;
        await uploadedFile.mv(uploadPath);

        // Extract config from form fields
        config = {
            designType:
                req.body.designType || req.body.design_type || "realistic",
            aiStyle: req.body.aiStyle || req.body.designType || "realistic",
            productConfig: {
                blueprint_id: parseInt(req.body.blueprint_id) || 384,
                print_provider_id: parseInt(req.body.print_provider_id) || 1,
            },
            targetProducts: req.body.targetProducts
                ? req.body.targetProducts.split(",")
                : ["t-shirt"],
            originalImageUrl: imageUrl,
        };
    } else if (req.body.imageUrl) {
        imageUrl = req.body.imageUrl;
        config = req.body.config || {};

        // Ensure productConfig is properly structured
        if (config.productConfig) {
            config.productConfig.blueprint_id =
                parseInt(config.productConfig.blueprint_id) || 384;
            config.productConfig.print_provider_id =
                parseInt(config.productConfig.print_provider_id) || 1;
        } else {
            config.productConfig = {
                blueprint_id: 384,
                print_provider_id: 1,
            };
        }
    } else {
        return next(
            new CustomError("Image URL or image file is required", 400)
        );
    }

    // Validate imageUrl if it's a URL
    if (imageUrl.startsWith("http")) {
        const urlPattern =
            /^(https?:\/\/)[\w\-]+(\.[\w\-]+)+([\w\-\.,@?^=%&:/~\+#]*[\w\-\@?^=%&/~\+#])?$/;
        if (!urlPattern.test(imageUrl)) {
            return next(new CustomError("Invalid image URL format", 400));
        }
    }

    const result = await pipelineService.startPipeline(imageUrl, config);

    res.status(201).json({
        success: true,
        message: "AI design pipeline started successfully",
        data: result,
    });
});

const getPipelineStatus = asyncErrorHandler(async (req, res, next) => {
    const { pipelineId } = req.params;

    const result = await pipelineService.getPipelineStatus(pipelineId);

    res.status(200).json(result);
});

const cancelPipeline = asyncErrorHandler(async (req, res, next) => {
    const { pipelineId } = req.params;

    const result = await pipelineService.cancelPipeline(pipelineId);

    res.status(200).json({
        success: true,
        message: "Pipeline cancelled successfully",
        data: result,
    });
});

const getPipelineStats = asyncErrorHandler(async (req, res, next) => {
    const result = await pipelineService.getPipelineStats();

    res.status(200).json({
        success: true,
        data: result,
    });
});

const getPipelines = asyncErrorHandler(async (req, res, next) => {
    const { status, limit = 20, page = 1 } = req.query;

    res.status(200).json({
        success: true,
        message: "Pipelines retrieved successfully",
        data: {
            pipelines: [],
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: 0,
            },
        },
    });
});

const getPipelineResult = asyncErrorHandler(async (req, res, next) => {
    const { pipelineId } = req.params;

    const result = await pipelineService.getPipelineResult(pipelineId);

    res.status(200).json({
        success: true,
        message: "Pipeline result retrieved successfully",
        data: result,
    });
});

const deletePipeline = asyncErrorHandler(async (req, res, next) => {
    const { pipelineId } = req.params;

    const result = await pipelineService.deletePipeline(pipelineId);

    res.status(200).json({
        success: true,
        message: "Pipeline deleted successfully",
        data: result,
    });
});

const healthCheck = asyncErrorHandler(async (req, res, next) => {
    res.status(200).json({
        success: true,
        status: "healthy",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
    });
});

module.exports = {
    startPipeline,
    getPipelineStatus,
    cancelPipeline,
    getPipelineStats,
    getPipelines,
    getPipelineResult,
    deletePipeline,
    healthCheck,
};
