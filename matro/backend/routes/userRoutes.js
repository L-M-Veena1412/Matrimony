const express = require('express');
const router = express.Router();
const {
    authUser, registerUser, getUserProfile, updateUserProfile,
    getUsers, sendInterest, toggleFavorite, getAllUsersAdmin, toggleApproval,
    getDashboardStats, getFavorites, getInterestsReceived, getInterestsSent,
    getUserById, updateInterestStatus,
    verifyForgotPasswordEmail, resetForgotPassword,
} = require('../controllers/userController');
const { protect, admin } = require('../middleware/authMiddleware');

router.post('/', registerUser);
router.post('/login', authUser);
router.post('/forgot-password/verify', verifyForgotPasswordEmail);
router.post('/forgot-password/reset', resetForgotPassword);
router.route('/profile').get(protect, getUserProfile).put(protect, updateUserProfile);
router.get('/by-id/:id', protect, getUserById);
router.route('/').get(protect, getUsers);
router.post('/interest/:id', protect, sendInterest);
router.post('/favorite/:id', protect, toggleFavorite);
router.get('/dashboard', protect, getDashboardStats);
router.get('/favorites', protect, getFavorites);
router.get('/interests-received', protect, getInterestsReceived);
router.get('/interests-sent', protect, getInterestsSent);
router.put('/interests/:id/status', protect, updateInterestStatus);

// Admin Routes
router.get('/admin', protect, admin, getAllUsersAdmin);
router.put('/approve/:id', protect, admin, toggleApproval);

module.exports = router;
