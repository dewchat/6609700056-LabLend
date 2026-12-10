import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';

const requiredEnv = (key: string): string => {
    const value = process.env[key];

    if (!value) {
        throw new Error(`Missing environment variable: ${key}`);
    }

    return value;
};

const database = requiredEnv('DB_NAME');

if (!/^[A-Za-z0-9_]+$/.test(database)) {
    throw new Error('DB_NAME may contain only letters, digits, and underscores');
}

const port = Number(requiredEnv('DB_PORT'));

if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error('DB_PORT must be a valid TCP port');
}

const connection = {
    host: requiredEnv('DB_HOST'),
    port,
    user: requiredEnv('DB_USER'),
    password: requiredEnv('DB_PASSWORD'),
};

const migrate = async (): Promise<void> => {
    // 1. Create the database if it does not exist.
    const admin = new Client({ ...connection, database: 'postgres' });

    await admin.connect();

    try {
        const existing = await admin.query(
            'SELECT 1 FROM pg_database WHERE datname = $1',
            [database]
        );

        if (existing.rowCount === 0) {
            // CREATE DATABASE does not accept parameter placeholders.
            // The name is validated above to contain only safe characters.
            await admin.query(`CREATE DATABASE "${database}"`);
            console.log(`Created database: ${database}`);
        } else {
            console.log(`Database already exists: ${database}`);
        }
    } finally {
        await admin.end();
    }

    // 2. Apply the schema.
    const client = new Client({ ...connection, database });

    await client.connect();

    try {
        const schemaPath = path.join(__dirname, 'schema.sql');
        const schema = fs.readFileSync(schemaPath, 'utf8');

        await client.query(schema);

        console.log('Schema applied successfully');
    } finally {
        await client.end();
    }
};

migrate().catch((error) => {
    console.error('Migration failed:', error);
    process.exitCode = 1;
});