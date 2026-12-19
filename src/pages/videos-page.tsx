
"use client"

import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useUpload } from "@/contexts/UploadContext"
import type { S3File } from "@/api/upload.api"
import type { AudioTrackOption } from "@/components/player/VideoPlayer"
import { useInfiniteScroll } from "@/hooks/useIntersectionObserver"
import { VideoCard } from "@/components/videos/VideoCard"
import { VideoListItem } from "@/components/videos/VideoListItem"
import { SyncStorageModal } from "@/components/admin/SyncStorageModal"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import { Grid3x3, List, RefreshCw, CheckSquare, Square, X, Loader2 } from "lucide-react"
import { formatFileSize, formatRelativeTime } from "@/lib/utils"
import { toast } from "sonner"

type ViewMode = 'grid' | 'list'

export interface VideoData extends S3File {
  fileName: string
  formattedSize: string
  formattedDate: string
  // Video metadata fields from backend
  duration?: number
  audio_tracks?: AudioTrackOption[]
  video_codec?: string
  resolution?: string
  video_bitrate?: number
  thumbnail_path?: string
}
export function VideosPage() {
  const { videos, getVideos, loadMoreVideos, getAllFiles } = useUpload()
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [error, setError] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [isInitialLoading, setIsInitialLoading] = useState(false)
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectingAllInBucket, setSelectingAllInBucket] = useState(false)
  const [syncModalOpen, setSyncModalOpen] = useState(false)
  const [syncSelectedOnly, setSyncSelectedOnly] = useState(false)
  const hasInitialized = useRef(false)

  // Transform S3File to VideoData
  const transformVideo = useCallback((file: S3File): VideoData => {
    const fileName = file.key.split('/').pop() || file.key
    const lastModifiedDate = file.lastModified instanceof Date
      ? file.lastModified
      : new Date(file.lastModified)
    return {
      ...file,
      lastModified: lastModifiedDate,
      fileName,
      formattedSize: formatFileSize(file.size),
      formattedDate: formatRelativeTime(lastModifiedDate),
    }
  }, [])

  // Transform videos from context
  const transformedVideos = useMemo(
    () => videos?.videos.map(transformVideo) || [],
    [videos?.videos, transformVideo]
  )
  const hasMore = videos?.pagination.hasMore || false
  const nextContinuationToken = videos?.pagination.nextContinuationToken || null

  const toggleSelectKey = useCallback((key: string) => {
    setSelectedKeys(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const isAllSelected =
    transformedVideos.length > 0 &&
    transformedVideos.every(v => selectedKeys.has(v.key))

  const handleToggleSelectAll = useCallback(() => {
    if (isAllSelected) {
      setSelectedKeys(new Set())
    } else {
      setSelectionMode(true)
      setSelectedKeys(new Set(transformedVideos.map(v => v.key)))
    }
  }, [isAllSelected, transformedVideos])

  const handleSelectAllInBucket = useCallback(async () => {
    try {
      setSelectingAllInBucket(true)
      setSelectionMode(true)
      const allKeys = new Set<string>(transformedVideos.map(v => v.key))
      let token: string | undefined = undefined
      let more = true
      while (more) {
        const res = await getAllFiles({
          folder: 'videos',
          maxKeys: 1000,
          continuationToken: token,
        })
        for (const f of res.files) {
          if (f.key && !f.key.endsWith('/')) allKeys.add(f.key)
        }
        more = Boolean(res.pagination.hasMore && res.pagination.nextContinuationToken)
        token = res.pagination.nextContinuationToken || undefined
      }
      setSelectedKeys(allKeys)
      toast.success(`Selected all ${allKeys.size} videos in bucket`)
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || 'Failed to fetch all videos'
      toast.error(msg)
    } finally {
      setSelectingAllInBucket(false)
    }
  }, [getAllFiles, transformedVideos])

  const clearSelection = useCallback(() => {
    setSelectedKeys(new Set())
    setSelectionMode(false)
  }, [])

  const openSyncSelected = () => {
    setSyncSelectedOnly(true)
    setSyncModalOpen(true)
  }

  const openSyncAll = () => {
    setSyncSelectedOnly(false)
    setSyncModalOpen(true)
  }

  // Load more videos handler
  const handleLoadMore = useCallback(async () => {
    if (!hasMore || loadingMore || !nextContinuationToken) return
    try {
      setLoadingMore(true)
      await loadMoreVideos()
    } catch (err: any) {
      const errorMessage = err?.message || 'Failed to load more videos'
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setLoadingMore(false)
    }
  }, [hasMore, loadingMore, nextContinuationToken, loadMoreVideos])

  // Infinite scroll
  const { ref: observerRef } = useInfiniteScroll({
    loadMore: handleLoadMore,
    hasMore,
    loading: loadingMore,
  })

  // Initial load - only fetch if no data exists
  useEffect(() => {
    // Only run once on mount
    if (hasInitialized.current) return
    hasInitialized.current = true

    const loadInitialVideos = async () => {
      try {
        setError(null)
        setIsInitialLoading(true)
        await getVideos(true) // Pass true to indicate initial load
      } catch (err: any) {
        const errorMessage = err?.message || 'Failed to load videos'
        setError(errorMessage)
        toast.error(errorMessage)
      } finally {
        setIsInitialLoading(false)
      }
    }

    // Only fetch if we don't have videos data
    if (!videos || videos.videos.length === 0) {
      loadInitialVideos()
    }
  }, [videos, getVideos])

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="mb-6"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
            <div>
              <h1 className="text-3xl lg:text-4xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-400 bg-clip-text text-transparent">
                Videos
              </h1>
              <p className="text-slate-600 dark:text-slate-400 mt-2 text-sm sm:text-base">
                Browse and watch your video collection
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {transformedVideos.length > 0 && (
                <Button
                  variant={isAllSelected ? 'secondary' : 'outline'}
                  size="sm"
                  onClick={handleToggleSelectAll}
                  className="shrink-0"
                >
                  {isAllSelected ? (
                    <Square className="h-4 w-4 mr-2" />
                  ) : (
                    <CheckSquare className="h-4 w-4 mr-2" />
                  )}
                  {isAllSelected ? 'Deselect All' : 'Select All'}
                </Button>
              )}
              <Button
                variant={selectionMode || selectedKeys.size > 0 ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => {
                  if (selectionMode || selectedKeys.size > 0) clearSelection()
                  else setSelectionMode(true)
                }}
                className="shrink-0"
              >
                <CheckSquare className="h-4 w-4 mr-2" />
                {selectionMode || selectedKeys.size > 0 ? 'Cancel Select' : 'Select'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={openSyncAll}
                className="shrink-0"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Sync All to User
              </Button>
              <Button
                variant={viewMode === 'grid' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setViewMode('grid')}
                className="shrink-0"
              >
                <Grid3x3 className="h-4 w-4 mr-2" />
                Grid
              </Button>
              <Button
                variant={viewMode === 'list' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setViewMode('list')}
                className="shrink-0"
              >
                <List className="h-4 w-4 mr-2" />
                List
              </Button>
            </div>
          </div>

          {/* Bulk selection action bar */}
          {(selectionMode || selectedKeys.size > 0) && transformedVideos.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 rounded-lg bg-muted/80 border border-border"
            >
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <Checkbox
                    checked={isAllSelected}
                    onCheckedChange={handleToggleSelectAll}
                    aria-label="Select all loaded videos"
                  />
                  <span className="text-sm font-medium">
                    {isAllSelected ? 'Deselect All' : 'Select All'} ({selectedKeys.size} selected)
                  </span>
                </label>
                {hasMore && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={selectingAllInBucket}
                    onClick={handleSelectAllInBucket}
                    className="h-7 text-xs"
                  >
                    {selectingAllInBucket ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                        Selecting all in bucket...
                      </>
                    ) : (
                      'Select All in Bucket'
                    )}
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <Button
                  size="sm"
                  disabled={selectedKeys.size === 0}
                  onClick={openSyncSelected}
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Sync Selected ({selectedKeys.size}) to User
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearSelection}
                >
                  <X className="h-4 w-4 mr-1" />
                  Clear
                </Button>
              </div>
            </motion.div>
          )}
        </motion.div>

        {/* Error State */}
        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-lg p-4 mb-6"
          >
            <p className="text-red-800 dark:text-red-300 text-sm">{error}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                try {
                  setError(null)
                  await getVideos(true)
                } catch (err: any) {
                  const errorMessage = err?.message || 'Failed to load videos'
                  setError(errorMessage)
                  toast.error(errorMessage)
                }
              }}
              className="mt-2"
            >
              Retry
            </Button>
          </motion.div>
        )}

        {/* Main Content */}
        <div className="w-full">
          {isInitialLoading && transformedVideos.length === 0 ? (
            <>
              {/* Loading Skeletons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="bg-card rounded-lg overflow-hidden border">
                    <Skeleton className="aspect-video w-full" />
                    <div className="p-3 space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-3 w-2/3" />
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : transformedVideos.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-12 text-center"
            >
              <div className="text-6xl mb-4">🎬</div>
              <h3 className="text-xl font-semibold mb-2">No videos found</h3>
              <p className="text-muted-foreground">
                Upload some videos to get started
              </p>
            </motion.div>
          ) : (
            <>
              {viewMode === 'grid' ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                >
                  <AnimatePresence mode="popLayout">
                    {transformedVideos.map((video, index) => (
                      <VideoCard
                        key={video.key}
                        video={video}
                        index={index}
                        selected={selectedKeys.has(video.key)}
                        selectionMode={selectionMode || selectedKeys.size > 0}
                        onToggleSelect={toggleSelectKey}
                      />
                    ))}
                  </AnimatePresence>
                </motion.div>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="space-y-2"
                >
                  <AnimatePresence mode="popLayout">
                    {transformedVideos.map((video, index) => (
                      <VideoListItem
                        key={video.key}
                        video={video}
                        index={index}
                        selected={selectedKeys.has(video.key)}
                        selectionMode={selectionMode || selectedKeys.size > 0}
                        onToggleSelect={toggleSelectKey}
                      />
                    ))}
                  </AnimatePresence>
                </motion.div>
              )}

              {/* Skeleton placeholders while loading more */}
              {loadingMore && (
                viewMode === 'grid' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mt-4">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={`skeleton-${i}`} className="bg-card rounded-lg overflow-hidden border shadow-sm">
                        <Skeleton className="aspect-video w-full" />
                        <div className="p-3 space-y-2">
                          <Skeleton className="h-4 w-full" />
                          <div className="flex items-center gap-2">
                            <Skeleton className="h-3 w-16" />
                            <Skeleton className="h-3 w-20" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2 mt-2">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div key={`skeleton-${i}`} className="flex items-center gap-4 p-3 rounded-lg bg-card border">
                        <Skeleton className="w-40 h-24 sm:w-48 sm:h-28 flex-shrink-0 rounded" />
                        <div className="flex-1 min-w-0 space-y-2">
                          <Skeleton className="h-4 w-3/4" />
                          <div className="flex items-center gap-2">
                            <Skeleton className="h-3 w-16" />
                            <Skeleton className="h-3 w-20" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}

              {/* Infinite Scroll Trigger */}
              {hasMore && (
                <div
                  ref={observerRef}
                  className="h-1 w-full mt-8"
                />
              )}
            </>
          )}
        </div>
      </div>

      <SyncStorageModal
        isOpen={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        selectedKeys={syncSelectedOnly ? Array.from(selectedKeys) : undefined}
        defaultPrefix="videos/"
        onSynced={() => {
          if (syncSelectedOnly) clearSelection()
        }}
      />
    </div>
  )
}
