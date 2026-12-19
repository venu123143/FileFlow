"use client"

import { useState, useRef, useEffect, lazy, Suspense } from "react"
import { motion } from "framer-motion"
import { Play, Clock, Heart, Download, Check, Loader2 } from "lucide-react"
import { triggerFileDownload } from "@/lib/download"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import type { VideoData } from "@/pages/videos-page"
import { useLikedVideos } from "@/hooks/useLikedVideos"
import { toast } from "sonner"

// Lazy load VideoPlayerModal to avoid bundling video.js until needed
const VideoPlayerModal = lazy(() => import("@/components/player/VideoPlayerModal").then(module => ({ default: module.VideoPlayerModal })))

interface VideoCardProps {
  video: VideoData
  index: number
  selected?: boolean
  selectionMode?: boolean
  onToggleSelect?: (key: string) => void
}

export function VideoCard({
  video,
  index,
  selected = false,
  selectionMode = false,
  onToggleSelect,
}: VideoCardProps) {
  const [isHovered, setIsHovered] = useState(false)
  const [isPlayerOpen, setIsPlayerOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [isInView, setIsInView] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const videoName = video.fileName
  const [duration, setDuration] = useState<number | null>(
    video.duration ?? null
  )
  const { isVideoLiked, isTogglingVideo, toggleLike } = useLikedVideos()
  const isLiked = isVideoLiked(video.key)
  const isToggling = isTogglingVideo(video.key)

  // Defer loading video metadata until card is near the viewport
  useEffect(() => {
    const el = cardRef.current
    if (!el || isInView) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setIsInView(true)
          observer.disconnect()
        }
      },
      { rootMargin: "200px" }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [isInView])

  // Check if video has already loaded metadata when component mounts
  useEffect(() => {
    if (videoRef.current) {
      // readyState >= 2 means HAVE_CURRENT_DATA (metadata is loaded)
      if (videoRef.current.readyState >= 2) {
        setLoaded(true)
      }
    }
  }, [isInView])

  const formatDuration = (): string => {
    const seconds = duration;
    if (!seconds) return ""
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`
  }

  const handleLikeClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    void toggleLike(video).catch((err: any) => {
      toast.error(err?.response?.data?.message || err?.message || "Failed to update liked video")
    })
  }

  const handleDownloadClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    void triggerFileDownload({
      storagePath: video.key,
      fileName: videoName,
      fallbackUrl: video.cdnUrl,
    })
  }

  return (
    <>
      <motion.div
        ref={cardRef}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ duration: 0.2, delay: index * 0.03 }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="group cursor-pointer"
        onClick={() => {
          if (selectionMode && onToggleSelect) {
            onToggleSelect(video.key)
          } else {
            setIsPlayerOpen(true)
          }
        }}
      >
        <div className={`bg-card rounded-lg overflow-hidden border shadow-sm hover:shadow-md transition-all duration-200 ${selected ? 'ring-2 ring-primary border-primary' : ''}`}>
          {/* Thumbnail Container */}
          <div className="relative aspect-video bg-muted overflow-hidden">
            {/* Selection Checkbox */}
            {onToggleSelect && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleSelect(video.key)
                }}
                aria-label={selected ? `Deselect ${videoName}` : `Select ${videoName}`}
                className={`absolute top-2 left-2 z-20 h-6 w-6 rounded-md flex items-center justify-center border transition-all duration-150 ${
                  selected
                    ? 'bg-primary border-primary text-primary-foreground opacity-100 scale-100'
                    : `bg-white/90 dark:bg-black/80 border-slate-300 dark:border-slate-600 backdrop-blur-sm ${
                        selectionMode ? 'opacity-100 scale-100' : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100'
                      }`
                }`}
              >
                {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
              </button>
            )}
            {/* Skeleton shimmer until video loads */}

            {/* Video Thumbnail - Prefer image thumbnail when present; otherwise lazy-load video metadata */}
            {video.thumbnail_path ? (
              <img
                src={video.thumbnail_path}
                alt={videoName}
                loading="lazy"
                onLoad={() => setLoaded(true)}
                onError={() => setLoaded(true)}
                className={`w-full h-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
              />
            ) : (
              <video
                ref={videoRef}
                src={isInView ? video.cdnUrl : undefined}
                width="300"
                muted
                preload={isInView ? "metadata" : "none"}
                playsInline
                onLoadedData={() => setLoaded(true)}
                onLoadedMetadata={(e) => {
                  const duration = e.currentTarget.duration;
                  setDuration(duration);
                  setLoaded(true)
                }}
                className={`w-full h-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
              />
            )}
            <div className="w-full h-full bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-800 dark:to-slate-700 items-center justify-center hidden">
              <Play className="h-12 w-12 text-slate-400 dark:text-slate-500" />
            </div>
            {!loaded && (
              <Skeleton className="absolute inset-0 w-full h-full z-10" />
            )}
            {/* Play Button Overlay - only show after loaded */}
            {loaded && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{
                  opacity: isHovered ? 1 : 0,
                  scale: isHovered ? 1 : 0.8
                }}
                transition={{ duration: 0.2 }}
                className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm"
              >
                <div className="bg-white/90 dark:bg-white rounded-full p-4 shadow-lg">
                  <Play className="h-8 w-8 text-slate-900 fill-slate-900" />
                </div>
              </motion.div>
            )}

            {/* Duration Badge */}
            {loaded && (
              <div className="absolute bottom-2 right-2 bg-black/80 text-white text-xs px-2 py-1 rounded flex items-center gap-1">
                <Clock className="h-3 w-3" />
                <span>{formatDuration() || '--:--'}</span>
              </div>
            )}

            {/* Action Buttons (Download & Like) */}
            <div
              className={`absolute top-2 right-2 flex items-center gap-1.5 transition-all duration-200 ${
                isToggling
                  ? 'opacity-100 scale-100'
                  : 'opacity-100 scale-100 lg:opacity-0 lg:scale-90 lg:group-hover:opacity-100 lg:group-hover:scale-100'
              }`}
            >
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDownloadClick}
                title="Download"
                aria-label={`Download ${videoName}`}
                className="h-8 w-8 p-0 rounded-full bg-white/90 dark:bg-black/80 backdrop-blur-sm hover:bg-white dark:hover:bg-black/90 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
              >
                <Download className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={isToggling}
                onClick={handleLikeClick}
                title={isToggling ? 'Updating favorite...' : isLiked ? 'Remove from favorites' : 'Add to favorites'}
                aria-label={isLiked ? `Unfavorite ${videoName}` : `Favorite ${videoName}`}
                className={`h-8 w-8 p-0 rounded-full bg-white/90 dark:bg-black/80 backdrop-blur-sm hover:bg-white dark:hover:bg-black/90 transition-colors ${
                  isLiked ? 'text-red-500 hover:text-red-600' : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                }`}
              >
                {isToggling ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                ) : (
                  <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} />
                )}
              </Button>
            </div>
          </div>

          {/* Video Info */}
          <div className="p-3">
            {!loaded ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <div className="flex items-center gap-2">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
            ) : (
              <>
                <h3 className="font-semibold text-sm line-clamp-2 mb-1 group-hover:text-primary transition-colors">
                  {videoName}
                </h3>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{video.formattedSize}</span>
                  <span>•</span>
                  <span>{video.formattedDate}</span>
                </div>
              </>
            )}
          </div>
        </div>
      </motion.div>

      {/* Video Player Modal - Lazy loaded */}
      {isPlayerOpen && (
        <Suspense fallback={
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-gray-600 border-t-white" />
          </div>
        }>
          <VideoPlayerModal
            isOpen={isPlayerOpen}
            onClose={() => setIsPlayerOpen(false)}
            videoUrl={video.cdnUrl}
            videoName={videoName}
            storagePath={video.key}
            poster={video.thumbnail_path}
            duration={video.duration}
            audioTracks={video.audio_tracks}
          />
        </Suspense>
      )}
    </>
  )
}
