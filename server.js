const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const fileUpload = require("express-fileupload");
const morgan = require("morgan");
const path = require("path");
require("dotenv").config();

// Initialize configurations
const { initializeApp } = require("./src/config");

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize services
initializeApp();

// Middleware
app.use(morgan("combined")); // HTTP request logger
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(
    fileUpload({
        limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
        abortOnLimit: true,
        responseOnLimit: "File size limit has been reached",
    })
);

// Serve static files from uploads directory
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Routes
const pipelineRoutes = require("./src/routes/pipelineRoutes");
const {
    healthCheck,
    startPipeline,
} = require("./src/controllers/pipelineController");

// Health check endpoint
app.get("/api/health", healthCheck);

// Legacy AI Design endpoint (for backward compatibility)
app.post("/api/ai-design", startPipeline);

app.use("/api/pipeline", pipelineRoutes);

// Global error handler
const globalErrorHandler = require("./src/middleware/errorHandler");
app.use(globalErrorHandler);

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

module.exports = app;
