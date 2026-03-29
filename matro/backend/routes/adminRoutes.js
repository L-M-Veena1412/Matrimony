const express = require('express');
const router = express.Router();
const { protect, admin } = require('../middleware/authMiddleware');
const {
    getMembershipPlans,
    createMembershipPlan,
    updateMembershipPlan,
    deleteMembershipPlan,
    getSettings,
    updateSettings,
} = require('../controllers/adminController');

router.use(protect, admin);

router.get('/plans', getMembershipPlans);
router.post('/plans', createMembershipPlan);
router.put('/plans/:id', updateMembershipPlan);
router.delete('/plans/:id', deleteMembershipPlan);

router.get('/settings', getSettings);
router.put('/settings', updateSettings);

module.exports = router;
