import express = require('express');

// Custom error class for handling HTTP errors
export class HttpError extends Error {
    constructor(
        public statusCode: number,
        message: string
    ) {
        super(message);
        this.name = 'HttpError';
    }
}

// PostgreSQL error type
type PgError = {
    code: string;
};

// Check whether an error is a PostgreSQL error
export const isPgError = (error: unknown): error is PgError => {
    return (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        typeof (error as { code?: unknown }).code === 'string'
    );
};

// Map PostgreSQL error codes to HTTP status codes and messages
const pgErrorResponses: Record<
    string,
    { statusCode: number; message: string }
> = {
    '23505': { statusCode: 409, message: 'Resource already exists' },
    '23503': {
        statusCode: 400,
        message: 'Referenced resource does not exist',
    },
    '23514': {
        statusCode: 400,
        message: 'Value violates a data constraint',
    },
    '23502': { statusCode: 400, message: 'Required value is missing' },
    '22001': { statusCode: 400, message: 'Input value is too long' },
    '22003': { statusCode: 400, message: 'Numeric value is out of range' },
    '22P02': { statusCode: 400, message: 'Invalid input format' },
};

// Handle application errors and send appropriate HTTP responses
export const httpErrorHandler: express.ErrorRequestHandler = (
    err,
    _req,
    res,
    _next
) => {
    // Handle custom HTTP errors
    if (err instanceof HttpError) {
        res.status(err.statusCode).json({
            success: false,
            message: err.message,
        });
        return;
    }

    // Handle malformed JSON and oversized request bodies
    if (err && typeof err === 'object') {
        const type = (err as { type?: unknown }).type;

        if (type === 'entity.parse.failed') {
            res.status(400).json({
                success: false,
                message: 'Invalid JSON body',
            });
            return;
        }

        if (type === 'entity.too.large') {
            res.status(413).json({
                success: false,
                message: 'Request body is too large',
            });
            return;
        }
    }

    // Handle PostgreSQL errors that were not handled by a route
    if (isPgError(err)) {
        const mapped = pgErrorResponses[err.code];

        if (mapped) {
            console.error('Database error:', err);

            res.status(mapped.statusCode).json({
                success: false,
                message: mapped.message,
            });
            return;
        }
    }

    // Handle unexpected errors
    console.error('Unexpected error:', err);

    res.status(500).json({
        success: false,
        message: 'Internal server error',
    });
};
