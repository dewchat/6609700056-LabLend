import express = require('express');

export class HttpError extends Error {
    constructor(
        public statusCode: number,
        message: string
    ) {
        super(message);
        this.name = 'HttpError';
    }
}

export const httpErrorHandler: express.ErrorRequestHandler = (
    err,
    _req,
    res,
    _next
) => {
    if (err instanceof HttpError) {
        res.status(err.statusCode).json({
            success: false,
            message: err.message,
        });
        return;
    }

    console.error('Unexpected error:', err);

    res.status(500).json({
        success: false,
        message: 'Internal server error',
    });
};
