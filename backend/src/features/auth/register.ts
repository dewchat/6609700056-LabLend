import express = require('express');
import bcrypt = require('bcryptjs');
import pool = require('../../config/database');

const router = express.Router();

// POST /register
router.post('/', async (req, res, next) => {
    try {
        const { name, email, password } = req.body ?? {};

        // Validate required fields
        if (
            typeof name !== 'string' ||
            typeof email !== 'string' ||
            typeof password !== 'string'
        ) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, and password are required',
            });
        }

        const normalizedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        if (!normalizedName || !normalizedEmail || !password) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, and password are required',
            });
        }

        if (normalizedName.length > 100) {
            return res.status(400).json({
                success: false,
                message: 'Name must not exceed 100 characters',
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid email format',
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 8 characters',
            });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 12);

        // Insert user with default member role
        const result = await pool.query(
            `INSERT INTO users (name, email, password_hash, role)
             VALUES ($1, $2, $3, 'member')
             RETURNING id, name, email, role, created_at`,
            [normalizedName, normalizedEmail, passwordHash]
        );

        return res.status(201).json({
            success: true,
            message: 'Registration successful',
            data: result.rows[0],
        });
    } catch (error: any) {
        if (error.code === '23505') {
            return res.status(409).json({
                success: false,
                message: 'Email is already registered',
            });
        }

        next(error);
    }
});

export = router;