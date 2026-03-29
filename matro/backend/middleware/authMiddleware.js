const jwt = require('jsonwebtoken');
const { query } = require('../config/db');

const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            const rows = await query(
                `SELECT u.user_id, u.email, u.role, u.status, p.profile_id, p.full_name
                 FROM users u
                 LEFT JOIN profiles p ON p.user_id = u.user_id
                 WHERE u.user_id = ?
                 LIMIT 1`,
                [decoded.id]
            );

            if (!rows.length) {
                return res.status(401).json({ message: 'Not authorized, user not found' });
            }

            req.user = {
                user_id: rows[0].user_id,
                email: rows[0].email,
                role: rows[0].role,
                status: rows[0].status,
                profile_id: rows[0].profile_id,
                full_name: rows[0].full_name,
                isAdmin: rows[0].role === 'admin',
            };

            next();
        } catch (error) {
            console.error(error);
            res.status(401).json({ message: 'Not authorized, token failed' });
        }
    }

    if (!token) {
        res.status(401).json({ message: 'Not authorized, no token' });
    }
};

const admin = (req, res, next) => {
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        res.status(401).json({ message: 'Not authorized as an admin' });
    }
};

module.exports = { protect, admin };
