const errorHandler = (err, req, res, next) => {
    let error = { ...err };
    error.message = err.message;

    // Log error
    console.error(err.stack);

    // Default error
    let statusCode = 500;
    let message = "Internal Server Error";

    // Mongoose bad ObjectId
    if (err.name === "CastError") {
        message = "Resource not found";
        statusCode = 404;
    }

    // Mongoose duplicate key
    if (err.code === 11000) {
        message = "Duplicate field value entered";
        statusCode = 400;
    }

    // Mongoose validation error
    if (err.name === "ValidationError") {
        message = Object.values(err.errors)
            .map((val) => val.message)
            .join(", ");
        statusCode = 400;
    }

    // JWT error
    if (err.name === "JsonWebTokenError") {
        message = "Invalid token";
        statusCode = 401;
    }

    // JWT expired
    if (err.name === "TokenExpiredError") {
        message = "Token expired";
        statusCode = 401;
    }

    // Custom error
    if (err.statusCode) {
        statusCode = err.statusCode;
        message = err.message;
    }

    res.status(statusCode).json({
        success: false,
        error: message,
        ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
    });
};

module.exports = errorHandler;
