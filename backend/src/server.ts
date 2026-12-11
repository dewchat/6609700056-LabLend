import 'dotenv/config';
import app = require('./app');
import pool = require('./db');

// Configure server port and JWT expiration time
const PORT = Number(process.env.PORT) || 3000;
const jwtExpiresIn = process.env.JWT_EXPIRES_IN ?? '1h';

// Validate JWT expiration configuration
if (!/^[1-9]\d*[smhd]$/.test(jwtExpiresIn)) {
    console.error('Invalid JWT_EXPIRES_IN configuration');
    process.exit(1);
}

// Ensure JWT secret is configured
if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is not configured');
    process.exit(1);
}

// Connect to the database and start the server
const startServer = async (): Promise<void> => {
    try {
        // Check database connection
        await pool.query('SELECT NOW()');

        console.log('PostgreSQL connected successfully');

        // Start listening for incoming requests
        app.listen(PORT, () => {
            console.log(`LabLend API is running on port ${PORT}`);
        });
    } catch (error) {
        console.error('Database connection failed:', error);
        process.exit(1);
    }
};

// Initialize the server
startServer();
