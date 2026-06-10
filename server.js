import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import passport from './src/config/passport.js';
import { testConnection } from './src/config/database.js';
import authRoutes from './src/routes/authRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Initialize Passport (without session for JWT-based auth)
app.use(passport.initialize());
// No session middleware needed if using JWT

// Routes
app.use('/api/auth', authRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', timestamp: new Date() });
});

// Error handling
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({ message: err.message || 'Something went wrong!' });
});

// Start server
const startServer = async () => {
    try {
        await testConnection();
        app.listen(PORT, () => {
            console.log(`🚀 Server running on http://localhost:${PORT}`);
            console.log(`📍 Google OAuth URL: http://localhost:${PORT}/api/auth/google`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};
// Add to server.js temporarily
app.get('/api/debug/oauth-check', (req, res) => {
    res.json({
        callbackUrl: '/api/auth/google/callback',
        fullUrl: `${req.protocol}://${req.get('host')}/api/auth/google/callback`,
        envCallback: process.env.GOOGLE_CALLBACK_URL,
        hasClientId: !!process.env.GOOGLE_CLIENT_ID,
        hasClientSecret: !!process.env.GOOGLE_CLIENT_SECRET
    });
});

// Add this function to check and create tables on startup
async function ensureDatabaseSetup() {
    try {
        const result = await pool.query(`
            SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_name = 'users'
            );
        `);
        
        if (!result.rows[0].exists) {
            console.log('📦 Tables not found, creating them...');
            
            const createUsersTable = `
                CREATE TABLE IF NOT EXISTS users (
                    id SERIAL PRIMARY KEY,
                    google_id VARCHAR(255) UNIQUE,
                    email VARCHAR(255) UNIQUE NOT NULL,
                    first_name VARCHAR(100),
                    last_name VARCHAR(100),
                    password_hash VARCHAR(255),
                    profile_picture TEXT,
                    role VARCHAR(50) DEFAULT 'user',
                    is_verified BOOLEAN DEFAULT FALSE,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
                
                CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
                CREATE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id);
            `;
            
            await pool.query(createUsersTable);
            console.log('✅ Users table created automatically');
        }
    } catch (error) {
        console.error('Error ensuring database setup:', error);
        throw error;
    }
}


startServer();