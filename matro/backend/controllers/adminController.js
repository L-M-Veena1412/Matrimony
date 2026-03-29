const { query } = require('../config/db');

const DEFAULT_PLANS = [
    {
        name: 'Free',
        price: 0,
        duration: 'Lifetime',
        features: ['View Profiles', 'Send 5 Interests/Day'],
        color: '#9CA3AF',
    },
    {
        name: 'Silver',
        price: 1999,
        duration: '3 Months',
        features: ['Unlimited Interests', 'Basic Support', 'View Contact Details (10)'],
        color: '#C0C0C0',
    },
    {
        name: 'Gold',
        price: 4999,
        duration: '6 Months',
        features: ['Priority Listing', 'Standard Support', 'View Contact Details (50)'],
        color: '#D4AF37',
    },
    {
        name: 'Premium',
        price: 9999,
        duration: '12 Months',
        features: ['Profile Highlight', 'Premium Support', 'Unlimited Contact Views', 'Personal Matchmaker'],
        color: '#800020',
    },
];

const DEFAULT_SETTINGS = {
    siteName: 'Milana',
    siteEmail: 'admin@milana.com',
    autoApprove: false,
    emailNotifications: true,
    smsNotifications: false,
    maintenanceMode: false,
    maxPhotos: 6,
    minAge: 18,
    maxAge: 60,
    darkMode: false,
};

const ensurePlansTable = async () => {
    await query(
        `CREATE TABLE IF NOT EXISTS membership_plans (
            plan_id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(80) NOT NULL,
            price DECIMAL(10, 2) NOT NULL DEFAULT 0,
            duration VARCHAR(80) NOT NULL,
            features_text TEXT NOT NULL,
            color VARCHAR(20) DEFAULT '#800020',
            is_active TINYINT(1) NOT NULL DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )`
    );

    const existing = await query('SELECT COUNT(*) AS total FROM membership_plans WHERE is_active = 1');
    if (existing[0].total > 0) return;

    for (const plan of DEFAULT_PLANS) {
        await query(
            `INSERT INTO membership_plans (name, price, duration, features_text, color, is_active)
             VALUES (?, ?, ?, ?, ?, 1)`,
            [
                plan.name,
                plan.price,
                plan.duration,
                JSON.stringify(plan.features),
                plan.color,
            ]
        );
    }
};

const ensureSettingsTable = async () => {
    await query(
        `CREATE TABLE IF NOT EXISTS app_settings (
            setting_key VARCHAR(100) PRIMARY KEY,
            setting_value TEXT NOT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )`
    );
};

const safeParse = (value) => {
    try {
        return JSON.parse(value);
    } catch (_error) {
        return value;
    }
};

const getMembershipPlans = async (req, res) => {
    try {
        await ensurePlansTable();
        const rows = await query(
            `SELECT plan_id, name, price, duration, features_text, color
             FROM membership_plans
             WHERE is_active = 1
             ORDER BY price ASC, plan_id ASC`
        );

        const plans = rows.map((row) => ({
            _id: String(row.plan_id),
            name: row.name,
            price: Number(row.price),
            duration: row.duration,
            features: safeParse(row.features_text) || [],
            color: row.color || '#800020',
        }));

        res.json(plans);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const createMembershipPlan = async (req, res) => {
    try {
        await ensurePlansTable();
        const { name, price, duration, features, color } = req.body;

        if (!name || !duration || !Array.isArray(features)) {
            return res.status(400).json({ message: 'name, duration and features are required' });
        }

        const result = await query(
            `INSERT INTO membership_plans (name, price, duration, features_text, color, is_active)
             VALUES (?, ?, ?, ?, ?, 1)`,
            [
                name,
                Number(price || 0),
                duration,
                JSON.stringify(features),
                color || '#800020',
            ]
        );

        res.status(201).json({
            _id: String(result.insertId),
            name,
            price: Number(price || 0),
            duration,
            features,
            color: color || '#800020',
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const updateMembershipPlan = async (req, res) => {
    try {
        await ensurePlansTable();
        const { id } = req.params;
        const { name, price, duration, features, color } = req.body;

        if (!name || !duration || !Array.isArray(features)) {
            return res.status(400).json({ message: 'name, duration and features are required' });
        }

        const existing = await query('SELECT plan_id FROM membership_plans WHERE plan_id = ? AND is_active = 1 LIMIT 1', [id]);
        if (!existing.length) {
            return res.status(404).json({ message: 'Plan not found' });
        }

        await query(
            `UPDATE membership_plans
             SET name = ?, price = ?, duration = ?, features_text = ?, color = ?
             WHERE plan_id = ?`,
            [
                name,
                Number(price || 0),
                duration,
                JSON.stringify(features),
                color || '#800020',
                id,
            ]
        );

        res.json({
            _id: String(id),
            name,
            price: Number(price || 0),
            duration,
            features,
            color: color || '#800020',
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const deleteMembershipPlan = async (req, res) => {
    try {
        await ensurePlansTable();
        const { id } = req.params;

        const existing = await query('SELECT plan_id FROM membership_plans WHERE plan_id = ? AND is_active = 1 LIMIT 1', [id]);
        if (!existing.length) {
            return res.status(404).json({ message: 'Plan not found' });
        }

        await query('UPDATE membership_plans SET is_active = 0 WHERE plan_id = ?', [id]);
        res.json({ message: 'Plan deleted' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getSettings = async (req, res) => {
    try {
        await ensureSettingsTable();
        const rows = await query('SELECT setting_key, setting_value FROM app_settings');

        const settings = { ...DEFAULT_SETTINGS };
        for (const row of rows) {
            settings[row.setting_key] = safeParse(row.setting_value);
        }

        res.json(settings);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const updateSettings = async (req, res) => {
    try {
        await ensureSettingsTable();

        const updates = req.body || {};
        const entries = Object.entries(updates);

        for (const [key, value] of entries) {
            await query(
                `INSERT INTO app_settings (setting_key, setting_value)
                 VALUES (?, ?)
                 ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
                [key, JSON.stringify(value)]
            );
        }

        const rows = await query('SELECT setting_key, setting_value FROM app_settings');
        const settings = { ...DEFAULT_SETTINGS };
        for (const row of rows) {
            settings[row.setting_key] = safeParse(row.setting_value);
        }

        res.json(settings);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getMembershipPlans,
    createMembershipPlan,
    updateMembershipPlan,
    deleteMembershipPlan,
    getSettings,
    updateSettings,
};
