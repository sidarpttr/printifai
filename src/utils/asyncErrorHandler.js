/**
 * Async error handler wrapper for async controller functions
 * Catches async errors and passes them to the global error handler
 * @param {Function} fn - The async function to wrap
 * @returns {Function} - Express middleware function
 */
const asyncErrorHandler = (fn) => {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
};

module.exports = asyncErrorHandler;
