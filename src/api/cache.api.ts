import apiClient from "@/api/axios";

export type CacheWarmStatus = 'pending' | 'warming' | 'warmed' | 'failed' | 'skipped';
export type CacheHitStatus = 'HIT' | 'MISS' | 'EXPIRED' | 'STALE' | 'BYPASS' | 'DYNAMIC' | 'UNKNOWN' | 'ERROR';
export type CacheJobType = 'warm' | 'refresh';

export interface CacheWarmResponse {
    jobId: string;
    status: CacheWarmStatus;
    message: string;
    totalRequested: number;
}

export interface CacheJobStatus {
    jobId: string;
    jobType?: CacheJobType;
    status: CacheWarmStatus;
    progress: {
        total: number;
        completed: number;
        failed: number;
        skipped: number;
    };
    results: Array<{
        objectKey: string;
        status: CacheWarmStatus;
        cacheHitStatus?: CacheHitStatus;
        totalBytes?: number;
        cacheStatus?: string;
        httpStatus?: number;
        error?: string;
        startedAt: string;
        completedAt?: string;
        durationMs?: number;
        retried?: boolean;
    }>;
    createdAt: string;
    updatedAt: string;
    completedAt?: string;
}

export interface CacheQueueMetrics {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
    total: number;
}

/**
 * Queue a cache warming job for the given object keys
 */
export const warmCache = async (objectKeys: string[]): Promise<CacheWarmResponse> => {
    const response = await apiClient.post("/cache/warm", { objectKeys });
    return response.data?.data ?? response.data;
};

/**
 * Queue a cache refresh job (purge + warm) for the given object keys
 * This is the "re-cache" functionality
 */
export const refreshCache = async (objectKeys: string[]): Promise<CacheWarmResponse> => {
    const response = await apiClient.post("/cache/refresh", { objectKeys });
    return response.data?.data ?? response.data;
};

/**
 * Get the status of a cache job
 */
export const getCacheJobStatus = async (jobId: string): Promise<CacheJobStatus> => {
    const response = await apiClient.get(`/cache/job/${jobId}`);
    return response.data?.data ?? response.data;
};

/**
 * List cache jobs with optional filters
 */
export const listCacheJobs = async (params?: {
    status?: string;
    jobType?: string;
    page?: number;
    limit?: number;
}): Promise<{
    jobs: CacheJobStatus[];
    metadata: { total: number; page: number; limit: number; totalPages: number };
}> => {
    const response = await apiClient.get("/cache/jobs", { params });
    return response.data?.data ?? response.data;
};

/**
 * Cancel a cache job
 */
export const cancelCacheJob = async (jobId: string): Promise<{ jobId: string }> => {
    const response = await apiClient.delete(`/cache/job/${jobId}`);
    return response.data?.data ?? response.data;
};

/**
 * Get cache queue metrics
 */
export const getCacheQueueMetrics = async (): Promise<CacheQueueMetrics> => {
    const response = await apiClient.get("/cache/metrics");
    return response.data?.data ?? response.data;
};

export default {
    warmCache,
    refreshCache,
    getCacheJobStatus,
    listCacheJobs,
    cancelCacheJob,
    getCacheQueueMetrics,
};