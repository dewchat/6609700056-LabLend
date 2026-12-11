import express = require('express');
import bcrypt = require('bcryptjs');
import jwt = require('jsonwebtoken');
import pool = require('../../db');

const router = express.Router();

// Login input limits
const MAX_EMAIL_LENGTH = 255;
const MAX_PASSWORD_BYTES = 72;

// Authenticate user and generate JWT token
router.post('/', async (req, res, next) => {
    try {
        const { email, password } = req.body ?? {};

        // Validate required fields
        if (
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: 'Email and password are required',
            });
        }

        // Normalize email address
        const normalizedEmail = email.trim().toLowerCase();

        // Validate email and password lengths
        if (normalizedEmail.length > MAX_EMAIL_LENGTH) {
            return res.status(400).json({
                success: false,
                message: 'Email must not exceed 255 characters',
            });
        }

        if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
            return res.status(400).json({
                success: false,
                message: 'Password must not exceed 72 bytes',
            });
        }

        // Find user by email
        const result = await pool.query(
            `SELECT id, name, email, password_hash, role
             FROM users
             WHERE email = $1`,
            [normalizedEmail]
        );

        const user = result.rows[0];

        // Return a generic error if the email is not registered
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password',
            });
        }

        // Compare submitted password with stored password hash
        const passwordMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password',
            });
        }

        // Get JWT secret from environment variables
        const jwtSecret = process.env.JWT_SECRET;

        if (!jwtSecret) {
            throw new Error('JWT_SECRET is not configured');
        }

        // Configure token expiration time
        const expiresIn = (process.env.JWT_EXPIRES_IN ?? '1h') as jwt.SignOptions['expiresIn'];

        // Generate JWT token with user ID and role
        const token = jwt.sign(
            {
                id: user.id,
                role: user.role,
            },
            jwtSecret,
            { expiresIn }
        );

        // Return user information and authentication token
        return res.status(200).json({
            success: true,
            message: 'Login successful',
            data: {
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                },
                token,
            },
        });
    } catch (error) {
        next(error);
    }
});

export = router;
