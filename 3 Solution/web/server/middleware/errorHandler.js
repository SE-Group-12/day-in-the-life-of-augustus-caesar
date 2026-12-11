/**
 * Express error-handling middleware.
 *
 * Logs server errors and returns a consistent JSON error response.
 * Internal error details are not exposed for server errors.
 *
 * @param {Error & { status?: number }} err - The error passed through Express.
 * @param {import('express').Request} req - The incoming request.
 * @param {import('express').Response} res - The outgoing response.
 * @param {import('express').NextFunction} next - The next middleware function.
 * @returns {void} Sends an error response or delegates to the next handler.
 */
export const errorHandler = (err, req, res, next) => {
    console.error(err);

    if (res.headersSent) {
        next(err);
        return;
    }

    const statusCode =
        Number.isInteger(err.status) && err.status >= 400 && err.status <= 599
            ? err.status
            : 500;

    const message =
        statusCode >= 500
            ? 'An internal server error occurred.'
            : err.message || 'An error occurred.';

    res.status(statusCode).json({
        success: false,
        error: message,
    });
};
