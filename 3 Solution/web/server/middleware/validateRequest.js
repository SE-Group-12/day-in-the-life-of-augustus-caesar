/**
 * Validates the message field in an incoming chat request.
 *
 * The message must be a non-empty string after trimming
 * and must not exceed 2,000 characters.
 *
 * @param {import('express').Request} req - The incoming request.
 * @param {import('express').Response} res - The outgoing response.
 * @param {import('express').NextFunction} next - The next middleware function.
 * @returns {void} Sends a validation error or passes control to the next middleware.
 */
export const validateChatMessage = (req, res, next) => {
    const { message } = req.body ?? {};

    if (typeof message !== 'string') {
        res.status(400).json({
            success: false,
            error: 'Message must be a string.',
        });

        return;
    }

    const trimmedMessage = message.trim();

    if (!trimmedMessage) {
        res.status(400).json({
            success: false,
            error: 'Message cannot be empty.',
        });

        return;
    }

    if (trimmedMessage.length > 2000) {
        res.status(400).json({
            success: false,
            error: 'Message cannot exceed 2,000 characters.',
        });

        return;
    }

    req.body.message = trimmedMessage;

    next();
};
