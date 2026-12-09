import express = require('express');
import cors = require('cors');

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

export = app;

