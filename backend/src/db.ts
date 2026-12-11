import { Pool } from 'pg';

// Get a required environment variable
const requiredEnv = (key: string): string => {
    const value = process.env[key];

    if (!value) {
        throw new Error(`Missing environment variable: ${key}`);
    }

    return value;
};

// Create a PostgreSQL connection pool
const pool = new Pool({
    host: requiredEnv('DB_HOST'),
    port: Number(requiredEnv('DB_PORT')),
    database: requiredEnv('DB_NAME'),
    user: requiredEnv('DB_USER'),
    password: requiredEnv('DB_PASSWORD'),
});

// Handle unexpected database connection errors
pool.on('error', (err: Error) => {
    console.error('Unexpected PostgreSQL error:', err.message);
});

export = pool;
