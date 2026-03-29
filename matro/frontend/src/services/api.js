import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000,
});

api.interceptors.request.use((config) => {
    const user = JSON.parse(localStorage.getItem('currentUser_v1') || 'null');
    if (user?.token) {
        config.headers.Authorization = `Bearer ${user.token}`;
    }
    return config;
});

const extractError = (error, fallbackMessage) => {
    const message = error?.response?.data?.message || fallbackMessage;
    return new Error(message);
};

export const login = async (formData) => {
    try {
        const { data } = await api.post('/users/login', formData);
        localStorage.setItem('currentUser_v1', JSON.stringify(data));
        return { data };
    } catch (error) {
        throw extractError(error, 'Login failed');
    }
};

export const register = async (formData) => {
    try {
        const { data } = await api.post('/users', formData);
        localStorage.setItem('currentUser_v1', JSON.stringify(data));
        return { data };
    } catch (error) {
        throw extractError(error, 'Registration failed');
    }
};

export const verifyForgotPasswordEmail = async (email) => {
    try {
        return await api.post('/users/forgot-password/verify', { email });
    } catch (error) {
        throw extractError(error, 'Failed to verify email');
    }
};

export const resetForgotPassword = async ({ email, newPassword, confirmPassword }) => {
    try {
        return await api.post('/users/forgot-password/reset', { email, newPassword, confirmPassword });
    } catch (error) {
        throw extractError(error, 'Failed to reset password');
    }
};

export const getProfile = async (id) => {
    try {
        if (id) {
            return await api.get(`/users/by-id/${id}`);
        }
        return await api.get('/users/profile');
    } catch (error) {
        throw extractError(error, 'Failed to fetch profile');
    }
};

export const updateProfile = async (formData) => {
    try {
        const response = await api.put('/users/profile', formData);
        const latest = response?.data;
        const existing = JSON.parse(localStorage.getItem('currentUser_v1') || 'null') || {};
        if (latest?.token) {
            localStorage.setItem('currentUser_v1', JSON.stringify({
                ...existing,
                ...latest,
                token: latest.token,
            }));
        }
        return response;
    } catch (error) {
        throw extractError(error, 'Failed to update profile');
    }
};

export const getProfiles = async () => {
    try {
        return await api.get('/users');
    } catch (error) {
        throw extractError(error, 'Failed to fetch profiles');
    }
};

export const sendInterest = async (id) => {
    try {
        return await api.post(`/users/interest/${id}`);
    } catch (error) {
        throw extractError(error, 'Failed to send interest');
    }
};

export const getSentInterestsList = async () => {
    const { data } = await getInterestsSent();
    return { data: data.map((item) => item.receiver?._id).filter(Boolean) };
};

export const toggleFavorite = async (id) => {
    try {
        return await api.post(`/users/favorite/${id}`);
    } catch (error) {
        throw extractError(error, 'Failed to toggle favorite');
    }
};

export const sendMessage = async (payload) => {
    try {
        return await api.post('/messages', payload);
    } catch (error) {
        throw extractError(error, 'Failed to send message');
    }
};

export const getConversations = async () => {
    try {
        return await api.get('/messages/conversations');
    } catch (error) {
        throw extractError(error, 'Failed to fetch conversations');
    }
};

export const getMessages = async (userId) => {
    try {
        return await api.get(`/messages/${userId}`);
    } catch (error) {
        throw extractError(error, 'Failed to fetch messages');
    }
};

export const getAdminUsers = async () => {
    try {
        return await api.get('/users/admin');
    } catch (error) {
        throw extractError(error, 'Failed to fetch admin users');
    }
};

export const toggleApproval = async (id) => {
    try {
        return await api.put(`/users/approve/${id}`);
    } catch (error) {
        throw extractError(error, 'Failed to toggle approval');
    }
};

export const getDashboardStats = async () => {
    try {
        return await api.get('/users/dashboard');
    } catch (error) {
        throw extractError(error, 'Failed to fetch dashboard stats');
    }
};

export const getFavorites = async () => {
    try {
        return await api.get('/users/favorites');
    } catch (error) {
        throw extractError(error, 'Failed to fetch favorites');
    }
};

export const getInterestsReceived = async () => {
    try {
        return await api.get('/users/interests-received');
    } catch (error) {
        throw extractError(error, 'Failed to fetch received interests');
    }
};

export const getInterestsSent = async () => {
    try {
        return await api.get('/users/interests-sent');
    } catch (error) {
        throw extractError(error, 'Failed to fetch sent interests');
    }
};

export const updateInterestStatus = async (id, status) => {
    try {
        return await api.put(`/users/interests/${id}/status`, { status });
    } catch (error) {
        throw extractError(error, 'Failed to update interest status');
    }
};

// Gallery operations are backed by profile photos in updateProfile/getProfile.
export const getGallery = async () => {
    try {
        const { data } = await getProfile();
        return { data: data.photos || [] };
    } catch (error) {
        throw extractError(error, 'Failed to fetch gallery');
    }
};

export const addGalleryPhoto = async (base64) => {
    try {
        const { data } = await getProfile();
        const photos = Array.isArray(data.photos) ? data.photos : [];
        const nextPhotos = [...photos, base64].slice(0, 6);
        await updateProfile({ photos: nextPhotos });
        return { data: { photos: nextPhotos } };
    } catch (error) {
        throw extractError(error, 'Failed to add gallery photo');
    }
};

export const deleteGalleryPhoto = async (index) => {
    try {
        const { data } = await getProfile();
        const photos = Array.isArray(data.photos) ? data.photos : [];
        const nextPhotos = photos.filter((_, i) => i !== index);
        await updateProfile({ photos: nextPhotos });
        return { data: { photos: nextPhotos } };
    } catch (error) {
        throw extractError(error, 'Failed to delete gallery photo');
    }
};

export const getMembershipPlans = async () => {
    try {
        return await api.get('/admin/plans');
    } catch (error) {
        throw extractError(error, 'Failed to fetch membership plans');
    }
};

export const createMembershipPlan = async (data) => {
    try {
        return await api.post('/admin/plans', data);
    } catch (error) {
        throw extractError(error, 'Failed to create membership plan');
    }
};

export const updateMembershipPlan = async (id, data) => {
    try {
        return await api.put(`/admin/plans/${id}`, data);
    } catch (error) {
        throw extractError(error, 'Failed to update membership plan');
    }
};

export const deleteMembershipPlan = async (id) => {
    try {
        return await api.delete(`/admin/plans/${id}`);
    } catch (error) {
        throw extractError(error, 'Failed to delete membership plan');
    }
};

export const updateSettings = async (data) => {
    try {
        return await api.put('/admin/settings', data);
    } catch (error) {
        throw extractError(error, 'Failed to update settings');
    }
};

export const getSettings = async () => {
    try {
        return await api.get('/admin/settings');
    } catch (error) {
        throw extractError(error, 'Failed to fetch settings');
    }
};

export const getCountries = async () => {
    try {
        const { data } = await api.get('/countries');
        return data;
    } catch (_error) {
        return [
            { name: 'India', code: 'IN' },
            { name: 'United States', code: 'US' },
            { name: 'United Kingdom', code: 'GB' },
            { name: 'Canada', code: 'CA' },
            { name: 'Australia', code: 'AU' },
        ];
    }
};

export default {
    login,
    register,
    verifyForgotPasswordEmail,
    resetForgotPassword,
    getProfile,
    updateProfile,
    getProfiles,
    sendInterest,
    getSentInterestsList,
    toggleFavorite,
    sendMessage,
    getConversations,
    getMessages,
    getAdminUsers,
    toggleApproval,
    getDashboardStats,
    getFavorites,
    getInterestsReceived,
    getInterestsSent,
    updateInterestStatus,
    getGallery,
    addGalleryPhoto,
    deleteGalleryPhoto,
    createMembershipPlan,
    updateMembershipPlan,
    deleteMembershipPlan,
    getMembershipPlans,
    updateSettings,
    getSettings,
    getCountries,
};
