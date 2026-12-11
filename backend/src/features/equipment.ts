import express = require('express');
import pool = require('../db');
import requireUser = require('./auth/require-user');
import { HttpError } from '../http-error';

const router = express.Router();

// Equipment input limits
const MAX_NAME_LENGTH = 150;
const MAX_CATEGORY_LENGTH = 100;
const MAX_INT4 = 2_147_483_647;

// Get all equipment with optional category and availability filters
router.get('/', requireUser, async (req, res, next) => {
    try {
        const { category, available } = req.query;

        // Validate and normalize category filter
        let categoryFilter: string | null = null;

        if (category !== undefined) {
            if (typeof category !== 'string') {
                throw new HttpError(400, 'Invalid category filter');
            }

            const normalizedCategory = category.trim();

            if (
                !normalizedCategory ||
                normalizedCategory.length > MAX_CATEGORY_LENGTH
            ) {
                throw new HttpError(400, 'Invalid category filter');
            }

            categoryFilter = normalizedCategory;
        }

        // Validate availability filter
        let availableFilter: boolean | null = null;

        if (available !== undefined) {
            if (available === 'true') {
                availableFilter = true;
            } else if (available === 'false') {
                availableFilter = false;
            } else {
                throw new HttpError(
                    400,
                    'Invalid available filter. Use true or false'
                );
            }
        }

        // Retrieve equipment matching the selected filters
        const result = await pool.query(
            `SELECT
                id,
                name,
                category,
                total_qty,
                available_qty,
                created_at
            FROM equipment
            WHERE ($1::text IS NULL OR category = $1)
            AND (
                $2::boolean IS NULL
                OR ($2::boolean = TRUE AND available_qty > 0)
                OR ($2::boolean = FALSE AND available_qty = 0)
            )
            ORDER BY id ASC`,
            [categoryFilter, availableFilter]
        );

        res.status(200).json({
            success: true,
            data: result.rows,
        });
    } catch (error) {
        next(error);
    }
});

// Add new equipment (admin only)
router.post('/', requireUser, async (req, res, next) => {
    try {
        const { name, category, total_qty } = req.body ?? {};

        // Validate required fields
        if (
            typeof name !== 'string' ||
            !name.trim() ||
            typeof category !== 'string' ||
            !category.trim()
        ) {
            throw new HttpError(400, 'Name and category are required');
        }

        // Normalize equipment name and category
        const normalizedName = name.trim();
        const normalizedCategory = category.trim();

        // Validate name and category lengths
        if (normalizedName.length > MAX_NAME_LENGTH) {
            throw new HttpError(
                400,
                `Name must not exceed ${MAX_NAME_LENGTH} characters`
            );
        }

        if (normalizedCategory.length > MAX_CATEGORY_LENGTH) {
            throw new HttpError(
                400,
                `Category must not exceed ${MAX_CATEGORY_LENGTH} characters`
            );
        }

        // Validate total quantity
        if (
            !Number.isInteger(total_qty) ||
            total_qty < 0 ||
            total_qty > MAX_INT4
        ) {
            throw new HttpError(
                400,
                'Total quantity must be a non-negative 32-bit integer'
            );
        }

        // Check admin permission
        if (req.user?.role !== 'admin') {
            throw new HttpError(403, 'Admin access required');
        }

        // Insert equipment into the database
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
            [normalizedName, normalizedCategory, total_qty]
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
