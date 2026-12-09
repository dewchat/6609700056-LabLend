import 'dotenv/config';
import app = require('./app');
import pool = require('./config/database');

const PORT = Number(process.env.PORT) || 3000;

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