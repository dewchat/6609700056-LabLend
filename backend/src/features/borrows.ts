import express = require('express');
import type { PoolClient } from 'pg';
import pool = require('../db');
import requireUser = require('./auth/require-user');
import { HttpError } from '../http-error';

const router = express.Router();

// Borrowing limits
const MAX_ACTIVE_BORROWS = 3;
const MAX_BORROW_DAYS = 14;

// Get current date in Bangkok timezone
const getBangkokDate = (): string => {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Bangkok',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date());

    const year = parts.find(part => part.type === 'year')?.value;
    const month = parts.find(part => part.type === 'month')?.value;
    const day = parts.find(part => part.type === 'day')?.value;

    return `${year}-${month}-${day}`;
};

// Add days to a date string
const addDays = (date: string, days: number): string => {
    const result = new Date(`${date}T00:00:00.000Z`);
    result.setUTCDate(result.getUTCDate() + days);

    return result.toISOString().slice(0, 10);
};

// Borrow equipment
router.post('/', requireUser, async (req, res, next) => {
    let client: PoolClient | undefined;
    let transactionStarted = false;

    try {
        client = await pool.connect();

        const userId = req.user?.id;

        if (!userId) {
            throw new HttpError(401, 'Authentication required');
        }

        const { equipment_id, due_date } = req.body ?? {};

        // Validate equipment ID
        const equipmentId =
            typeof equipment_id === 'string'
                ? equipment_id.trim()
                : Number.isSafeInteger(equipment_id) && equipment_id > 0
                    ? String(equipment_id)
                    : '';

        // At most 18 digits, so the value always fits in PostgreSQL BIGINT.
        if (!/^[1-9]\d{0,17}$/.test(equipmentId)) {
            throw new HttpError(400, 'Invalid equipment ID');
        }

        // Validate due date format and value
        if (
            typeof due_date !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}$/.test(due_date)
        ) {
            throw new HttpError(400, 'Invalid due date format. Use YYYY-MM-DD');
        }

        const parsedDate = new Date(`${due_date}T00:00:00.000Z`);

        if (
            Number.isNaN(parsedDate.getTime()) ||
            parsedDate.toISOString().slice(0, 10) !== due_date
        ) {
            throw new HttpError(400, 'Invalid due date');
        }

        // Check borrowing period
        const today = getBangkokDate();
        const maximumDueDate = addDays(today, MAX_BORROW_DAYS);

        if (due_date <= today || due_date > maximumDueDate) {
            throw new HttpError(
                400,
                'Due date must be within 14 days from the borrow date'
            );
        }

        // Start transaction to keep borrow record and equipment stock in sync
        await client.query('BEGIN');
        transactionStarted = true;

        // Lock user to prevent concurrent borrowing beyond the limit
        const userResult = await client.query(
            'SELECT id FROM users WHERE id = $1 FOR UPDATE',
            [userId]
        );

        if (userResult.rowCount === 0) {
            throw new HttpError(404, 'User not found');
        }

        // Lock equipment to prevent borrowing unavailable stock
        const equipmentResult = await client.query(
            `SELECT id, available_qty
             FROM equipment
             WHERE id = $1
             FOR UPDATE`,
            [equipmentId]
        );

        if (equipmentResult.rowCount === 0) {
            throw new HttpError(404, 'Equipment not found');
        }

        // Check active borrow limit
        const borrowCountResult = await client.query(
            `SELECT COUNT(*) AS active_count
             FROM borrow_records
             WHERE user_id = $1
             AND status = 'borrowed'`,
            [userId]
        );

        const activeCount = Number(
            borrowCountResult.rows[0].active_count
        );

        if (activeCount >= MAX_ACTIVE_BORROWS) {
            throw new HttpError(
                409,
                `You can borrow a maximum of ${MAX_ACTIVE_BORROWS} items at a time`
            );
        }

        // Check available quantity
        if (equipmentResult.rows[0].available_qty <= 0) {
            throw new HttpError(409, 'Equipment is not available');
        }

        // Create borrow record
        const borrowResult = await client.query(
            `INSERT INTO borrow_records (
                user_id,
                equipment_id,
                due_date
            )
            VALUES ($1, $2, $3)
            RETURNING
                id,
                user_id,
                equipment_id,
                borrowed_at,
                due_date,
                status`,
            [userId, equipmentId, due_date]
        );

        // Decrease available quantity
        await client.query(
            `UPDATE equipment
             SET available_qty = available_qty - 1
             WHERE id = $1`,
            [equipmentId]
        );

        // Commit transaction
        await client.query('COMMIT');
        transactionStarted = false;

        res.status(201).json({
            success: true,
            message: 'Equipment borrowed successfully',
            data: borrowResult.rows[0],
        });
    } catch (error) {
        // Rollback transaction if an error occurs
        if (client && transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch {
                // The connection may already be broken; release it below.
            }
        }

        next(error);
    } finally {
        // Release database connection
        client?.release();
    }
});

// Return borrowed equipment
router.patch('/:id/return', requireUser, async (req, res, next) => {
    let client: PoolClient | undefined;
    let transactionStarted = false;

    try {
        client = await pool.connect();

        const userId = req.user?.id;
        const borrowId = req.params.id;

        if (!userId) {
            throw new HttpError(401, 'Authentication required');
        }

        // Validate borrow ID
        if (
            typeof borrowId !== 'string' ||
            !/^[1-9]\d{0,17}$/.test(borrowId)
        ) {
            throw new HttpError(400, 'Invalid borrow ID');
        }

        // Start transaction to keep borrow record and equipment stock in sync
        await client.query('BEGIN');
        transactionStarted = true;

        // Find the borrow record to identify its owner
        const initialResult = await client.query(
            `SELECT user_id
             FROM borrow_records
             WHERE id = $1`,
            [borrowId]
        );

        if (initialResult.rowCount === 0) {
            throw new HttpError(404, 'Borrow record not found');
        }

        const ownerId = initialResult.rows[0].user_id;

        // Lock borrower account to coordinate with borrow requests
        await client.query(
            'SELECT id FROM users WHERE id = $1 FOR UPDATE',
            [ownerId]
        );

        // Lock borrow record to prevent duplicate returns
        const borrowResult = await client.query(
            `SELECT id, user_id, equipment_id, status
             FROM borrow_records
             WHERE id = $1
             FOR UPDATE`,
            [borrowId]
        );

        if (borrowResult.rowCount === 0) {
            throw new HttpError(404, 'Borrow record not found');
        }

        const borrow = borrowResult.rows[0];

        // Check return permission
        if (
            req.user?.role !== 'admin' &&
            borrow.user_id !== userId
        ) {
            throw new HttpError(403, 'You cannot return this borrow record');
        }

        // Prevent duplicate returns
        if (borrow.status === 'returned') {
            throw new HttpError(409, 'Equipment has already been returned');
        }

        // Update borrow record
        const updateResult = await client.query(
            `UPDATE borrow_records
             SET status = 'returned',
                 returned_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING
                id,
                user_id,
                equipment_id,
                borrowed_at,
                due_date,
                returned_at,
                status`,
            [borrowId]
        );

        // Increase available quantity
        await client.query(
            `UPDATE equipment
             SET available_qty = available_qty + 1
             WHERE id = $1`,
            [borrow.equipment_id]
        );

        // Commit transaction
        await client.query('COMMIT');
        transactionStarted = false;

        res.status(200).json({
            success: true,
            message: 'Equipment returned successfully',
            data: updateResult.rows[0],
        });
    } catch (error) {
        // Rollback transaction if an error occurs
        if (client && transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch {
                // The connection may already be broken; release it below.
            }
        }

        next(error);
    } finally {
        // Release database connection
        client?.release();
    }
});

export = router;