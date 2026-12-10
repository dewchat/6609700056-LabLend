import 'dotenv/config';
import bcrypt from 'bcryptjs';
import pool from '../src/db';

type SeedUser = {
    name: string;
    email: string;
    password: string;
    role: 'member' | 'admin';
};

const users: SeedUser[] = [
    { name: 'LabLend Admin', email: 'admin@example.test', password: 'Admin1234!', role: 'admin',},
    { name: 'Member One', email: 'member01@example.test', password: 'Member1234!', role: 'member',},
    { name: 'Member Two', email: 'member02@example.test', password: 'Member1234!', role: 'member',},
];

const equipmentList = [
    { name: 'Laptop Dell', category: 'Computer', total_qty: 5 },
    { name: 'Monitor Dell', category: 'Computer', total_qty: 5 },
    { name: 'Keyboard Logitech', category: 'Computer Accessories', total_qty: 10 },
    { name: 'Mouse Logitech', category: 'Computer Accessories', total_qty: 10 },
    { name: 'Projector Epson', category: 'Presentation Equipment', total_qty: 3 },
];

const seed = async (): Promise<void> => {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        for (const user of users) {
            const existing = await client.query(
                'SELECT id FROM users WHERE email = $1 LIMIT 1',
                [user.email]
            );

            if (existing.rowCount === 0) {
                const passwordHash = await bcrypt.hash(user.password, 12);

                await client.query(
                    `INSERT INTO users (
                        name,
                        email,
                        password_hash,
                        role
                    )
                    VALUES ($1, $2, $3, $4)`,
                    [user.name, user.email, passwordHash, user.role]
                );

                console.log(`Added user: ${user.email} (${user.role})`);
            } else {
                console.log(`Skipped user (already exists): ${user.email}`);
            }
        }

        for (const item of equipmentList) {
            const existing = await client.query(
                `SELECT id
                 FROM equipment
                 WHERE name = $1 AND category = $2
                 LIMIT 1`,
                [item.name, item.category]
            );

            if (existing.rowCount === 0) {
                await client.query(
                    `INSERT INTO equipment (
                        name,
                        category,
                        total_qty,
                        available_qty
                    )
                    VALUES ($1, $2, $3, $3)`,
                    [item.name, item.category, item.total_qty]
                );

                console.log(`Added equipment: ${item.name}`);
            } else {
                console.log(`Skipped equipment (already exists): ${item.name}`);
            }
        }

        await client.query('COMMIT');
        console.log('Seed completed successfully');
    } catch (error) {
        try {
            await client.query('ROLLBACK');
        } catch {
            // The connection may already be broken; release it below.
        }

        console.error('Seed failed:', error);
        process.exitCode = 1;
    } finally {
        client.release();
        await pool.end();
    }
};

seed();
