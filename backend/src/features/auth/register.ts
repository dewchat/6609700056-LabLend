import express = require('express');
import bcrypt = require('bcryptjs');
import pool = require('../../db');
import { isPgError } from '../../http-error';

const router = express.Router();

// Registration input limits
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 255;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;

// Register a new user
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

        // Normalize user input
        const normalizedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        if (!normalizedName || !normalizedEmail || !password) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, and password are required',
            });
        }

        // Validate name and email lengths
        if (normalizedName.length > MAX_NAME_LENGTH) {
            return res.status(400).json({
                success: false,
                message: 'Name must not exceed 100 characters',
            });
        }

        if (normalizedEmail.length > MAX_EMAIL_LENGTH) {
            return res.status(400).json({
                success: false,
                message: 'Email must not exceed 255 characters',
            });
        }

        // Validate email format
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid email format',
            });
        }

        // Validate password length
        if (password.length < MIN_PASSWORD_LENGTH) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 8 characters',
            });
        }

        // bcrypt silently truncates at 72 bytes, so reject longer input.
        if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
            return res.status(400).json({
                success: false,
                message: 'Password must not exceed 72 bytes',
            });
        }

        // Hash password before storing it
        const passwordHash = await bcrypt.hash(password, 12);

        // Create a new user with the default member role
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
    } catch (error: unknown) {
        // Handle duplicate email registration
        if (isPgError(error) && error.code === '23505') {
            return res.status(409).json({
                success: false,
                message: 'Email is already registered',
            });
        }

        next(error);
    }
});

export = router;
