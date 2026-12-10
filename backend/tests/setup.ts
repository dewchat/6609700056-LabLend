import 'dotenv/config';
import type { Pool } from 'pg';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import app from '../src/app';
import pool from '../src/db';

// Protect the development database if the file is run directly.
if (process.env.DB_NAME !== 'lablend_test') {
    throw new Error('Tests must run with DB_NAME=lablend_test. Use npm test.');
}

export type ApiResponse = {
    status: number;
    body: any;
    text: string;
    type: string | null;
};

export type ApiOptions = {
    token?: string;
    body?: unknown;
    raw?: string;
};

export type ApiClient = (
    method: string,
    route: string,
    options?: ApiOptions
) => Promise<ApiResponse>;

export type TestContext = {
    api: ApiClient;
    pool: Pool;
    ids: {
        laptop: string;
        monitor: string;
        keyboard: string;
        mouse: string;
        projector: string;
        multimeter: string;
        outOfStock: string;
    };
    close: () => Promise<void>;
};

export const login = async (
    api: ApiClient,
    email: string,
    password: string
): Promise<string> => {
    const response = await api('POST', '/api/auth/login', {
        body: { email, password },
    });

    if (response.status !== 200) {
        throw new Error(
            `Could not log in ${email}: ${response.status} ${response.text}`
        );
    }

    return response.body.data.token;
};

export const registerAndLogin = async (
    api: ApiClient,
    name: string,
    email: string,
    password: string
): Promise<string> => {
    const response = await api('POST', '/api/auth/register', {
        body: { name, email, password },
    });

    if (response.status !== 201) {
        throw new Error(
            `Could not register ${email}: ${response.status} ${response.text}`
        );
    }

    return login(api, email, password);
};

export const setupTestApp = async (): Promise<TestContext> => {
    // `npm test` runs `migrate` against lablend_test before this file.
    await pool.query(
        'TRUNCATE borrow_records, equipment, users RESTART IDENTITY CASCADE'
    );

    const equipment = await pool.query<{ id: string }>(
        `INSERT INTO equipment (name, category, total_qty, available_qty)
         VALUES
            ('Laptop Dell', 'Computer', 5, 5),
            ('Monitor Dell', 'Computer', 5, 5),
            ('Keyboard Logitech', 'Computer Accessories', 10, 10),
            ('Mouse Logitech', 'Computer Accessories', 10, 10),
            ('Projector Epson', 'Presentation Equipment', 3, 3),
            ('Multimeter', 'Tool', 1, 1),
            ('Soldering Iron', 'Tool', 0, 0)
         RETURNING id`
    );

    const ids = {
        laptop: equipment.rows[0].id,
        monitor: equipment.rows[1].id,
        keyboard: equipment.rows[2].id,
        mouse: equipment.rows[3].id,
        projector: equipment.rows[4].id,
        multimeter: equipment.rows[5].id,
        outOfStock: equipment.rows[6].id,
    };

    const server: Server = app.listen(0);

    await new Promise<void>((resolve) => {
        server.once('listening', () => resolve());
    });

    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const api: ApiClient = async (method, route, options = {}) => {
        const headers: Record<string, string> = {};

        if (options.token) {
            headers.Authorization = `Bearer ${options.token}`;
        }

        if (options.body !== undefined || options.raw !== undefined) {
            headers['Content-Type'] = 'application/json';
        }

        const response = await fetch(baseUrl + route, {
            method,
            headers,
            body:
                options.raw !== undefined
                    ? options.raw
                    : options.body !== undefined
                        ? JSON.stringify(options.body)
                        : undefined,
        });

        const text = await response.text();
        let body: any = null;

        try {
            body = JSON.parse(text);
        } catch {
            body = null;
        }

        return {
            status: response.status,
            body,
            text,
            type: response.headers.get('content-type'),
        };
    };

    const close = async (): Promise<void> => {
        await new Promise<void>((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
            server.closeAllConnections();
        });

        await pool.end();
    };

    return { api, pool, ids, close };
};
