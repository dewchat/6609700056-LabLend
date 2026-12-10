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

type PgError = {
    code: string;
};

export const isPgError = (error: unknown): error is PgError => {
    return (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        typeof (error as { code?: unknown }).code === 'string'
    );
};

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

    // body-parser errors (malformed JSON, oversized payload)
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

    // PostgreSQL errors that were not handled by a route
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

    console.error('Unexpected error:', err);

    res.status(500).json({
        success: false,
        message: 'Internal server error',
    });
};
