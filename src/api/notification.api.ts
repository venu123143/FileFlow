// src/api/notification.ts
import apiClient from "@/api/axios";
import cacheApi from "@/api/cache.api";

const getUserNotifications = async (params?: { limit?: number; cursor?: string; unreadOnly?: boolean; }) => {
    const response = await apiClient.get("/notification", { params });
    return response.data;
};

const getUnreadNotificationsCount = async () => {
    const response = await apiClient.get("/notification/unread-count");
    return response.data;
};

const markNotificationAsRead = async (notificationId: string) => {
    const response = await apiClient.patch(`/notification/${notificationId}/read`);
    return response.data;
};

const markAllNotificationsAsRead = async () => {
    const response = await apiClient.patch("/notification/mark-all-read");
    return response.data;
};

// Cache job APIs (using cache API endpoints)
const getCacheJobs = async (params?: { status?: string; jobType?: string; page?: number; limit?: number }) => {
    return cacheApi.listCacheJobs(params);
};

const getCacheJobStatus = async (jobId: string) => {
    return cacheApi.getCacheJobStatus(jobId);
};

const cancelCacheJob = async (jobId: string) => {
    return cacheApi.cancelCacheJob(jobId);
};

const refreshCacheJob = async (objectKeys: string[]) => {
    return cacheApi.refreshCache(objectKeys);
};

const warmCacheJob = async (objectKeys: string[]) => {
    return cacheApi.warmCache(objectKeys);
};

export default {
    getUserNotifications,
    getUnreadNotificationsCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    getCacheJobs,
    getCacheJobStatus,
    cancelCacheJob,
    refreshCacheJob,
    warmCacheJob,
};
