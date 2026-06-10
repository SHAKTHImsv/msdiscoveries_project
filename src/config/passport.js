import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import pool from './database.js';
import dotenv from 'dotenv';

dotenv.config();

// Validate environment variables
if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    console.error('❌ Missing Google OAuth credentials');
    process.exit(1);
}

passport.use(
    new GoogleStrategy(
        {
            clientID: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            callbackURL: '/api/auth/google/callback', // Changed to relative path
            passReqToCallback: true,
            proxy: true // Important for local development
        },
        async (req, accessToken, refreshToken, profile, done) => {
            try {
                console.log('Google profile received:', profile.id);
                
                // Check if user already exists
                const userQuery = await pool.query(
                    'SELECT * FROM users WHERE google_id = $1 OR email = $2',
                    [profile.id, profile.emails[0].value]
                );

                if (userQuery.rows.length > 0) {
                    const user = userQuery.rows[0];
                    
                    if (!user.google_id) {
                        await pool.query(
                            'UPDATE users SET google_id = $1, updated_at = NOW() WHERE id = $2',
                            [profile.id, user.id]
                        );
                        user.google_id = profile.id;
                    }
                    
                    return done(null, user);
                }

                // Create new user
                const result = await pool.query(
                    `INSERT INTO users (google_id, email, first_name, last_name, profile_picture, is_verified) 
                     VALUES ($1, $2, $3, $4, $5, $6) 
                     RETURNING *`,
                    [
                        profile.id,
                        profile.emails[0].value,
                        profile.name.givenName || '',
                        profile.name.familyName || '',
                        profile.photos[0]?.value || null,
                        true
                    ]
                );

                return done(null, result.rows[0]);
            } catch (error) {
                console.error('Google Strategy Error:', error);
                return done(error, null);
            }
        }
    )
);

passport.serializeUser((user, done) => {
    done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
    try {
        const result = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
        done(null, result.rows[0] || null);
    } catch (error) {
        done(error, null);
    }
});

export default passport;