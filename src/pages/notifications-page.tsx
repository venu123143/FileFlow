"use client"

import { useState, useMemo, useCallback, startTransition, useEffect, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
    Bell,
    CheckCircle,
    Search,
    Paperclip,
    FileText,
    Upload,
    Trash2,
    Share2,
    AlertTriangle,
    XCircle,
    MessageSquare,
    ExternalLink,
    RefreshCw,
    Zap,
    Hourglass,
    AlertCircle,
    Clock,
    X,
    Loader2,
    ArrowDownRight,
    HelpCircle
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { useNotifications, NotificationType, type NotificationAttributes } from "@/contexts/NotificationContext"
import notificationApi from "@/api/notification.api"
import { toast } from "sonner"


type FileNotificationType =
    | typeof NotificationType.FILE_SHARED
    | typeof NotificationType.FILE_SHARE_REVOKED
    | typeof NotificationType.FILE_UPDATED
    | typeof NotificationType.FILE_UPLOAD_COMPLETED
    | typeof NotificationType.FILE_UPLOAD_FAILED
    | typeof NotificationType.MULTIPART_UPLOAD_COMPLETED
    | typeof NotificationType.MULTIPART_UPLOAD_FAILED
    | typeof NotificationType.FILE_DELETED
    | typeof NotificationType.FILE_COMMENTED

type StorageNotificationType =
    | typeof NotificationType.STORAGE_QUOTA_WARNING
    | typeof NotificationType.STORAGE_QUOTA_EXCEEDED;

type SharingNotificationType =
    | typeof NotificationType.FILE_SHARED
    | typeof NotificationType.FILE_SHARE_REVOKED
    | typeof NotificationType.SHARE_EXPIRED
    | typeof NotificationType.PUBLIC_LINK_ACCESSED

// Helper function to get notification icon based on type
const getNotificationIcon = (type: string) => {
    switch (type) {
        case NotificationType.FILE_SHARED:
            return <Share2 className="h-4 w-4" />
        case NotificationType.FILE_SHARE_REVOKED:
            return <Trash2 className="h-4 w-4" />
        case NotificationType.FILE_UPLOAD_COMPLETED:
        case NotificationType.MULTIPART_UPLOAD_COMPLETED:
            return <Upload className="h-4 w-4" />
        case NotificationType.FILE_UPLOAD_FAILED:
        case NotificationType.MULTIPART_UPLOAD_FAILED:
            return <XCircle className="h-4 w-4" />
        case NotificationType.FILE_DELETED:
            return <Trash2 className="h-4 w-4" />
        case NotificationType.FILE_COMMENTED:
            return <MessageSquare className="h-4 w-4" />
        case NotificationType.STORAGE_QUOTA_WARNING:
        case NotificationType.STORAGE_QUOTA_EXCEEDED:
            return <AlertTriangle className="h-4 w-4" />
        case NotificationType.SHARE_EXPIRED:
        case NotificationType.PUBLIC_LINK_ACCESSED:
            return <ExternalLink className="h-4 w-4" />
        default:
            return <FileText className="h-4 w-4" />
    }
}

// Helper function to get notification type color
const getNotificationTypeColor = (type: string) => {
    switch (type) {
        case NotificationType.FILE_UPLOAD_COMPLETED:
        case NotificationType.MULTIPART_UPLOAD_COMPLETED:
            return "text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-950/30"
        case NotificationType.FILE_UPLOAD_FAILED:
        case NotificationType.MULTIPART_UPLOAD_FAILED:
            return "text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-950/30"
        case NotificationType.STORAGE_QUOTA_WARNING:
            return "text-yellow-600 dark:text-yellow-400 bg-yellow-100 dark:bg-yellow-950/30"
        case NotificationType.STORAGE_QUOTA_EXCEEDED:
            return "text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-950/30"
        case NotificationType.FILE_SHARED:
        case NotificationType.FILE_SHARE_REVOKED:
        case NotificationType.FILE_COMMENTED:
            return "text-primary bg-primary/10 dark:bg-primary/20"
        case NotificationType.FILE_DELETED:
            return "text-muted-foreground bg-muted"
        default:
            return "text-muted-foreground bg-muted"
    }
}

// Helper function to format timestamp
const formatTimestamp = (dateString: string | Date) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60))

    if (diffInMinutes < 1) return "Now"
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`
    if (diffInMinutes < 10080) return `${Math.floor(diffInMinutes / 1440)}d ago`

    return date.toLocaleDateString()
}

// Optimized notification item component
const NotificationItem = ({ notification, onMarkAsRead }: { notification: NotificationAttributes; onMarkAsRead: (id: string) => void }) => {
    const handleClick = useCallback(() => {
        if (!notification.is_read) {
            startTransition(() => {
                onMarkAsRead(notification.id);
            });
        }
    }, [notification.id, notification.is_read, onMarkAsRead]);

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className={`
                bg-card border border-border rounded-lg p-3 sm:p-4 transition-all duration-200 cursor-pointer
                ${!notification.is_read ? 'border-l-4 border-l-primary shadow-sm' : 'hover:border-border hover:shadow-sm'}
                                    `}
            onClick={handleClick}
        >
            <div className="flex items-start gap-3 sm:gap-4">
                {/* Notification Icon */}
                <div className="flex-shrink-0 relative">
                    <div className={`h-8 w-8 sm:h-10 sm:w-10 rounded-full flex items-center justify-center ${getNotificationTypeColor(notification.type)}`}>
                        {getNotificationIcon(notification.type)}
                    </div>
                    {!notification.is_read && (
                        <div className="absolute -top-1 -right-1 w-3 h-3 bg-primary border-2 border-card rounded-full"></div>
                    )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                        <div className="flex-1 min-w-0">
                            {/* Title and Type */}
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 mb-1">
                                <p className={`text-sm ${!notification.is_read ? 'font-semibold text-foreground' : 'text-foreground/90'}`}>
                                    {notification.title}
                                </p>
                                <Badge
                                    variant="secondary"
                                    className={`text-xs ${getNotificationTypeColor(notification.type)} self-start sm:self-auto`}
                                >
                                    {notification.type.replace(/_/g, ' ').toLowerCase()}
                                </Badge>
                            </div>

                            {/* Message */}
                            <p className="text-sm text-muted-foreground mb-2">
                                {notification.message}
                            </p>

                            {/* File Info */}
                            {notification.file_id && (
                                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                                    <Paperclip className="h-3 w-3" />
                                    <span className="font-medium">File ID: {notification.file_id}</span>
                                </div>
                            )}

                            {/* Additional Data */}
                            {notification.data && Object.keys(notification.data).length > 0 && (
                                <div className="text-xs text-muted-foreground mb-2">
                                    {notification.data.fileName && (
                                        <div className="flex items-center gap-2 line-clamp-1">
                                            <FileText className="h-3 w-3" />
                                            <span>{notification.data.fileName}</span>
                                            {notification.data.fileSize && (
                                                <span>• {notification.data.fileSize}</span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Timestamp */}
                        <div className="flex-shrink-0 sm:ml-auto">
                            <span className="text-xs text-muted-foreground">
                                {formatTimestamp(notification.created_at)}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </motion.div>
    );
};

// Cache Job Item Component
const CacheJobItem = ({ job, onCancel, onRetry }: { job: any; onCancel: (jobId: string) => void; onRetry: (job: any) => void }) => {
    const getStatusIcon = (status: string) => {
        switch (status) {
            case "warmed":
                return <CheckCircle className="h-4 w-4 text-green-600" />;
            case "warming":
                return <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />;
            case "pending":
                return <Hourglass className="h-4 w-4 text-yellow-600" />;
            case "failed":
                return <AlertCircle className="h-4 w-4 text-red-600" />;
            case "skipped":
                return <XCircle className="h-4 w-4 text-gray-600" />;
            default:
                return <Clock className="h-4 w-4 text-muted-foreground" />;
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case "warmed":
                return "text-green-600 bg-green-100 dark:bg-green-950/30";
            case "warming":
                return "text-blue-600 bg-blue-100 dark:bg-blue-950/30";
            case "pending":
                return "text-yellow-600 bg-yellow-100 dark:bg-yellow-950/30";
            case "failed":
                return "text-red-600 bg-red-100 dark:bg-red-950/30";
            case "skipped":
                return "text-gray-600 bg-gray-100 dark:bg-gray-950/30";
            default:
                return "text-muted-foreground bg-muted";
        }
    };

    const getCacheHitIcon = (cacheHitStatus?: string) => {
        switch (cacheHitStatus) {
            case "HIT":
                return <CheckCircle className="h-3 w-3 text-green-600" />;
            case "MISS":
                return <ArrowDownRight className="h-3 w-3 text-blue-600" />;
            case "EXPIRED":
                return <Clock className="h-3 w-3 text-orange-600" />;
            case "STALE":
                return <RefreshCw className="h-3 w-3 text-yellow-600" />;
            case "BYPASS":
                return <XCircle className="h-3 w-3 text-purple-600" />;
            case "DYNAMIC":
                return <Zap className="h-3 w-3 text-pink-600" />;
            default:
                return <HelpCircle className="h-3 w-3 text-muted-foreground" />;
        }
    };

    const getCacheHitColor = (cacheHitStatus?: string) => {
        switch (cacheHitStatus) {
            case "HIT":
                return "text-green-600 bg-green-100 dark:bg-green-950/30";
            case "MISS":
                return "text-blue-600 bg-blue-100 dark:bg-blue-950/30";
            case "EXPIRED":
                return "text-orange-600 bg-orange-100 dark:bg-orange-950/30";
            case "STALE":
                return "text-yellow-600 bg-yellow-100 dark:bg-yellow-950/30";
            case "BYPASS":
                return "text-purple-600 bg-purple-100 dark:bg-purple-950/30";
            case "DYNAMIC":
                return "text-pink-600 bg-pink-100 dark:bg-pink-950/30";
            default:
                return "text-muted-foreground bg-muted";
        }
    };

    const getTypeIcon = (jobType: string) => {
        return jobType === "refresh" ? <Zap className="h-3 w-3" /> : <RefreshCw className="h-3 w-3" />;
    };

    const formatDate = (dateString: string | Date) => {
        const date = new Date(dateString);
        return date.toLocaleString();
    };

    const canCancel = job.status === "pending" || job.status === "warming";
    const canRetry = job.status === "failed";

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="bg-card border border-border rounded-lg p-4 transition-all duration-200"
        >
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-3">
                        <div className="flex items-center gap-2">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(job.status)}`}>
                                {getStatusIcon(job.status)}
                                {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
                            </span>
                            <Badge variant="secondary" className="text-xs">
                                {getTypeIcon(job.jobType)}
                                {job.jobType === "refresh" ? "Refresh" : "Warm"}
                            </Badge>
                        </div>
                        <div className="flex-shrink-0 sm:ml-auto text-xs text-muted-foreground">
                            {job.jobId ? `ID: ${job.jobId.length > 8 ? `${job.jobId.slice(0, 8)}...` : job.jobId}` : "No ID"}
                        </div>
                    </div>

                    {/* Progress Bar */}
                    {job.progress && job.progress.total > 0 && (
                        <div className="mb-3">
                            <div className="flex justify-between text-xs text-muted-foreground mb-1">
                                <span>Progress</span>
                                <span>
                                    {job.progress.completed} / {job.progress.total} files
                                    {job.progress.skipped > 0 && (
                                        <span className="ml-2 text-gray-500">({job.progress.skipped} skipped)</span>
                                    )}
                                </span>
                            </div>
                            <div className="h-2 bg-muted rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-primary rounded-full transition-all duration-300"
                                    style={{ width: `${Math.min(100, (job.progress.completed / job.progress.total) * 100)}%` }}
                                />
                            </div>
                        </div>
                    )}

                    {/* Object Keys */}
                    {job.results && job.results.length > 0 && (
                        <details className="mb-3">
                            <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">
                                {job.results.length} file(s) - Click to expand
                            </summary>
                            <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
                                {job.results.map((result: any, index: number) => (
                                    <div key={index} className="flex items-center gap-2 text-xs p-2 bg-muted/50 rounded">
                                        <span className={`w-2 h-2 rounded-full ${result.status === "warmed" ? "bg-green-500" : result.status === "failed" ? "bg-red-500" : result.status === "skipped" ? "bg-gray-500" : "bg-yellow-500"}`} />
                                        <span className="flex-1 truncate">{result.objectKey}</span>
                                        {result.cacheHitStatus && (
                                            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${getCacheHitColor(result.cacheHitStatus)}`}>
                                                {getCacheHitIcon(result.cacheHitStatus)}
                                                {result.cacheHitStatus}
                                            </span>
                                        )}
                                        {result.error && <span className="text-red-500">{result.error.slice(0, 50)}...</span>}
                                        {result.durationMs && <span className="text-muted-foreground">{result.durationMs}ms</span>}
                                    </div>
                                ))}
                            </div>
                        </details>
                    )}

                    {/* Timestamps */}
                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                        <span>Created: {formatDate(job.createdAt)}</span>
                        {job.updatedAt && <span>Updated: {formatDate(job.updatedAt)}</span>}
                        {job.completedAt && <span>Completed: {formatDate(job.completedAt)}</span>}
                    </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end w-full sm:w-auto">
                    {canCancel && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onCancel(job.jobId)}
                            className="gap-2"
                        >
                            <X className="h-3 w-3" />
                            Cancel
                        </Button>
                    )}
                    {canRetry && (
                        <Button
                            variant="default"
                            size="sm"
                            onClick={() => onRetry(job)}
                            className="gap-2"
                        >
                            <RefreshCw className="h-3 w-3" />
                            Retry
                        </Button>
                    )}
                </div>
            </div>
        </motion.div>
    );
};

// Optimized infinite scroll hook with better threshold
const useInfiniteScroll = (loadMore: () => Promise<void>, hasMore: boolean, loadingMore: boolean) => {
    const observerRef = useRef<HTMLDivElement>(null);
    const isLoadingRef = useRef(false);

    useEffect(() => {
        const target = observerRef.current;
        if (!target) return;

        const observer = new IntersectionObserver(
            (entries) => {
                const [entry] = entries;
                if (
                    entry.isIntersecting &&
                    hasMore &&
                    !loadingMore &&
                    !isLoadingRef.current
                ) {
                    isLoadingRef.current = true;
                    Promise.resolve(loadMore()).finally(() => {
                        isLoadingRef.current = false;
                    });
                }
            },
            {
                threshold: 0.1,
                rootMargin: '200px 0px',
            }
        );

        observer.observe(target);

        return () => {
            observer.unobserve(target);
            observer.disconnect();
        };
    }, [hasMore, loadingMore, loadMore]);

    return observerRef;
};

export default function NotificationsPage() {
    const [activeFilter, setActiveFilter] = useState("all")
    const [searchQuery, setSearchQuery] = useState("")
    const [isRefreshing, setIsRefreshing] = useState(false)

    // Cache Jobs State
    const [cacheJobs, setCacheJobs] = useState<Array<any>>([])
    const [cacheJobsLoading, setCacheJobsLoading] = useState(false)
    const [cacheJobsPage, setCacheJobsPage] = useState(1)
    const [cacheJobsHasMore, setCacheJobsHasMore] = useState(true)
    const [cacheJobsStatusFilter, setCacheJobsStatusFilter] = useState<string>("all")
    const [cacheJobsTypeFilter, setCacheJobsTypeFilter] = useState<string>("all")
    const [cacheJobsSearch, setCacheJobsSearch] = useState("")
    const [cacheJobsError, setCacheJobsError] = useState<string | null>(null)

    const {
        notifications,
        unreadCount,
        loading,
        loadingMore,
        hasMore,
        loadMoreNotifications,
        markAsRead,
        markAllAsRead,
        refreshNotifications
    } = useNotifications()

    // Fetch cache jobs
    const fetchCacheJobs = useCallback(async (page: number = 1, append: boolean = false) => {
        setCacheJobsLoading(true)
        setCacheJobsError(null)
        try {
            const params: any = { page, limit: 20 }
            if (cacheJobsStatusFilter !== "all") params.status = cacheJobsStatusFilter
            if (cacheJobsTypeFilter !== "all") params.jobType = cacheJobsTypeFilter

            const result = await notificationApi.getCacheJobs(params)
            if (append) {
                setCacheJobs(prev => [...prev, ...result.jobs])
            } else {
                setCacheJobs(result.jobs)
            }
            setCacheJobsHasMore(result.metadata.page < result.metadata.totalPages)
        } catch (error: any) {
            setCacheJobsError(error.message || "Failed to load cache jobs")
            toast.error("Failed to load cache jobs")
        } finally {
            setCacheJobsLoading(false)
        }
    }, [cacheJobsStatusFilter, cacheJobsTypeFilter])

    // Load more cache jobs
    const loadMoreCacheJobs = useCallback(async () => {
        if (!cacheJobsLoading && cacheJobsHasMore) {
            const nextPage = cacheJobsPage + 1
            setCacheJobsPage(nextPage)
            await fetchCacheJobs(nextPage, true)
        }
    }, [cacheJobsLoading, cacheJobsHasMore, cacheJobsPage, fetchCacheJobs])

    // Refresh cache jobs
    const refreshCacheJobs = useCallback(() => {
        setCacheJobsPage(1)
        fetchCacheJobs(1, false)
    }, [fetchCacheJobs])

    // Cancel cache job
    const handleCancelCacheJob = useCallback(async (jobId: string) => {
        try {
            await notificationApi.cancelCacheJob(jobId)
            toast.success("Cache job cancelled")
            refreshCacheJobs()
        } catch {
            toast.error("Failed to cancel cache job")
        }
    }, [refreshCacheJobs])

    // Retry failed cache job
    const handleRetryCacheJob = useCallback(async (job: any) => {
        try {
            const objectKeys = job.results?.map((r: any) => r.objectKey).filter(Boolean) || []
            if (objectKeys.length === 0) {
                toast.error("No object keys to retry")
                return
            }
            await notificationApi.refreshCacheJob(objectKeys)
            toast.success("Cache job retry queued")
            refreshCacheJobs()
        } catch {
            toast.error("Failed to retry cache job")
        }
    }, [refreshCacheJobs])

    // Fetch cache jobs when cache-jobs tab is activated or filters change
    useEffect(() => {
        if (activeFilter === "cache-jobs") {
            setCacheJobsPage(1)
            fetchCacheJobs(1, false)
        }
    }, [activeFilter, fetchCacheJobs])

    const filteredCacheJobs = useMemo(() => {
        const query = cacheJobsSearch.trim().toLowerCase()
        if (!query) return cacheJobs
        return cacheJobs.filter((job) => {
            if (job.jobId?.toLowerCase().includes(query)) return true
            if (job.status?.toLowerCase().includes(query)) return true
            if (job.jobType?.toLowerCase().includes(query)) return true
            return job.results?.some((r: any) => r.objectKey?.toLowerCase().includes(query))
        })
    }, [cacheJobs, cacheJobsSearch])

    // Infinite scroll hooks with optimized threshold
    const observerRef = useInfiniteScroll(loadMoreNotifications, hasMore, loadingMore);
    const cacheJobsObserverRef = useInfiniteScroll(loadMoreCacheJobs, cacheJobsHasMore, cacheJobsLoading);

    // Memoized filtered notifications with optimized filtering
    const filteredNotifications = useMemo(() => {
        let filtered = notifications ?? [];

        // Filter by category with optimized array operations
        if (activeFilter !== "all") {
            const filterMap = {
                file: [
                    NotificationType.FILE_SHARED,
                    NotificationType.FILE_SHARE_REVOKED,
                    NotificationType.FILE_UPDATED,
                    NotificationType.FILE_UPLOAD_COMPLETED,
                    NotificationType.FILE_UPLOAD_FAILED,
                    NotificationType.MULTIPART_UPLOAD_COMPLETED,
                    NotificationType.MULTIPART_UPLOAD_FAILED,
                    NotificationType.FILE_DELETED,
                    NotificationType.FILE_COMMENTED
                ],
                storage: [
                    NotificationType.STORAGE_QUOTA_WARNING,
                    NotificationType.STORAGE_QUOTA_EXCEEDED
                ],
                sharing: [
                    NotificationType.FILE_SHARED,
                    NotificationType.SHARE_EXPIRED,
                    NotificationType.PUBLIC_LINK_ACCESSED,
                    NotificationType.FILE_SHARE_REVOKED
                ]
            };

            const allowedTypes = filterMap[activeFilter as keyof typeof filterMap];
            if (allowedTypes) {
                const typeSet = new Set(allowedTypes);
                filtered = filtered.filter(n => typeSet.has(n.type as NotificationType));
            }
        }

        // Filter by search query with optimized string matching
        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter(n => n.title.toLowerCase().includes(query) || n.message.toLowerCase().includes(query));
        }

        return filtered;
    }, [notifications, activeFilter, searchQuery]);

    // Memoized notification categories with optimized counting
    const notificationCategories = useMemo(() => {
        const categoryCounts = (notifications ?? []).reduce((acc, n) => {
            acc.all++;

            if ([
                NotificationType.FILE_SHARED,
                NotificationType.FILE_SHARE_REVOKED,
                NotificationType.FILE_UPDATED,
                NotificationType.FILE_UPLOAD_COMPLETED,
                NotificationType.FILE_UPLOAD_FAILED,
                NotificationType.MULTIPART_UPLOAD_COMPLETED,
                NotificationType.MULTIPART_UPLOAD_FAILED,
                NotificationType.FILE_DELETED,
                NotificationType.FILE_COMMENTED
            ].includes(n.type as FileNotificationType)) {
                acc.file++;
            }

            if ([
                NotificationType.STORAGE_QUOTA_WARNING,
                NotificationType.STORAGE_QUOTA_EXCEEDED
            ].includes(n.type as StorageNotificationType)) {
                acc.storage++;
            }

            if ([
                NotificationType.FILE_SHARED,
                NotificationType.FILE_SHARE_REVOKED,
                NotificationType.SHARE_EXPIRED,
                NotificationType.PUBLIC_LINK_ACCESSED
            ].includes(n.type as SharingNotificationType)) {
                acc.sharing++;
            }

            return acc;
        }, { all: 0, file: 0, storage: 0, sharing: 0 });

        return [
            { id: "all", label: "All", count: categoryCounts.all },
            { id: "file", label: "Files", count: categoryCounts.file },
            { id: "storage", label: "Storage", count: categoryCounts.storage },
            { id: "sharing", label: "Sharing", count: categoryCounts.sharing },
            { id: "cache-jobs", label: "Cache Jobs", count: cacheJobs.length }
        ];
    }, [notifications]);

    // Optimized event handlers
    const handleMarkAsRead = useCallback((notificationId: string) => {
        startTransition(() => {
            markAsRead(notificationId);
        });
    }, [markAsRead]);

    const handleMarkAllAsRead = useCallback(() => {
        startTransition(() => {
            markAllAsRead();
        });
    }, [markAllAsRead]);

    const handleRefresh = useCallback(async () => {
        setIsRefreshing(true);
        try {
            await refreshNotifications();
        } finally {
            setIsRefreshing(false);
        }
    }, [refreshNotifications]);

    const handleFilterChange = useCallback((filterId: string) => {
        startTransition(() => {
            setActiveFilter(filterId);
        });
    }, []);

    const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        startTransition(() => {
            setSearchQuery(e.target.value);
        });
    }, []);

    return (
        <div className="min-h-screen bg-background">
            <div className="max-w-4xl mx-auto p-4 sm:p-6">
                {/* Header */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 sm:mb-8"
                >
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 bg-primary/10 dark:bg-primary/20 rounded-xl flex items-center justify-center">
                            <Bell className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Notifications</h1>
                            <p className="text-sm sm:text-base text-muted-foreground">
                                {unreadCount} unread • {notifications?.length ?? 0} loaded
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleRefresh}
                            disabled={isRefreshing || loading}
                            className="gap-2 flex-1 sm:flex-initial"
                        >
                            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                            <span className="">Refresh</span>
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleMarkAllAsRead}
                            disabled={unreadCount === 0 || loading}
                            className="gap-2 flex-1 sm:flex-initial"
                        >
                            <CheckCircle className="h-4 w-4" />
                            <span className="">Mark All Read</span>
                        </Button>
                    </div>
                </motion.div>

                {/* Tabs */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.1 }}
                    className="mb-4 sm:mb-6"
                >
                    <div className="flex items-center gap-4 sm:gap-6 border-b border-border overflow-x-auto scrollbar-hide">
                        {notificationCategories.map((category) => (
                            <button
                                key={category.id}
                                onClick={() => handleFilterChange(category.id)}
                                className={`
                                    flex items-center gap-2 py-3 px-1 border-b-2 font-medium text-sm transition-colors relative whitespace-nowrap flex-shrink-0
                                    ${activeFilter === category.id
                                        ? "border-primary text-primary"
                                        : "border-transparent text-muted-foreground hover:text-foreground"
                                    }
                                `}
                            >
                                {category.label}
                                {category.count > 0 && (
                                    <Badge
                                        variant="secondary"
                                        className="text-xs"
                                    >
                                        {category.count}
                                    </Badge>
                                )}
                            </button>
                        ))}
                    </div>
                </motion.div>

                {/* Search Bar */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.2 }}
                    className="mb-4 sm:mb-6"
                >
                    <div className="relative w-full sm:max-w-md">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search notifications..."
                            value={searchQuery}
                            onChange={handleSearchChange}
                            className="pl-10 h-10 w-full"
                        />
                    </div>
                </motion.div>

                {/* Notifications List or Cache Jobs List */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.3 }}
                    className="space-y-2 sm:space-y-3"
                >
                    {activeFilter === "cache-jobs" ? (
                        /* Cache Jobs Tab */
                        <>
                            {/* Cache Jobs Filters */}
                            <Card className="mb-4">
                                <CardContent className="p-4">
                                    <div className="flex flex-col sm:flex-row gap-4">
                                        {/* Status Filter */}
                                        <div className="flex items-center gap-2">
                                            <label className="text-sm font-medium text-muted-foreground">Status:</label>
                                            <select
                                                value={cacheJobsStatusFilter}
                                                onChange={(e) => {
                                                    setCacheJobsStatusFilter(e.target.value)
                                                }}
                                                className="flex-1 sm:w-48 px-3 py-2 border border-border rounded-md bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                            >
                                                <option value="all">All Status</option>
                                                <option value="pending">Pending</option>
                                                <option value="warming">Processing</option>
                                                <option value="warmed">Completed</option>
                                                <option value="failed">Failed</option>
                                                <option value="skipped">Skipped</option>
                                            </select>
                                        </div>

                                        {/* Job Type Filter */}
                                        <div className="flex items-center gap-2">
                                            <label className="text-sm font-medium text-muted-foreground">Type:</label>
                                            <select
                                                value={cacheJobsTypeFilter}
                                                onChange={(e) => {
                                                    setCacheJobsTypeFilter(e.target.value)
                                                }}
                                                className="flex-1 sm:w-48 px-3 py-2 border border-border rounded-md bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                            >
                                                <option value="all">All Types</option>
                                                <option value="warm">Warm</option>
                                                <option value="refresh">Refresh (Purge + Warm)</option>
                                            </select>
                                        </div>

                                        {/* Search */}
                                        <div className="flex-1">
                                            <div className="relative">
                                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                                <Input
                                                    placeholder="Search by object key..."
                                                    value={cacheJobsSearch}
                                                    onChange={(e) => setCacheJobsSearch(e.target.value)}
                                                    className="pl-10 h-10 w-full"
                                                />
                                            </div>
                                        </div>

                                        {/* Refresh Button */}
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={refreshCacheJobs}
                                            disabled={cacheJobsLoading}
                                            className="gap-2 self-end sm:self-auto"
                                        >
                                            <RefreshCw className={`h-4 w-4 ${cacheJobsLoading ? 'animate-spin' : ''}`} />
                                            <span>Refresh</span>
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Cache Jobs List */}
                            {cacheJobsLoading && cacheJobs.length === 0 ? (
                                <div className="flex items-center justify-center py-12">
                                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
                                    <span className="ml-3 text-sm text-muted-foreground">Loading cache jobs...</span>
                                </div>
                            ) : cacheJobsError ? (
                                <Card className="border-destructive/30 bg-destructive/5">
                                    <CardContent className="p-6 text-center">
                                        <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
                                        <h3 className="text-lg font-medium text-foreground mb-2">Failed to load cache jobs</h3>
                                        <p className="text-muted-foreground mb-4">{cacheJobsError}</p>
                                        <Button variant="outline" onClick={() => fetchCacheJobs(1, false)} className="gap-2">
                                            <RefreshCw className="h-4 w-4" />
                                            Try Again
                                        </Button>
                                    </CardContent>
                                </Card>
                            ) : (
                                <>
                                    <AnimatePresence mode="popLayout">
                                        {filteredCacheJobs.map((job) => (
                                            <CacheJobItem
                                                key={job.jobId}
                                                job={job}
                                                onCancel={handleCancelCacheJob}
                                                onRetry={handleRetryCacheJob}
                                            />
                                        ))}
                                    </AnimatePresence>

                                    {/* Infinite Scroll Trigger */}
                                    {cacheJobsHasMore && !cacheJobsSearch.trim() && (
                                        <div
                                            ref={cacheJobsObserverRef}
                                            className="h-1 w-full"
                                            style={{
                                                position: 'relative',
                                                marginTop: (filteredCacheJobs?.length ?? 0) > 0 ? '2rem' : 0
                                            }}
                                            onClick={loadMoreCacheJobs}
                                        />
                                    )}

                                    {/* Loading More Indicator */}
                                    {cacheJobsLoading && (
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.9 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.9 }}
                                            className="flex items-center justify-center py-6"
                                        >
                                            <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-primary"></div>
                                            <span className="ml-2 text-sm text-muted-foreground">Loading more...</span>
                                        </motion.div>
                                    )}

                                    {/* End of Results Indicator */}
                                    {!cacheJobsHasMore && (filteredCacheJobs?.length ?? 0) > 0 && !cacheJobsLoading && (
                                        <motion.div
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            className="text-center py-6"
                                        >
                                            <p className="text-sm text-muted-foreground">You've reached the end of cache jobs</p>
                                        </motion.div>
                                    )}

                                    {/* Empty State */}
                                    {(filteredCacheJobs?.length ?? 0) === 0 && !cacheJobsLoading && (
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.95 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            className="text-center py-12"
                                        >
                                            <Clock className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
                                            <h3 className="text-lg font-medium text-foreground mb-2">No cache jobs found</h3>
                                            <p className="text-muted-foreground mb-4">
                                                {cacheJobsSearch || cacheJobsStatusFilter !== "all" || cacheJobsTypeFilter !== "all"
                                                    ? "Try adjusting your search terms or filters"
                                                    : "No cache jobs have been created yet. Create one from the file manager."
                                                }
                                            </p>
                                            {(cacheJobsSearch || cacheJobsStatusFilter !== "all" || cacheJobsTypeFilter !== "all") && (
                                                <Button
                                                    variant="outline"
                                                    onClick={() => {
                                                        setCacheJobsSearch("")
                                                        setCacheJobsStatusFilter("all")
                                                        setCacheJobsTypeFilter("all")
                                                    }}
                                                    className="gap-2"
                                                >
                                                    <X className="h-4 w-4" />
                                                    Clear filters
                                                </Button>
                                            )}
                                        </motion.div>
                                    )}
                                </>
                            )}
                        </>
                    ) : (
                        /* Notifications Tab (Original) */
                        <>
                            {loading && (notifications?.length ?? 0) === 0 ? (
                                <div className="flex items-center justify-center py-12">
                                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
                                    <span className="ml-3 text-sm text-muted-foreground">Loading notifications...</span>
                                </div>
                            ) : (
                                <>
                                    <AnimatePresence mode="popLayout">
                                        {filteredNotifications.map((notification) => (
                                            <NotificationItem
                                                key={notification.id}
                                                notification={notification}
                                                onMarkAsRead={handleMarkAsRead}
                                            />
                                        ))}
                                    </AnimatePresence>

                                    {/* Infinite Scroll Trigger - positioned at 70% from bottom */}
                                    {hasMore && (
                                        <div
                                            ref={observerRef}
                                            className="h-1 w-full"
                                            style={{
                                                position: 'relative',
                                                marginTop: filteredNotifications.length > 0 ? '2rem' : 0
                                            }}
                                        />
                                    )}

                                    {/* Loading More Indicator */}
                                    {loadingMore && (
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.9 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.9 }}
                                            className="flex items-center justify-center py-6"
                                        >
                                            <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-primary"></div>
                                            <span className="ml-2 text-sm text-muted-foreground">Loading more...</span>
                                        </motion.div>
                                    )}

                                    {/* End of Results Indicator */}
                                    {!hasMore && filteredNotifications.length > 0 && !loading && (
                                        <motion.div
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            className="text-center py-6"
                                        >
                                            <p className="text-sm text-muted-foreground">You've reached the end of your notifications</p>
                                        </motion.div>
                                    )}

                                    {/* Empty State */}
                                    {filteredNotifications.length === 0 && !loading && (
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.95 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            className="text-center py-12"
                                        >
                                            <Bell className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
                                            <h3 className="text-lg font-medium text-foreground mb-2">No notifications found</h3>
                                            <p className="text-muted-foreground mb-4">
                                                {searchQuery
                                                    ? "Try adjusting your search terms or filters"
                                                    : "You're all caught up! No new notifications."
                                                }
                                            </p>
                                            {searchQuery && (
                                                <Button
                                                    variant="outline"
                                                    onClick={() => setSearchQuery("")}
                                                    className="gap-2"
                                                >
                                                    <XCircle className="h-4 w-4" />
                                                    Clear search
                                                </Button>
                                            )}
                                        </motion.div>
                                    )}
                                </>
                            )}
                        </>
                    )}
                </motion.div>
            </div>
        </div>
    )
}