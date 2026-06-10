import pool from '../config/database.js';
import { generateToken } from '../utils/jwt.js';

export const googleAuthSuccess = async (req, res) => {
    try {
        if (!req.user) {
            return res.status(401).json({ message: 'Authentication failed' });
        }
        
        // Generate JWT token for API requests
        const token = generateToken(req.user);
        
        // Redirect to frontend with token
        const frontendUrl = process.env.FRONTEND_URL;
        res.redirect(`${frontendUrl}/auth/success?token=${token}`);
        console.log("working")
    } catch (error) {
        console.error('Google auth success error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const getCurrentUser = async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT id, email, first_name, last_name, profile_picture, role, is_verified FROM users WHERE id = $1',
            [req.user.id]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }
        
        res.json({ user: result.rows[0] });
    } catch (error) {
        console.error('Get current user error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const logout = (req, res) => {
    req.logout((err) => {
        if (err) {
            return res.status(500).json({ message: 'Logout failed' });
        }
        req.session.destroy((err) => {
            if (err) {
                return res.status(500).json({ message: 'Session destruction failed' });
            }
            res.json({ message: 'Logged out successfully' });
        });
    });
};