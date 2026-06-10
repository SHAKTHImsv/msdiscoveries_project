import express from 'express';
import passport from '../config/passport.js';
import { generateToken } from '../utils/jwt.js';
import pool from '../config/database.js';

const router = express.Router();

// Google OAuth routes with better error handling
router.get('/google',
    (req, res, next) => {
        console.log('🎯 Google auth initiated');
        next();
    },
    passport.authenticate('google', { 
        scope: ['profile', 'email'],
        prompt: 'select_account',
        session: false // Don't use session, we'll use JWT
    })
);

router.get('/google/callback',
    (req, res, next) => {
        console.log('🔄 Google callback received');
        console.log('Query params:', req.query);
        next();
    },
    passport.authenticate('google', { 
        failureRedirect: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/login?error=auth_failed`,
        failureMessage: true,
        session: false
    }),
    async (req, res) => {
        try {
            console.log('✅ Authentication successful for user:', req.user.email);
            
            // Generate JWT token
            const token = generateToken(req.user);
            
            // Redirect to frontend with token
            const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
            res.redirect(`${frontendUrl}/auth/callback?token=${token}`);
        } catch (error) {
            console.error('Callback error:', error);
            res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3000'}/login?error=server_error`);
        }
    }
);

// Get current user
router.get('/me', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ message: 'No token provided' });
        }
        
        const token = authHeader.split(' ')[1];
        const decoded = verifyToken(token);
        
        if (!decoded) {
            return res.status(401).json({ message: 'Invalid token' });
        }
        
        const result = await pool.query(
            'SELECT id, email, first_name, last_name, profile_picture, role FROM users WHERE id = $1',
            [decoded.id]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }
        
        res.json({ user: result.rows[0] });
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Logout
router.post('/logout', (req, res) => {
    res.json({ message: 'Logged out successfully' });
});

export default router;