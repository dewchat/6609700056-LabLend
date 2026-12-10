import 'dotenv/config';
import app = require('./app');
import pool = require('./db');

const PORT = Number(process.env.PORT) || 3000;

const jwtExpiresIn = process.env.JWT_EXPIRES_IN ?? '1h';

if (!/^[1-9]\d*[smhd]$/.test(jwtExpiresIn)) {
    console.error('Invalid JWT_EXPIRES_IN configuration');
    process.exit(1);
}

if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is not configured');
    process.exit(1);
}

const startServer = async (): Promise<void> => {
    try {
        await pool.query('SELECT NOW()');

        console.log('PostgreSQL connected successfully');

        app.listen(PORT, () => {
            console.log(`LabLend API is running on port ${PORT}`);
        });
    } catch (error) {
        console.error('Database connection failed:', error);
        process.exit(1);
    }
};

startServer();