/* eslint-disable no-console */
require('dotenv').config();

const bcrypt = require('bcryptjs');
const { connectDB, query } = require('../config/db');

const COMMUNITY_NAME = 'Not Specified';

const DEMO_USERS = [
    {
        email: 'demo.user@milana.local',
        mobile: '9000000001',
        name: 'Demo User',
        gender: 'female',
        dob: '1997-02-14',
        heightCm: 160,
        maritalStatus: 'never_married',
        religion: 'Hindu',
        motherTongue: 'Kannada',
        aboutMe: 'Local demo account for Explore/Interests/Messages validation.',
        password: 'Demo@123',
        photo: 'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=900&q=80',
    },
    {
        email: 'rahul.gowda@milana.local',
        mobile: '9000000002',
        name: 'Rahul Gowda',
        gender: 'male',
        dob: '1994-05-10',
        heightCm: 178,
        maritalStatus: 'never_married',
        religion: 'Hindu',
        motherTongue: 'Kannada',
        aboutMe: 'Entrepreneur from Bengaluru.',
        password: 'Demo@123',
        photo: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=900&q=80',
    },
    {
        email: 'sindhu.bhat@milana.local',
        mobile: '9000000003',
        name: 'Sindhu Bhat',
        gender: 'female',
        dob: '1998-01-22',
        heightCm: 158,
        maritalStatus: 'never_married',
        religion: 'Hindu',
        motherTongue: 'Kannada',
        aboutMe: 'Doctor passionate about family values.',
        password: 'Demo@123',
        photo: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=900&q=80',
    },
    {
        email: 'karthik.rao@milana.local',
        mobile: '9000000004',
        name: 'Karthik Rao',
        gender: 'male',
        dob: '1992-09-12',
        heightCm: 173,
        maritalStatus: 'never_married',
        religion: 'Hindu',
        motherTongue: 'Kannada',
        aboutMe: 'CA based in Mangaluru.',
        password: 'Demo@123',
        photo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=80',
    },
    {
        email: 'deepa.kulkarni@milana.local',
        mobile: '9000000005',
        name: 'Deepa Kulkarni',
        gender: 'female',
        dob: '1996-11-30',
        heightCm: 165,
        maritalStatus: 'never_married',
        religion: 'Hindu',
        motherTongue: 'Marathi',
        aboutMe: 'Teacher who loves music and travel.',
        password: 'Demo@123',
        photo: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=80',
    },
    {
        email: 'priya.hegde@milana.local',
        mobile: '9000000006',
        name: 'Priya Hegde',
        gender: 'female',
        dob: '1998-04-18',
        heightCm: 162,
        maritalStatus: 'never_married',
        religion: 'Hindu',
        motherTongue: 'Kannada',
        aboutMe: 'Software engineer in Mysuru.',
        password: 'Demo@123',
        photo: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=900&q=80',
    },
];

const ensureCommunityId = async () => {
    const rows = await query('SELECT community_id FROM communities WHERE community_name = ? LIMIT 1', [COMMUNITY_NAME]);
    if (rows.length) return rows[0].community_id;

    const result = await query('INSERT INTO communities (community_name) VALUES (?)', [COMMUNITY_NAME]);
    return result.insertId;
};

const ensureUserAndProfile = async (communityId, user) => {
    const userRows = await query('SELECT user_id FROM users WHERE email = ? LIMIT 1', [user.email]);

    let userId;
    if (userRows.length) {
        userId = userRows[0].user_id;
        await query(
            `UPDATE users
             SET mobile = ?, role = 'member', status = 'active'
             WHERE user_id = ?`,
            [user.mobile, userId]
        );
    } else {
        const passwordHash = await bcrypt.hash(user.password, 10);
        const result = await query(
            `INSERT INTO users (email, mobile, password_hash, role, status)
             VALUES (?, ?, ?, 'member', 'active')`,
            [user.email, user.mobile, passwordHash]
        );
        userId = result.insertId;
    }

    const profileRows = await query('SELECT profile_id FROM profiles WHERE user_id = ? LIMIT 1', [userId]);

    let profileId;
    if (profileRows.length) {
        profileId = profileRows[0].profile_id;
        await query(
            `UPDATE profiles
             SET created_by = 'self',
                 full_name = ?,
                 gender = ?,
                 dob = ?,
                 height_cm = ?,
                 marital_status = ?,
                 religion = ?,
                 community = ?,
                 mother_tongue = ?,
                 about_me = ?
             WHERE profile_id = ?`,
            [
                user.name,
                user.gender,
                user.dob,
                user.heightCm,
                user.maritalStatus,
                user.religion,
                communityId,
                user.motherTongue,
                user.aboutMe,
                profileId,
            ]
        );
    } else {
        const result = await query(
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
            ) VALUES (?, 'self', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                userId,
                user.name,
                user.gender,
                user.dob,
                user.heightCm,
                user.maritalStatus,
                user.religion,
                communityId,
                user.motherTongue,
                user.aboutMe,
            ]
        );
        profileId = result.insertId;
    }

    await query(
        `INSERT INTO profile_status (profile_id, status)
         VALUES (?, 'active')
         ON DUPLICATE KEY UPDATE status = 'active'`,
        [profileId]
    );

    await query('DELETE FROM profile_photos WHERE profile_id = ?', [profileId]);
    await query(
        'INSERT INTO profile_photos (profile_id, photo_url, is_primary) VALUES (?, ?, 1)',
        [profileId, user.photo]
    );

    return { userId, profileId };
};

const ensureInterest = async (senderProfileId, receiverProfileId, status) => {
    await query(
        `INSERT INTO interests (sender_profile_id, receiver_profile_id, status, created_at)
         VALUES (?, ?, ?, CURRENT_TIMESTAMP)
         ON DUPLICATE KEY UPDATE status = VALUES(status), created_at = VALUES(created_at)`,
        [senderProfileId, receiverProfileId, status]
    );
};

const ensureThread = async (profileA, profileB) => {
    const p1 = Math.min(Number(profileA), Number(profileB));
    const p2 = Math.max(Number(profileA), Number(profileB));

    const existing = await query(
        'SELECT thread_id FROM chat_threads WHERE profile1 = ? AND profile2 = ? LIMIT 1',
        [p1, p2]
    );

    if (existing.length) return existing[0].thread_id;

    const result = await query(
        'INSERT INTO chat_threads (profile1, profile2) VALUES (?, ?)',
        [p1, p2]
    );

    return result.insertId;
};

const ensureSeededMessages = async (profileA, profileB, messages) => {
    const threadId = await ensureThread(profileA, profileB);

    await query('DELETE FROM messages WHERE thread_id = ? AND message LIKE ?', [threadId, '[seed] %']);

    for (const item of messages) {
        await query(
            `INSERT INTO messages (thread_id, sender_profile_id, message, sent_at)
             VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
            [threadId, item.senderProfileId, `[seed] ${item.text}`]
        );
    }
};

(async () => {
    try {
        await connectDB();
        const communityId = await ensureCommunityId();

        const profileMap = {};
        for (const user of DEMO_USERS) {
            const { profileId } = await ensureUserAndProfile(communityId, user);
            profileMap[user.email] = profileId;
        }

        const demoId = profileMap['demo.user@milana.local'];
        const rahulId = profileMap['rahul.gowda@milana.local'];
        const sindhuId = profileMap['sindhu.bhat@milana.local'];
        const karthikId = profileMap['karthik.rao@milana.local'];
        const deepaId = profileMap['deepa.kulkarni@milana.local'];
        const priyaId = profileMap['priya.hegde@milana.local'];

        // Received by demo user
        await ensureInterest(rahulId, demoId, 'pending');
        await ensureInterest(sindhuId, demoId, 'accepted');
        await ensureInterest(karthikId, demoId, 'declined');

        // Sent by demo user
        await ensureInterest(demoId, deepaId, 'pending');
        await ensureInterest(demoId, priyaId, 'accepted');

        await ensureSeededMessages(demoId, rahulId, [
            { senderProfileId: rahulId, text: 'Hello, how are you?' },
            { senderProfileId: demoId, text: 'Hi Rahul, I am doing well.' },
        ]);

        await ensureSeededMessages(demoId, deepaId, [
            { senderProfileId: deepaId, text: 'Nice to connect with you.' },
        ]);

        console.log('DEMO_SEED_SUCCESS');
        console.log('Login with: demo.user@milana.local / Demo@123');
        process.exit(0);
    } catch (error) {
        console.error('DEMO_SEED_FAIL', error.message);
        process.exit(1);
    }
})();
