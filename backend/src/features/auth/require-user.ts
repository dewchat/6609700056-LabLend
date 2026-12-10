import express = require('express');
import jwt = require('jsonwebtoken');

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

const requireUser: express.RequestHandler = (req, res, next) => {
    try {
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

        if (!token || !jwtSecret) {
            res.status(401).json({
                success: false,
                message: 'Invalid or expired token',
            });
            return;
        }

        const decoded = jwt.verify(token, jwtSecret, {
            algorithms: ['HS256'],
        });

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