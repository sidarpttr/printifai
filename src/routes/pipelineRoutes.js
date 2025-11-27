const express = require("express");
const router = express.Router();
const {
    startPipeline,
    getPipelineStatus,
    cancelPipeline,
    getPipelineStats,
    getPipelines,
    getPipelineResult,
    deletePipeline,
} = require("../controllers/pipelineController");

// Pipeline management
router.post("/start", startPipeline);
router.get("/stats", getPipelineStats);
router.get("/", getPipelines);

// Individual pipeline operations
router.get("/:pipelineId/status", getPipelineStatus);
router.get("/:pipelineId/result", getPipelineResult);
router.post("/:pipelineId/cancel", cancelPipeline);
router.delete("/:pipelineId", deletePipeline);

module.exports = router;
