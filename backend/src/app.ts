import express = require('express');
import cors = require('cors');
import registerRouter = require('./features/auth/register');
import loginRouter = require('./features/auth/login');
import equipmentRouter = require('./features/equipment');
import borrowsRouter = require('./features/borrows');

import { httpErrorHandler } from './http-error';


const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '100kb' }));

// Routes
app.use('/api/auth/register', registerRouter);
app.use('/api/auth/login', loginRouter);
app.use('/api/equipment', equipmentRouter);
app.use('/api/borrows', borrowsRouter);

// 404 for unmatched routes (JSON, consistent with the rest of the API)
app.use((_req: express.Request, res: express.Response) => {
    res.status(404).json({
        success: false,
        message: 'Route not found',
    });
});

// Error Handler (must be after all routes)
app.use(httpErrorHandler);


export = app;
