const generateToken = require('../config/generateToken');
const { getPool, query } = require('../config/db');
const bcrypt = require('bcryptjs');

const PROFILE_EXTRA_FIELDS = [
    'age', 'location', 'education', 'profession', 'income', 'workLocation',
    'interests', 'languagesKnown', 'weight', 'bodyType',
    'eatingHabits', 'smokingHabits', 'drinkingHabits',
    'timeOfBirth', 'star', 'raasi', 'kujaDosha', 'kulaDaiva', 'horoscope',
    'familyType', 'familyStatus', 'brothers', 'sisters', 'ancestralOrigin',
    'collegeInstitution', 'educationDetail', 'employedIn', 'occupationDetail',
    'parentsContact', 'familyValue', 'nativePlace', 'fatherName', 'motherName',
    'fatherOccupation', 'motherOccupation', 'aboutFamily',
    'prefAgeMin', 'prefAgeMax', 'prefLocation', 'prefEducation', 'prefProfession',
    'prefMaritalStatus', 'prefHeightMin', 'prefHeightMax', 'prefPhysicalStatus',
    'prefMotherTongue', 'prefStar', 'prefKujaDosham', 'prefEducationType',
    'prefEducationDetails', 'prefEmployedIn', 'prefOccupation', 'prefCitizenship',
    'prefCountryLiving', 'prefFoodHabits', 'prefSmokingHabits', 'prefDrinkingHabits',
    'prefIncome', 'aboutPartner', 'height',
    'caste', 'customCaste',
    'profilePicture', 'photos', 'aadharCard', 'casteCertificate',
];

const isInlineDataUrl = (value) =>
    typeof value === 'string' && value.startsWith('data:');

let profileExtrasTableEnsured = false;

const ensureProfileExtrasTable = async () => {
    if (profileExtrasTableEnsured) return;

    await query(
        `CREATE TABLE IF NOT EXISTS profile_extras (
            profile_id BIGINT NOT NULL PRIMARY KEY,
            extra_json LONGTEXT NOT NULL,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
    );

    profileExtrasTableEnsured = true;
};

const pickProfileExtras = (payload = {}) => {
    const extras = {};

    for (const key of PROFILE_EXTRA_FIELDS) {
        if (!(key in payload)) continue;
        const value = payload[key];

        if (value === undefined || value === null) continue;
        if (typeof value === 'string' && value.trim() === '') continue;
        if (Array.isArray(value) && value.length === 0) continue;

        extras[key] = value;
    }

    return extras;
};

const getProfileExtras = async (profileId) => {
    if (!profileId) return {};

    try {
        await ensureProfileExtrasTable();
        const rows = await query(
            'SELECT extra_json FROM profile_extras WHERE profile_id = ? LIMIT 1',
            [profileId]
        );

        if (!rows.length || !rows[0].extra_json) return {};
        const parsed = JSON.parse(rows[0].extra_json);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (error) {
        console.error('Profile extras fetch error:', error.message || error);
        return {};
    }
};

const upsertProfileExtras = async (profileId, payload = {}) => {
    if (!profileId) return;

    const incoming = pickProfileExtras(payload);
    if (!Object.keys(incoming).length) return;

    try {
        await ensureProfileExtrasTable();
        const existing = await getProfileExtras(profileId);
        const merged = { ...existing, ...incoming };

        await query(
            `INSERT INTO profile_extras (profile_id, extra_json)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE extra_json = VALUES(extra_json), updated_at = CURRENT_TIMESTAMP`,
            [profileId, JSON.stringify(merged)]
        );
    } catch (error) {
        console.error('Profile extras save error:', error.message || error);
    }
};

const getProfilePictureFallbackMap = async (profileIds = []) => {
    const ids = [...new Set(profileIds.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0))];
    if (!ids.length) return new Map();

    try {
        await ensureProfileExtrasTable();
        const placeholders = ids.map(() => '?').join(', ');
        const rows = await query(
            `SELECT profile_id, extra_json FROM profile_extras WHERE profile_id IN (${placeholders})`,
            ids
        );

        const result = new Map();
        for (const row of rows) {
            let parsed = null;
            try {
                parsed = JSON.parse(row.extra_json || '{}');
            } catch (_error) {
                parsed = null;
            }

            if (!parsed || typeof parsed !== 'object') continue;
            const profilePicture = parsed.profilePicture
                || (Array.isArray(parsed.photos) ? parsed.photos[0] : null)
                || null;

            if (profilePicture) {
                result.set(Number(row.profile_id), profilePicture);
            }
        }

        return result;
    } catch (error) {
        console.error('Profile picture fallback map error:', error.message || error);
        return new Map();
    }
};

const normalizeGenderInput = (value) => {
    if (!value) return null;
    const v = String(value).trim().toLowerCase();
    if (v === 'male' || v === 'female' || v === 'other') return v;
    return null;
};

const normalizeMaritalStatusInput = (value) => {
    if (!value) return null;
    const v = String(value).trim().toLowerCase();

    if (['single', 'unmarried', 'never_married', 'never married'].includes(v)) {
        return 'never_married';
    }
    if (['widow / widower', 'widow/widower', 'widow', 'widower', 'widowed'].includes(v)) {
        return 'widowed';
    }
    if (['divorced'].includes(v)) return 'divorced';
    if (['separated'].includes(v)) return 'separated';

    return v.replace(/\s+/g, '_');
};

const normalizeCreatedByInput = (value) => {
    if (!value) return 'self';
    const v = String(value).trim().toLowerCase();
    if (['self', 'parent', 'parents', 'sibling', 'friend', 'relative', 'other'].includes(v)) {
        return v === 'parents' ? 'parent' : v;
    }
    return 'self';
};

const extractHeightCm = (value) => {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value) : null;

    const raw = String(value).trim();
    const cmMatch = raw.match(/(\d{2,3})\s*cm/i);
    if (cmMatch) return Number(cmMatch[1]);

    const numeric = Number(raw);
    return Number.isFinite(numeric) ? Math.round(numeric) : null;
};

const getOrCreateCommunityId = async (communityName = 'Not Specified') => {
    const existing = await query(
        'SELECT community_id FROM communities WHERE community_name = ? LIMIT 1',
        [communityName]
    );

    if (existing.length) return existing[0].community_id;

    const result = await query(
        'INSERT INTO communities (community_name) VALUES (?)',
        [communityName]
    );

    return result.insertId;
};

const getProfileDetailsByUserId = async (userId) => {
    const rows = await query(
        `SELECT
            u.user_id,
            u.email,
            u.mobile,
            u.role,
            u.status AS user_status,
            p.profile_id,
            p.full_name,
            p.created_by,
            p.gender,
            p.dob,
            p.height_cm,
            p.religion,
            p.mother_tongue,
            p.marital_status,
            p.about_me,
            ps.status AS profile_status
         FROM users u
         LEFT JOIN profiles p ON p.user_id = u.user_id
         LEFT JOIN profile_status ps ON ps.profile_id = p.profile_id
         WHERE u.user_id = ?
         LIMIT 1`,
        [userId]
    );

    if (!rows.length) return null;

    const row = rows[0];
    const photos = row.profile_id
        ? await query(
            'SELECT photo_id, photo_url, is_primary FROM profile_photos WHERE profile_id = ? ORDER BY is_primary DESC, photo_id ASC',
            [row.profile_id]
        )
        : [];

    const extras = await getProfileExtras(row.profile_id);

    const dbPrimaryPhoto = photos.find((photo) => photo.is_primary)?.photo_url || photos[0]?.photo_url || null;
    const dbPhotos = photos.map((photo) => photo.photo_url);

    return {
        ...extras,
        _id: row.profile_id,
        userId: row.user_id,
        name: row.full_name,
        email: row.email,
        mobile: row.mobile,
        profileCreatedBy: row.created_by,
        gender: row.gender,
        dob: row.dob,
        heightCm: row.height_cm,
        religion: row.religion,
        motherTongue: row.mother_tongue,
        maritalStatus: row.marital_status,
        aboutMe: row.about_me,
        role: row.role,
        status: row.profile_status || row.user_status,
        isAdmin: row.role === 'admin',
        profilePicture: dbPrimaryPhoto || extras.profilePicture || null,
        photos: dbPhotos.length ? dbPhotos : (Array.isArray(extras.photos) ? extras.photos : []),
    };
};

// @desc    Auth user & get token
// @route   POST /api/users/login
const authUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        const rows = await query(
            `SELECT u.user_id, u.password_hash, u.role, u.status, p.profile_id, p.full_name
             FROM users u
             LEFT JOIN profiles p ON p.user_id = u.user_id
             WHERE u.email = ?
             LIMIT 1`,
            [email]
        );

        if (!rows.length) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        const user = rows[0];
        const isMatch = await bcrypt.compare(password, user.password_hash);

        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        if (user.status === 'blocked' || user.status === 'inactive') {
            return res.status(403).json({ message: 'Account is not active' });
        }

        res.json({
            _id: user.profile_id,
            userId: user.user_id,
            name: user.full_name,
            email,
            isAdmin: user.role === 'admin',
            token: generateToken(user.user_id),
        });
    } catch (error) {
        console.error('Auth error:', error);
        res.status(500).json({ message: 'Server Error during login' });
    }
};

// @desc    Verify email exists for forgot password
// @route   POST /api/users/forgot-password/verify
const verifyForgotPasswordEmail = async (req, res) => {
    try {
        const email = String(req.body?.email || '').trim().toLowerCase();
        if (!email) {
            return res.status(400).json({ message: 'Email is required' });
        }

        const rows = await query(
            'SELECT user_id FROM users WHERE email = ? LIMIT 1',
            [email]
        );

        if (!rows.length) {
            return res.status(404).json({ message: 'No account found for this email' });
        }

        res.json({ exists: true, message: 'Email verified. You can set a new password.' });
    } catch (error) {
        console.error('Forgot password verify error:', error);
        res.status(500).json({ message: 'Server error while verifying email' });
    }
};

// @desc    Reset password by verified email
// @route   POST /api/users/forgot-password/reset
const resetForgotPassword = async (req, res) => {
    try {
        const email = String(req.body?.email || '').trim().toLowerCase();
        const newPassword = String(req.body?.newPassword || '');
        const confirmPassword = String(req.body?.confirmPassword || '');

        if (!email || !newPassword || !confirmPassword) {
            return res.status(400).json({ message: 'Email, new password and confirm password are required' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters' });
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).json({ message: 'Passwords do not match' });
        }

        const rows = await query(
            'SELECT user_id FROM users WHERE email = ? LIMIT 1',
            [email]
        );

        if (!rows.length) {
            return res.status(404).json({ message: 'No account found for this email' });
        }

        const passwordHash = await bcrypt.hash(newPassword, 10);
        await query(
            'UPDATE users SET password_hash = ? WHERE user_id = ?',
            [passwordHash, rows[0].user_id]
        );

        res.json({ message: 'Password reset successful. Please login with your new password.' });
    } catch (error) {
        console.error('Forgot password reset error:', error);
        res.status(500).json({ message: 'Server error while resetting password' });
    }
};

// @desc    Register a new user
// @route   POST /api/users
const registerUser = async (req, res) => {
    try {
        const {
            name,
            email,
            password,
            gender,
            dob,
            height,
            mobile,
            religion,
            motherTongue,
            maritalStatus,
            aboutMe,
            communityName,
            profileCreatedBy,
        } = req.body;

        const userExists = await query(
            'SELECT user_id FROM users WHERE email = ? LIMIT 1',
            [email]
        );

        if (userExists.length) {
            res.status(400).json({ message: 'User already exists' });
            return;
        }

        const pool = getPool();
        const connection = await pool.getConnection();

        try {
            await connection.beginTransaction();

            const passwordHash = await bcrypt.hash(password, 10);
            const userInsert = await connection.execute(
                `INSERT INTO users (email, mobile, password_hash, role, status)
                 VALUES (?, ?, ?, 'member', 'active')`,
                [email, mobile || null, passwordHash]
            );

            const userId = userInsert[0].insertId;
            const communityId = await getOrCreateCommunityId(communityName || 'Not Specified');

            const profileInsert = await connection.execute(
                `INSERT INTO profiles (
                    user_id,
                    created_by,
                    full_name,
                    gender,
                    dob,
                    height_cm,
                    marital_status,
                    religion,
                    community,
                    mother_tongue,
                    about_me
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    userId,
                    normalizeCreatedByInput(profileCreatedBy),
                    name,
                    normalizeGenderInput(gender) || 'male',
                    dob || '1995-01-01',
                    extractHeightCm(height),
                    normalizeMaritalStatusInput(maritalStatus) || 'never_married',
                    religion || 'Hindu',
                    communityId,
                    motherTongue || 'Not Specified',
                    aboutMe || null,
                ]
            );

            const profileId = profileInsert[0].insertId;

            await connection.execute(
                'INSERT INTO profile_status (profile_id, status) VALUES (?, ?)',
                [profileId, 'active']
            );

            await upsertProfileExtras(profileId, req.body);

            await connection.commit();

            res.status(201).json({
                _id: profileId,
                userId,
                name,
                email,
                isAdmin: false,
                token: generateToken(userId),
            });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ message: error.message || 'Server Error during registration' });
    }
};

// @desc    Get user profile
// @route   GET /api/users/profile
const getUserProfile = async (req, res) => {
    try {
        const profile = await getProfileDetailsByUserId(req.user.user_id);

        if (!profile) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.json(profile);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get profile by profile id
// @route   GET /api/users/by-id/:id
const getUserById = async (req, res) => {
    try {
        const rows = await query(
            `SELECT
                p.profile_id,
                p.full_name,
                p.created_by,
                p.gender,
                p.dob,
                p.height_cm,
                p.religion,
                p.mother_tongue,
                p.marital_status,
                p.about_me,
                u.email,
                u.mobile,
                u.role,
                ps.status AS profile_status
             FROM profiles p
             JOIN users u ON u.user_id = p.user_id
             LEFT JOIN profile_status ps ON ps.profile_id = p.profile_id
             WHERE p.profile_id = ?
             LIMIT 1`,
            [req.params.id]
        );

        if (!rows.length) {
            return res.status(404).json({ message: 'Profile not found' });
        }

        const row = rows[0];
        const photos = await query(
            'SELECT photo_url, is_primary FROM profile_photos WHERE profile_id = ? ORDER BY is_primary DESC, photo_id ASC',
            [row.profile_id]
        );

        const dbPrimaryPhoto = photos.find((photo) => photo.is_primary)?.photo_url || photos[0]?.photo_url || null;
        const dbPhotos = photos.map((photo) => photo.photo_url);
        const extras = await getProfileExtras(row.profile_id);

        res.json({
            ...extras,
            _id: row.profile_id,
            name: row.full_name,
            email: row.email,
            mobile: row.mobile,
            profileCreatedBy: row.created_by,
            gender: row.gender,
            dob: row.dob,
            heightCm: row.height_cm,
            religion: row.religion,
            motherTongue: row.mother_tongue,
            maritalStatus: row.marital_status,
            aboutMe: row.about_me,
            isAdmin: row.role === 'admin',
            status: row.profile_status || 'active',
            profilePicture: dbPrimaryPhoto || extras.profilePicture || null,
            photos: dbPhotos.length ? dbPhotos : (Array.isArray(extras.photos) ? extras.photos : []),
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update user profile
// @route   PUT /api/users/profile
const updateUserProfile = async (req, res) => {
    try {
        const current = await query(
            `SELECT u.user_id, p.profile_id
             FROM users u
             LEFT JOIN profiles p ON p.user_id = u.user_id
             WHERE u.user_id = ?
             LIMIT 1`,
            [req.user.user_id]
        );

        if (!current.length || !current[0].profile_id) {
            return res.status(404).json({ message: 'User not found' });
        }

        const profileId = current[0].profile_id;

        await query(
            `UPDATE users
             SET email = COALESCE(?, email),
                 mobile = COALESCE(?, mobile)
             WHERE user_id = ?`,
            [req.body.email || null, req.body.mobile || null, req.user.user_id]
        );

        await query(
            `UPDATE profiles
             SET full_name = COALESCE(?, full_name),
                 created_by = COALESCE(?, created_by),
                 gender = COALESCE(?, gender),
                 dob = COALESCE(?, dob),
                 height_cm = COALESCE(?, height_cm),
                 religion = COALESCE(?, religion),
                 mother_tongue = COALESCE(?, mother_tongue),
                 marital_status = COALESCE(?, marital_status),
                 about_me = COALESCE(?, about_me)
             WHERE profile_id = ?`,
            [
                req.body.name || null,
                req.body.profileCreatedBy ? normalizeCreatedByInput(req.body.profileCreatedBy) : null,
                normalizeGenderInput(req.body.gender),
                req.body.dob || null,
                extractHeightCm(req.body.heightCm || req.body.height),
                req.body.religion || null,
                req.body.motherTongue || null,
                req.body.maritalStatus ? normalizeMaritalStatusInput(req.body.maritalStatus) : null,
                req.body.aboutMe || null,
                profileId,
            ]
        );

        let photosPayload = null;
        if (Array.isArray(req.body.photos)) {
            photosPayload = req.body.photos;
        } else if (Object.prototype.hasOwnProperty.call(req.body, 'profilePicture')) {
            photosPayload = req.body.profilePicture ? [req.body.profilePicture] : [];
        }

        if (Array.isArray(photosPayload)) {
            const canUsePhotoTable = photosPayload.every((photo) =>
                typeof photo === 'string' && !isInlineDataUrl(photo) && photo.length <= 1024
            );

            await query('DELETE FROM profile_photos WHERE profile_id = ?', [profileId]);

            if (canUsePhotoTable) {
                for (let index = 0; index < Math.min(photosPayload.length, 6); index += 1) {
                    const photoUrl = photosPayload[index];
                    await query(
                        'INSERT INTO profile_photos (profile_id, photo_url, is_primary) VALUES (?, ?, ?)',
                        [profileId, photoUrl, index === 0]
                    );
                }
            }
        }

        await upsertProfileExtras(profileId, req.body);

        const updated = await getProfileDetailsByUserId(req.user.user_id);
        res.json({
            ...updated,
            token: generateToken(req.user.user_id),
        });
    } catch (error) {
        console.error('Profile update error:', error);
        res.status(500).json({ message: error.message || 'Server Error updating profile' });
    }
};

// @desc    Send interest to a user
// @route   POST /api/users/interest/:id
const sendInterest = async (req, res) => {
    try {
        if (!req.user.profile_id) {
            return res.status(400).json({ message: 'Current profile not found' });
        }

        const targetProfile = await query(
            'SELECT profile_id FROM profiles WHERE profile_id = ? LIMIT 1',
            [req.params.id]
        );

        if (!targetProfile.length) {
            return res.status(404).json({ message: 'User not found' });
        }

        if (Number(req.params.id) === Number(req.user.profile_id)) {
            return res.status(400).json({ message: 'Cannot send interest to self' });
        }

        await query(
            `INSERT INTO interests (sender_profile_id, receiver_profile_id, status)
             VALUES (?, ?, 'pending')
             ON DUPLICATE KEY UPDATE status = VALUES(status), created_at = CURRENT_TIMESTAMP`,
            [req.user.profile_id, req.params.id]
        );

        await query(
            `INSERT INTO favorites (profile_id, favorite_profile_id)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE favorite_profile_id = VALUES(favorite_profile_id)`,
            [req.user.profile_id, req.params.id]
        );

        res.json({ message: 'Interest sent and profile saved!' });
    } catch (error) {
        console.error('Send interest error:', error);
        res.status(500).json({ message: error.message || 'Server Error sending interest' });
    }
};

// @desc    Toggle favorite
// @route   POST /api/users/favorite/:id
const toggleFavorite = async (req, res) => {
    try {
        if (!req.user.profile_id) {
            return res.status(400).json({ message: 'Current profile not found' });
        }

        const existing = await query(
            `SELECT id FROM favorites
             WHERE profile_id = ? AND favorite_profile_id = ?
             LIMIT 1`,
            [req.user.profile_id, req.params.id]
        );

        if (existing.length) {
            await query('DELETE FROM favorites WHERE id = ?', [existing[0].id]);
            res.json({ message: 'Removed from favorites', isFavorite: false });
        } else {
            await query(
                'INSERT INTO favorites (profile_id, favorite_profile_id) VALUES (?, ?)',
                [req.user.profile_id, req.params.id]
            );
            res.json({ message: 'Added to favorites', isFavorite: true });
        }
    } catch (error) {
        console.error('Toggle favorite error:', error);
        res.status(500).json({ message: error.message || 'Server Error toggling favorite' });
    }
};

const getUsers = async (req, res) => {
    try {
        const currentProfileId = req.user.profile_id || 0;
        const currentUserProfile = await getProfileDetailsByUserId(req.user.user_id);
        const currentGender = String(currentUserProfile?.gender || '').trim().toLowerCase();
        const targetGender = currentGender === 'female'
            ? 'male'
            : currentGender === 'male'
                ? 'female'
                : null;

        const params = [currentProfileId];
        let genderClause = '';
        if (targetGender) {
            genderClause = ' AND LOWER(p.gender) = ?';
            params.push(targetGender);
        }

        const rows = await query(
            `SELECT
                p.profile_id,
                p.full_name,
                p.gender,
                p.dob,
                p.religion,
                p.about_me,
                u.email,
                u.role,
                u.status,
                pp.photo_url
             FROM profiles p
             JOIN users u ON u.user_id = p.user_id
             LEFT JOIN profile_photos pp ON pp.profile_id = p.profile_id AND pp.is_primary = true
             WHERE p.profile_id <> ? AND u.role <> 'admin' AND u.status = 'active'${genderClause}
             ORDER BY p.profile_id DESC`,
            params
        );

        const pictureFallbackMap = await getProfilePictureFallbackMap(rows.map((row) => row.profile_id));

        let users = rows.map((row) => ({
            _id: row.profile_id,
            name: row.full_name,
            email: row.email,
            gender: row.gender,
            dob: row.dob,
            religion: row.religion,
            aboutMe: row.about_me,
            profilePicture: row.photo_url || pictureFallbackMap.get(Number(row.profile_id)) || null,
            isAdmin: row.role === 'admin',
            status: row.status,
        }));

        // Safety filter to ensure same-gender profiles never leak when target gender is known.
        if (targetGender) {
            users = users.filter((u) => String(u.gender || '').trim().toLowerCase() === targetGender);
        }

        res.json(users);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get dashboard stats
// @route   GET /api/users/dashboard
const getDashboardStats = async (req, res) => {
    try {
        if (!req.user.profile_id) {
            return res.status(400).json({ message: 'Current profile not found' });
        }

        const viewedRows = await query(
            'SELECT COUNT(*) AS total FROM profile_views WHERE viewed_profile_id = ?',
            [req.user.profile_id]
        );
        const savedRows = await query(
            'SELECT COUNT(*) AS total FROM favorites WHERE profile_id = ?',
            [req.user.profile_id]
        );
        const receivedRows = await query(
            'SELECT COUNT(*) AS total FROM interests WHERE receiver_profile_id = ?',
            [req.user.profile_id]
        );
        const sentRows = await query(
            'SELECT COUNT(*) AS total FROM interests WHERE sender_profile_id = ?',
            [req.user.profile_id]
        );
        const galleryRows = await query(
            'SELECT COUNT(*) AS total FROM profile_photos WHERE profile_id = ?',
            [req.user.profile_id]
        );

        res.json({
            viewedYou: viewedRows[0].total || 0,
            saved: savedRows[0].total || 0,
            receivedInterested: receivedRows[0].total || 0,
            sentInterests: sentRows[0].total || 0,
            gallery: galleryRows[0].total || 0,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get user's favorites list
// @route   GET /api/users/favorites
const getFavorites = async (req, res) => {
    try {
        if (!req.user.profile_id) {
            return res.status(400).json({ message: 'Current profile not found' });
        }

        const rows = await query(
            `SELECT
                p.profile_id,
                p.full_name,
                p.gender,
                p.dob,
                p.about_me,
                u.email,
                pp.photo_url
             FROM favorites f
             JOIN profiles p ON p.profile_id = f.favorite_profile_id
             JOIN users u ON u.user_id = p.user_id
             LEFT JOIN profile_photos pp ON pp.profile_id = p.profile_id AND pp.is_primary = true
             WHERE f.profile_id = ?
             ORDER BY f.id DESC`,
            [req.user.profile_id]
        );

        const pictureFallbackMap = await getProfilePictureFallbackMap(rows.map((row) => row.profile_id));

        res.json(rows.map((row) => ({
            _id: row.profile_id,
            name: row.full_name,
            email: row.email,
            gender: row.gender,
            dob: row.dob,
            aboutMe: row.about_me,
            profilePicture: row.photo_url || pictureFallbackMap.get(Number(row.profile_id)) || null,
        })));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get sent interests list
// @route   GET /api/users/interests-sent
const getInterestsSent = async (req, res) => {
    try {
        if (!req.user.profile_id) {
            return res.status(400).json({ message: 'Current profile not found' });
        }

        const rows = await query(
            `SELECT
                i.interest_id,
                i.status,
                i.created_at,
                p.profile_id,
                p.full_name,
                pp.photo_url
             FROM interests i
             JOIN profiles p ON p.profile_id = i.receiver_profile_id
             LEFT JOIN profile_photos pp ON pp.profile_id = p.profile_id AND pp.is_primary = true
             WHERE i.sender_profile_id = ?
             ORDER BY i.created_at DESC`,
            [req.user.profile_id]
        );

        const pictureFallbackMap = await getProfilePictureFallbackMap(rows.map((row) => row.profile_id));

        res.json(rows.map((row) => ({
            _id: row.interest_id,
            status: row.status,
            updatedAt: row.created_at,
            receiver: {
                _id: row.profile_id,
                name: row.full_name,
                profilePicture: row.photo_url || pictureFallbackMap.get(Number(row.profile_id)) || null,
            },
        })));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get received interests list
// @route   GET /api/users/interests-received
const getInterestsReceived = async (req, res) => {
    try {
        if (!req.user.profile_id) {
            return res.status(400).json({ message: 'Current profile not found' });
        }

        const rows = await query(
            `SELECT
                i.interest_id,
                i.status,
                i.created_at,
                p.profile_id,
                p.full_name,
                pp.photo_url
             FROM interests i
             JOIN profiles p ON p.profile_id = i.sender_profile_id
             LEFT JOIN profile_photos pp ON pp.profile_id = p.profile_id AND pp.is_primary = true
             WHERE i.receiver_profile_id = ?
             ORDER BY i.created_at DESC`,
            [req.user.profile_id]
        );

        const pictureFallbackMap = await getProfilePictureFallbackMap(rows.map((row) => row.profile_id));

        res.json(rows.map((row) => ({
            _id: row.interest_id,
            status: row.status,
            updatedAt: row.created_at,
            sender: {
                _id: row.profile_id,
                name: row.full_name,
                profilePicture: row.photo_url || pictureFallbackMap.get(Number(row.profile_id)) || null,
            },
        })));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update received interest status
// @route   PUT /api/users/interests/:id/status
const updateInterestStatus = async (req, res) => {
    try {
        if (!req.user.profile_id) {
            return res.status(400).json({ message: 'Current profile not found' });
        }

        const { status } = req.body;
        const allowedStatuses = ['pending', 'accepted', 'declined'];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({ message: 'Invalid status value' });
        }

        const existing = await query(
            `SELECT interest_id
             FROM interests
             WHERE interest_id = ? AND receiver_profile_id = ?
             LIMIT 1`,
            [req.params.id, req.user.profile_id]
        );

        if (!existing.length) {
            return res.status(404).json({ message: 'Interest not found' });
        }

        await query(
            `UPDATE interests
             SET status = ?, created_at = CURRENT_TIMESTAMP
             WHERE interest_id = ?`,
            [status, req.params.id]
        );

        res.json({ message: 'Interest status updated', status });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get all users for admin
// @route   GET /api/users/admin
const getAllUsersAdmin = async (req, res) => {
    try {
        const rows = await query(
            `SELECT
                p.profile_id,
                p.full_name,
                p.gender,
                p.dob,
                u.user_id,
                u.email,
                u.mobile,
                u.role,
                u.status,
                ps.status AS profile_status
             FROM users u
             LEFT JOIN profiles p ON p.user_id = u.user_id
             LEFT JOIN profile_status ps ON ps.profile_id = p.profile_id
             ORDER BY u.created_at DESC`
        );

        res.json(rows.map((row) => ({
            _id: row.profile_id,
            userId: row.user_id,
            name: row.full_name,
            email: row.email,
            mobile: row.mobile,
            gender: row.gender,
            dob: row.dob,
            role: row.role,
            status: row.profile_status || row.status,
            isApproved: (row.profile_status || row.status) === 'active',
        })));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Approve or Block user
// @route   PUT /api/users/approve/:id
const toggleApproval = async (req, res) => {
    try {
        const targetProfileId = req.params.id;
        const current = await query(
            'SELECT status FROM profile_status WHERE profile_id = ? LIMIT 1',
            [targetProfileId]
        );

        if (!current.length) {
            await query(
                'INSERT INTO profile_status (profile_id, status) VALUES (?, ?)',
                [targetProfileId, 'active']
            );
            return res.json({ message: 'User Approved', isApproved: true });
        }

        const nextStatus = current[0].status === 'active' ? 'hidden' : 'active';
        await query(
            'UPDATE profile_status SET status = ? WHERE profile_id = ?',
            [nextStatus, targetProfileId]
        );

        res.json({ message: nextStatus === 'active' ? 'User Approved' : 'User Blocked', isApproved: nextStatus === 'active' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    authUser, registerUser, getUserProfile, updateUserProfile,
    getUsers, sendInterest, toggleFavorite, getAllUsersAdmin, toggleApproval,
    getDashboardStats, getFavorites, getInterestsReceived, getInterestsSent,
    getUserById, updateInterestStatus,
    verifyForgotPasswordEmail, resetForgotPassword,
};
