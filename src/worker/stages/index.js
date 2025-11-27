const imageAnalysis = require("./imageAnalysis");
const imageGeneration = require("./imageGeneration");
const product = require("./product");
const publishing = require("./publishing");

module.exports = {
    imageAnalysis,
    imageGeneration,
    product,
    publishing,
};

module.exports.stageNames = Object.keys(module.exports).filter(
    (key) => key !== "stageNames"
);
