import express = require('express');
import cors = require('cors');
import registerRouter = require('./features/auth/register');
import loginRouter = require('./features/auth/login');


const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Health Check
app.get('/health', (_req: express.Request, res: express.Response) => {
    res.status(200).json({
        success: true,
        message: 'LabLend API is running',
    });
});

// Authentication Routes
app.use('/api/auth/register', registerRouter);
app.use('/api/auth/login', loginRouter);


export = app;
