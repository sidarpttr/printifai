const { initializeFirebase } = require("./firebase");
const { initializeRedis } = require("./redis");

const initializeApp = async () => {
    try {
        // Initialize Firebase
        initializeFirebase();

        // Initialize Redis
        initializeRedis();

        console.log("All services initialized successfully");
    } catch (error) {
        console.error("Application initialization error:", error);
        process.exit(1);
    }
};

module.exports = { initializeApp };
