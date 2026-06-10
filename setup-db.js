import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
import fs from 'fs';

dotenv.config();

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: 'postgres', // Connect to default database first
});

async function setupDatabase() {
    try {
        console.log('🔧 Starting database setup...');
        
        // Check if database exists, create if not
        const dbName = process.env.DB_NAME || 'ecommerce_db';
        const checkDb = await pool.query(
            `SELECT 1 FROM pg_database WHERE datname = $1`,
            [dbName]
        );
        
        if (checkDb.rows.length === 0) {
            await pool.query(`CREATE DATABASE ${dbName}`);
            console.log(`✅ Database "${dbName}" created`);
        } else {
            console.log(`✅ Database "${dbName}" already exists`);
        }
        
        // Connect to the target database
        await pool.end();
        
        const dbPool = new Pool({
            host: process.env.DB_HOST || 'localhost',
            port: process.env.DB_PORT || 5432,
            user: process.env.DB_USER || 'postgres',
            password: process.env.DB_PASSWORD,
            database: dbName,
        });
        
        // Create users table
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
        
        await dbPool.query(createUsersTable);
        console.log('✅ Users table created');
        
        // Create sessions table
        const createSessionsTable = `
            CREATE TABLE IF NOT EXISTS sessions (
                sid VARCHAR(255) PRIMARY KEY,
                sess JSON NOT NULL,
                expire TIMESTAMP NOT NULL
            );
        `;
        
        await dbPool.query(createSessionsTable);
        console.log('✅ Sessions table created');
        
        // Insert test user if needed
        const insertTestUser = `
            INSERT INTO users (email, first_name, last_name, is_verified, role) 
            VALUES ('test@example.com', 'Test', 'User', true, 'user')
            ON CONFLICT (email) DO NOTHING;
        `;
        
        await dbPool.query(insertTestUser);
        console.log('✅ Test user added');
        
        console.log('🎉 Database setup complete!');
        await dbPool.end();
        
    } catch (error) {
        console.error('❌ Database setup error:', error);
        process.exit(1);
    }
}

setupDatabase();