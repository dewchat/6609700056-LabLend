import express = require('express');
import jwt = require('jsonwebtoken');

// Extend Express Request to include authenticated user information
declare global {
    namespace Express {
        interface Request {
            user?: {
                id: string;
                role: 'member' | 'admin';
            };
        }
    }
}

// Middleware to verify JWT and authenticate users
const requireUser: express.RequestHandler = (req, res, next) => {
    try {
        // Get the Bearer token from the Authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            res.status(401).json({
                success: false,
                message: 'Authentication required',
            });
            return;
        }

        const token = authHeader.split(' ')[1];
        const jwtSecret = process.env.JWT_SECRET;

        // Check whether the token and JWT secret are available
        if (!token || !jwtSecret) {
            res.status(401).json({
                success: false,
                message: 'Invalid or expired token',
            });
            return;
        }

        // Verify the token using the HS256 algorithm
        const decoded = jwt.verify(token, jwtSecret, {
            algorithms: ['HS256'],
        });

        // Validate the decoded user ID and role
        if (
            typeof decoded === 'string' ||
            typeof decoded.id !== 'string' ||
            !['member', 'admin'].includes(decoded.role as string)
        ) {
            res.status(401).json({
                success: false,
                message: 'Invalid or expired token',
            });
            return;
        }

        // Attach authenticated user information to the request
        req.user = {
            id: decoded.id,
            role: decoded.role as 'member' | 'admin',
        };

        next();
    } catch {
        res.status(401).json({
            success: false,
            message: 'Invalid or expired token',
        });
    }
};

export = requireUser;
