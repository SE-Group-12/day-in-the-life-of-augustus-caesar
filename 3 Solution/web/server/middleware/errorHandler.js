/**
 * Express error-handling middleware.
 *
 * Logs server errors and returns a consistent JSON error response.
 * Internal error details are not exposed to clients.
 *
 * @param {Error & { status?: number }} err - The error passed through Express.
 * @param {import('express').Request} req - The incoming request.
 * @param {import('express').Response} res - The outgoing response.
 * @param {import('express').NextFunction} next - The next middleware function.
 * @returns {void} Sends an error response or delegates to the next handler.
 */
export const errorHandler = (err, req, res, next) => {
    if (res.headersSent) {
        next(err);
        return;
    }

    const statusCode =
        Number.isInteger(err.status) && err.status >= 400 && err.status <= 599
            ? err.status
            : 500;

    if (statusCode >= 500) {
        console.error('Server error:', err);
    }

    const messages = {
        400: 'The request is invalid.',
        401: 'Authentication is required.',
        403: 'You are not authorised to perform this action.',
        404: 'The requested resource was not found.',
        409: 'The request conflicts with existing data.',
        429: 'Too many requests. Please try again later.',
    };

    const message =
        statusCode >= 500
            ? 'An internal server error occurred.'
            : messages[statusCode] || 'The request could not be completed.';

    res.status(statusCode).json({
        success: false,
        error: message,
    });
};
