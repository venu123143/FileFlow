"use client"

import { useState, useRef, useEffect, lazy, Suspense } from "react"
import { motion } from "framer-motion"
import { Play, Clock, Image, Video, Music, FileText, FolderOpen, Download, Heart, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { triggerFileDownload } from "@/lib/download"
import { Skeleton } from "@/components/ui/skeleton"
import { formatFileSize, formatRelativeTime } from "@/lib/utils"
import { getVideoFileUrl } from "@/lib/video-utils"
import type { PublicFile } from "@/types/file.types"
import { useLikedVideos } from "@/hooks/useLikedVideos"
import { toast } from "sonner"

const VideoPlayerModal = lazy(() =>
  import("@/components/player/VideoPlayerModal").then((module) => ({
    default: module.VideoPlayerModal,
  }))
)

interface PublicFileListItemProps {
  file: PublicFile
  index: number
}

function canPreviewInBrowser(fileType: string): boolean {
  return (
    fileType === "video/mp4" ||
    fileType === "video/webm" ||
    fileType === "video/ogg" ||
    fileType.startsWith("audio/") ||
    fileType.startsWith("image/")
  )
}

export function PublicFileListItem({ file, index }: PublicFileListItemProps) {
  const [isHovered, setIsHovered] = useState(false)
  const [isPlayerOpen, setIsPlayerOpen] = useState(false)
  const [previewLoaded, setPreviewLoaded] = useState(false)
  const [previewFailed, setPreviewFailed] = useState(false)
  const [duration, setDuration] = useState<number | null>(null)
  const mediaRef = useRef<HTMLVideoElement | HTMLImageElement>(null)

  const fileName = file.name
  const fileType = file.file_info?.file_type || ""
  const storagePath = file.file_info?.storage_path || ""
  const cdnUrl = storagePath ? getVideoFileUrl(storagePath) : ""
  const isVideo = fileType.startsWith("video/")
  const isAudio = fileType.startsWith("audio/")
  const isImage = fileType.startsWith("image/")
  const isFolder = file.is_folder
  const isDocument = !isVideo && !isAudio && !isImage && !isFolder
  const showMediaPreview = Boolean(cdnUrl) && canPreviewInBrowser(fileType)
  const fileSize = file.file_info?.file_size
    ? formatFileSize(file.file_info.file_size)
    : "Unknown"
  const fileDate = formatRelativeTime(file.created_at)
  // Video metadata from backend
  const audioTracks = file.file_info?.audio_tracks
  const videoDuration = file.file_info?.duration
  const { isFavorite, isTogglingFavorite, toggleFavorite } = useLikedVideos()
  const isLiked = !isFolder && isFavorite({ fileId: file.id, storagePath })
  const isToggling = !isFolder && isTogglingFavorite({ fileId: file.id, storagePath })

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    void toggleFavorite({
      fileId: file.id,
      storagePath,
      name: fileName,
      size: file.file_info?.file_size,
      fileType,
      cdnUrl,
      duration: videoDuration ?? undefined,
    }).catch((err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message ||
        (err as { message?: string })?.message ||
        "Failed to update favorite"
      toast.error(msg)
    })
  }

  const formatDuration = (): string => {
    // Use preview duration, or backend metadata, or 0
    const seconds = duration ?? videoDuration ?? 0
    if (!seconds || !Number.isFinite(seconds)) return ""
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`
    }
    return `${minutes}:${secs.toString().padStart(2, "0")}`
  }

  useEffect(() => {
    if (!showMediaPreview) {
      setPreviewLoaded(true)
      setPreviewFailed(false)
      return
    }

    setPreviewLoaded(false)
    setPreviewFailed(false)

    const media = mediaRef.current
    if (!media) return

    if (isVideo) {
      const el = media as HTMLVideoElement
      if (el.readyState >= 1) {
        setPreviewLoaded(true)
        if (Number.isFinite(el.duration)) setDuration(el.duration)
      }
    } else if (isImage) {
      const img = media as HTMLImageElement
      if (img.complete && img.naturalWidth > 0) {
        setPreviewLoaded(true)
      }
    }
  }, [showMediaPreview, isVideo, isImage, cdnUrl])

  const getIconComponent = () => {
    if (isImage) return Image
    if (isVideo) return Video
    if (isAudio) return Music
    if (isFolder) return FolderOpen
    return FileText
  }

  const IconComponent = getIconComponent()
  const showFallback = !showMediaPreview || previewFailed || isAudio || isFolder || isDocument

  const handleClick = () => {
    if ((isVideo || isAudio) && cdnUrl) {
      setIsPlayerOpen(true)
    } else if (isImage && cdnUrl) {
      window.open(cdnUrl, "_blank")
    }
  }

  const handlePreviewReady = (nextDuration?: number) => {
    setPreviewLoaded(true)
    setPreviewFailed(false)
    if (typeof nextDuration === "number" && Number.isFinite(nextDuration)) {
      setDuration(nextDuration)
    }
  }

  const handlePreviewError = () => {
    setPreviewLoaded(true)
    setPreviewFailed(true)
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 20 }}
        transition={{ duration: 0.2, delay: index * 0.02 }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={handleClick}
        className="group flex items-center gap-4 p-3 rounded-lg bg-card text-card-foreground border border-border hover:bg-muted/50 cursor-pointer transition-colors"
      >
        <div className="relative w-40 h-24 sm:w-48 sm:h-28 flex-shrink-0 rounded overflow-hidden bg-muted">
          {showMediaPreview && !previewLoaded && !previewFailed && (
            <Skeleton className="absolute inset-0 w-full h-full z-10" />
          )}

          {showMediaPreview && isVideo && (
            <video
              ref={mediaRef as React.RefObject<HTMLVideoElement>}
              src={cdnUrl}
              muted
              preload="metadata"
              playsInline
              onLoadedData={() => handlePreviewReady()}
              onLoadedMetadata={(e) => handlePreviewReady(e.currentTarget.duration)}
              onError={handlePreviewError}
              className={`w-full h-full object-cover transition-opacity duration-300 ${previewLoaded && !previewFailed ? "opacity-100" : "opacity-0"}`}
            />
          )}

          {showMediaPreview && isImage && (
            <img
              ref={mediaRef as React.RefObject<HTMLImageElement>}
              src={cdnUrl}
              alt={fileName}
              onLoad={() => handlePreviewReady()}
              onError={handlePreviewError}
              className={`w-full h-full object-cover transition-opacity duration-300 ${previewLoaded && !previewFailed ? "opacity-100" : "opacity-0"}`}
            />
          )}

          {showFallback && (
            <div className="absolute inset-0 flex items-center justify-center bg-muted">
              <IconComponent className="h-10 w-10 text-muted-foreground" />
            </div>
          )}

          {(isVideo || isAudio) && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: isHovered ? 1 : 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 flex items-center justify-center bg-foreground/40 backdrop-blur-sm"
            >
              <div className="bg-background/90 rounded-full p-2 shadow-lg">
                <Play className="h-5 w-5 text-foreground fill-foreground" />
              </div>
            </motion.div>
          )}

          {isImage && !showFallback && previewLoaded && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: isHovered ? 1 : 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 flex items-center justify-center bg-foreground/40 backdrop-blur-sm"
            >
              <div className="bg-background/90 rounded-full p-2 shadow-lg">
                <Image className="h-5 w-5 text-foreground" />
              </div>
            </motion.div>
          )}

          {(isVideo || isAudio) && (duration || videoDuration) && Number.isFinite(duration || videoDuration) && (
            <div className="absolute bottom-1 right-1 bg-foreground/80 text-background text-xs px-1.5 py-0.5 rounded flex items-center gap-1">
              <Clock className="h-2.5 w-2.5" />
              <span>{formatDuration() || "--:--"}</span>
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm sm:text-base mb-1 line-clamp-2 text-foreground group-hover:text-primary transition-colors">
            {fileName}
          </h3>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{fileSize}</span>
            <span>•</span>
            <span>{fileDate}</span>
          </div>
        </div>

        {!isFolder && storagePath && (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                void triggerFileDownload({
                  storagePath,
                  fileName,
                  fallbackUrl: cdnUrl,
                })
              }}
              title="Download"
              aria-label={`Download ${fileName}`}
              className="h-8 w-8 p-0 rounded-full text-muted-foreground hover:text-foreground transition-colors"
            >
              <Download className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={isToggling}
              onClick={handleFavoriteClick}
              title={isToggling ? "Updating favorite..." : isLiked ? "Remove from favorites" : "Add to favorites"}
              aria-label={isLiked ? `Unfavorite ${fileName}` : `Favorite ${fileName}`}
              className={`h-8 w-8 p-0 rounded-full transition-colors ${
                isLiked
                  ? "text-red-500 hover:text-red-600"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {isToggling ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              ) : (
                <Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
              )}
            </Button>
          </div>
        )}
      </motion.div>

      {(isVideo || isAudio) && isPlayerOpen && cdnUrl && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/80">
              <div className="animate-spin rounded-full h-12 w-12 border-4 border-muted border-t-background" />
            </div>
          }
        >
          <VideoPlayerModal
            isOpen={isPlayerOpen}
            onClose={() => setIsPlayerOpen(false)}
            videoUrl={cdnUrl}
            videoName={fileName}
            storagePath={storagePath}
            duration={duration ?? undefined}
            audioTracks={audioTracks}
          />
        </Suspense>
      )}
    </>
  )
}
