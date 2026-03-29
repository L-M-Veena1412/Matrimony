const { query } = require('../config/db');

// @desc    Get all countries
// @route   GET /api/countries
// @access  Public
const getCountries = async (req, res) => {
    try {
        const rows = await query(
            'SELECT country_id, country_name FROM countries ORDER BY country_name ASC'
        );

        if (!rows.length) {
            const defaultCountries = [
                { name: 'India', code: 'IN' },
                { name: 'United States', code: 'US' },
                { name: 'United Kingdom', code: 'GB' },
                { name: 'Canada', code: 'CA' },
                { name: 'Australia', code: 'AU' },
                { name: 'United Arab Emirates', code: 'AE' },
                { name: 'Singapore', code: 'SG' },
                { name: 'Kuwait', code: 'KW' },
                { name: 'Saudi Arabia', code: 'SA' },
                { name: 'Qatar', code: 'QA' }
            ];
            return res.json(defaultCountries);
        }

        res.json(rows.map((row) => ({
            id: row.country_id,
            name: row.country_name,
            code: null,
        })));
    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};

module.exports = {
    getCountries
};
