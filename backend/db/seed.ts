import 'dotenv/config';
import pool from '../src/db';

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

                console.log(`Added: ${item.name}`);
            } else {
                console.log(`Skipped (already exists): ${item.name}`);
            }
        }

        await client.query('COMMIT');
        console.log('Seed completed successfully');
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Seed failed:', error);
        process.exitCode = 1;
    } finally {
        client.release();
        await pool.end();
    }
};

seed();