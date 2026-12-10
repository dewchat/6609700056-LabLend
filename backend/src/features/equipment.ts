import express = require('express');
import pool = require('../db');
import requireUser = require('./auth/require-user');
import { HttpError } from '../http-error';

const router = express.Router();

// GET View all equipment
router.get('/', async (_req, res, next) => {
    try {
        const result = await pool.query(
            `SELECT
                id,
                name,
                category,
                total_qty,
                available_qty,
                created_at
            FROM equipment
            ORDER BY id ASC`
        );

        res.status(200).json({
            success: true,
            data: result.rows,
        });
    } catch (error) {
        next(error);
    }
});

// POST  Add equipment (Admin only)
router.post('/', requireUser, async (req, res, next) => {
    try {
        if (req.user?.role !== 'admin') {
            throw new HttpError(403, 'Admin access required');
        }

        const { name, category, total_qty } = req.body;

        if (
            typeof name !== 'string' ||
            !name.trim() ||
            typeof category !== 'string' ||
            !category.trim()
        ) {
            throw new HttpError(400, 'Name and category are required');
        }

        if (
            !Number.isInteger(total_qty) ||
            total_qty < 0
        ) {
            throw new HttpError(
                400,
                'Total quantity must be a non-negative integer'
            );
        }

        const result = await pool.query(
            `INSERT INTO equipment (
                name,
                category,
                total_qty,
                available_qty
            )
            VALUES ($1, $2, $3, $3)
            RETURNING
                id,
                name,
                category,
                total_qty,
                available_qty,
                created_at`,
            [name.trim(), category.trim(), total_qty]
        );

        res.status(201).json({
            success: true,
            message: 'Equipment added successfully',
            data: result.rows[0],
        });
    } catch (error) {
        next(error);
    }
});

export = router;