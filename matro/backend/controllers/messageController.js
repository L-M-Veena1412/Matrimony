const { query } = require('../config/db');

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

// @desc    Get all conversations for a user
// @route   GET /api/messages/conversations
const getConversations = async (req, res) => {
    try {
        if (!req.user.profile_id) {
            return res.status(400).json({ message: 'Current profile not found' });
        }

        const threads = await query(
            `SELECT thread_id, profile1, profile2
             FROM chat_threads
             WHERE profile1 = ? OR profile2 = ?
             ORDER BY thread_id DESC`,
            [req.user.profile_id, req.user.profile_id]
        );

        const conversations = [];
        for (const thread of threads) {
            const otherProfileId = Number(thread.profile1) === Number(req.user.profile_id)
                ? thread.profile2
                : thread.profile1;

            const otherProfileRows = await query(
                `SELECT p.profile_id, p.full_name, pp.photo_url
                 FROM profiles p
                 LEFT JOIN profile_photos pp ON pp.profile_id = p.profile_id AND pp.is_primary = true
                 WHERE p.profile_id = ?
                 LIMIT 1`,
                [otherProfileId]
            );

            if (!otherProfileRows.length) continue;

            const lastMessageRows = await query(
                `SELECT message, sent_at
                 FROM messages
                 WHERE thread_id = ?
                 ORDER BY sent_at DESC
                 LIMIT 1`,
                [thread.thread_id]
            );

            conversations.push({
                _id: otherProfileRows[0].profile_id,
                name: otherProfileRows[0].full_name,
                profilePicture: otherProfileRows[0].photo_url,
                lastMessage: lastMessageRows[0]?.message || '',
                lastMessageDate: lastMessageRows[0]?.sent_at || null,
                unreadCount: 0,
            });
        }

        res.json(conversations);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error fetching conversations' });
    }
};

// @desc    Send a message
// @route   POST /api/messages
const sendMessage = async (req, res) => {
    try {
        if (!req.user.profile_id) {
            return res.status(400).json({ message: 'Current profile not found' });
        }

        const { receiverId, content } = req.body;
        if (!receiverId || !content) {
            return res.status(400).json({ message: 'receiverId and content are required' });
        }

        const threadId = await ensureThread(req.user.profile_id, receiverId);
        const result = await query(
            `INSERT INTO messages (thread_id, sender_profile_id, message)
             VALUES (?, ?, ?)`,
            [threadId, req.user.profile_id, content]
        );

        const rows = await query(
            `SELECT message_id AS _id, thread_id, sender_profile_id AS sender, message AS content, sent_at AS createdAt
             FROM messages WHERE message_id = ? LIMIT 1`,
            [result.insertId]
        );

        res.status(201).json(rows[0]);
    } catch (error) {
        res.status(500).json({ message: 'Error sending message' });
    }
};

// @desc    Get messages between two users
// @route   GET /api/messages/:userId
const getMessages = async (req, res) => {
    try {
        const { userId } = req.params;

        if (!userId || userId === 'undefined') {
            return res.status(400).json({ message: 'Invalid User ID' });
        }

        if (!req.user.profile_id) {
            return res.status(400).json({ message: 'Current profile not found' });
        }

        const p1 = Math.min(Number(req.user.profile_id), Number(userId));
        const p2 = Math.max(Number(req.user.profile_id), Number(userId));

        const threads = await query(
            'SELECT thread_id FROM chat_threads WHERE profile1 = ? AND profile2 = ? LIMIT 1',
            [p1, p2]
        );

        if (!threads.length) {
            return res.json([]);
        }

        const messages = await query(
            `SELECT
                message_id AS _id,
                sender_profile_id AS sender,
                message AS content,
                sent_at AS createdAt
             FROM messages
             WHERE thread_id = ?
             ORDER BY sent_at ASC`,
            [threads[0].thread_id]
        );

        res.json(messages);
    } catch (error) {
        console.error('Get messages error:', error);
        res.status(500).json({ message: 'Error fetching messages' });
    }
};

module.exports = { sendMessage, getMessages, getConversations };
