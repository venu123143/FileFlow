import apiClient from "@/api/axios";
import { type GetAllUsersAttributes, type SignupDto } from "@/types/user.types";

const login = async (email: string, password: string) => {
    try {
        const response = await apiClient.post('/auth/login', { email, password });
        return response.data;
    } catch (error) {
        throw error;
    }
};

const register = async (data: SignupDto) => {
    try {
        const response = await apiClient.post('/auth/signup', data);
        return response.data;
    } catch (error) {
        throw error;
    }
};

const verifyEmail = async (token: string) => {
    try {
        const response = await apiClient.post('/verify-email', { token });
        return response.data;
    } catch (error) {
        throw error;
    }
};

const logout = async () => {
    try {
        const response = await apiClient.post('/auth/logout');
        return response.data;
    } catch (error) {
        throw error;
    }
};

const getAllUsers = async (attributes: GetAllUsersAttributes) => {
    try {
        const response = await apiClient.get('/auth/user/all', { params: attributes });
        return response.data;
    } catch (error) {
        throw error;
    }
};

const setPin = async (pin: string) => {
    try {
        const response = await apiClient.post('/auth/user/set-pin', { pin });
        return response.data;
    } catch (error) {
        throw error;
    }
};

const verifyPin = async (pin: string) => {
    try {
        const response = await apiClient.post('/auth/user/verify-pin', { pin }, { withCredentials: true });
        return response.data;
    } catch (error) {
        throw error;
    }
};

const changePin = async (oldPin: string, newPin: string) => {
    try {
        const response = await apiClient.put('/auth/user/change-pin', { old_pin: oldPin, new_pin: newPin });
        return response.data;
    } catch (error) {
        throw error;
    }
};

const getSession = async () => {
    try {
        const response = await apiClient.get('/auth/user/get-session', { withCredentials: true });
        return response.data;
    } catch (error) {
        throw error;
    }
};

/**
 * Clear the PIN session (re-lock private files). Does not affect the login session.
 */
const revokePinSession = async () => {
    const response = await apiClient.post('/auth/user/revoke-session', {}, { withCredentials: true });
    return response.data;
};

/**
 * Refresh access token using refresh token
 */
const refreshToken = async (refreshToken: string) => {
    try {
        const response = await apiClient.post('/auth/refresh', { refresh_token: refreshToken });
        return response.data;
    } catch (error) {
        throw error;
    }
};

/**
 * Revoke one of the user's sessions by id (logout from a single device)
 */
const revokeSession = async (sessionId: string) => {
    try {
        const response = await apiClient.delete(`/auth/sessions/${sessionId}`);
        return response.data;
    } catch (error) {
        throw error;
    }
};

/**
 * Revoke all refresh tokens (logout from all devices)
 */
const revokeAllTokens = async () => {
    try {
        const response = await apiClient.post('/auth/revoke-all');
        return response.data;
    } catch (error) {
        throw error;
    }
};

/**
 * Get all active sessions for the authenticated user
 */
const getActiveSessions = async () => {
    try {
        const response = await apiClient.get('/auth/sessions');
        return response.data;
    } catch (error) {
        throw error;
    }
};

/**
 * Verify a 2FA TOTP code (or backup code) during login
 */
const verifyTwoFactorLogin = async (mfaToken: string, code: string) => {
    const response = await apiClient.post('/auth/login/verify-2fa', {
        mfa_token: mfaToken,
        code,
    });
    return response.data;
};

/**
 * Get current user's 2FA status and remaining backup code count
 */
const getTwoFactorStatus = async () => {
    const response = await apiClient.get('/auth/2fa/status');
    return response.data;
};

/**
 * Begin 2FA setup: generates a secret and QR code data URL
 */
const setupTwoFactor = async () => {
    const response = await apiClient.post('/auth/2fa/setup');
    return response.data;
};

/**
 * Complete 2FA setup by verifying the first 6-digit authenticator code
 */
const verifyTwoFactorSetup = async (code: string) => {
    const response = await apiClient.post('/auth/2fa/verify-setup', { code });
    return response.data;
};

/**
 * Disable 2FA (requires current password and a valid TOTP or backup code)
 */
const disableTwoFactor = async (password: string, code: string) => {
    const response = await apiClient.post('/auth/2fa/disable', { password, code });
    return response.data;
};

/**
 * Regenerate 8 single-use recovery backup codes (requires password and TOTP code)
 */
const regenerateBackupCodes = async (password: string, code: string) => {
    const response = await apiClient.post('/auth/2fa/backup-codes/regenerate', { password, code });
    return response.data;
};


export default {
    login,
    register,
    verifyEmail,
    logout,
    getAllUsers,
    setPin,
    verifyPin,
    changePin,
    getSession,
    revokePinSession,
    refreshToken,
    revokeSession,
    revokeAllTokens,
    getActiveSessions,
    verifyTwoFactorLogin,
    getTwoFactorStatus,
    setupTwoFactor,
    verifyTwoFactorSetup,
    disableTwoFactor,
    regenerateBackupCodes,
};