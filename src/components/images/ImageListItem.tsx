"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { ZoomIn, Download, Check, Heart, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { triggerFileDownload } from "@/lib/download"
import { Skeleton } from "@/components/ui/skeleton"
import { ImageViewer } from "@/components/custom/ImageViewer"
import type { ImageData } from "@/pages/images-page"
import { useLikedVideos } from "@/hooks/useLikedVideos"
import { toast } from "sonner"

interface ImageListItemProps {
  image: ImageData
  index: number
  selected?: boolean
  selectionMode?: boolean
  onToggleSelect?: (key: string) => void
}

export function ImageListItem({
  image,
  index,
  selected = false,
  selectionMode = false,
  onToggleSelect,
}: ImageListItemProps) {
  const [isHovered, setIsHovered] = useState(false)
  const [isViewerOpen, setIsViewerOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const imageName = image.fileName
  const { isFavorite, isTogglingFavorite, toggleFavorite } = useLikedVideos()
  const isLiked = isFavorite({ storagePath: image.key })
  const isToggling = isTogglingFavorite({ storagePath: image.key })

  const handleLikeClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    void toggleFavorite({
      storagePath: image.key,
      name: imageName,
      size: image.size,
      cdnUrl: image.cdnUrl,
      fileType: "image/jpeg",
    }).catch((err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message ||
        (err as { message?: string })?.message ||
        "Failed to update favorite"
      toast.error(msg)
    })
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
        onClick={() => {
          if (selectionMode && onToggleSelect) {
            onToggleSelect(image.key)
          } else {
            setIsViewerOpen(true)
          }
        }}
        className={`group flex items-center gap-4 p-3 rounded-lg bg-card border hover:bg-muted/50 cursor-pointer transition-colors ${selected ? 'ring-2 ring-primary border-primary bg-primary/5' : ''}`}
      >
        {onToggleSelect && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggleSelect(image.key)
            }}
            aria-label={selected ? `Deselect ${imageName}` : `Select ${imageName}`}
            className={`h-5 w-5 rounded flex-shrink-0 flex items-center justify-center border transition-colors ${
              selected
                ? 'bg-primary border-primary text-primary-foreground'
                : 'border-slate-300 dark:border-slate-600 bg-background hover:border-primary'
            }`}
          >
            {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
          </button>
        )}
        {/* Thumbnail */}
        <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex-shrink-0 rounded overflow-hidden bg-muted">
          {/* Skeleton shimmer until image loads */}
          {!loaded && (
            <Skeleton className="absolute inset-0 w-full h-full z-10" />
          )}

          <img
            src={image.cdnUrl}
            alt={imageName}
            className={`w-full h-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
            onLoad={() => setLoaded(true)}
            onError={() => setLoaded(true)}
          />

          {/* Zoom Overlay - only show after loaded */}
          {loaded && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: isHovered ? 1 : 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm"
            >
              <div className="bg-white/90 dark:bg-white rounded-full p-2 shadow-lg">
                <ZoomIn className="h-5 w-5 text-slate-900" />
              </div>
            </motion.div>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          {!loaded ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <div className="flex items-center gap-2">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
          ) : (
            <>
              <h3 className="font-semibold text-sm sm:text-base mb-1 line-clamp-2 group-hover:text-primary transition-colors">
                {imageName}
              </h3>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{image.formattedSize}</span>
                <span>•</span>
                <span>{image.formattedDate}</span>
              </div>
            </>
          )}
        </div>

        {/* Download & Favorite Buttons */}
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation()
              void triggerFileDownload({
                storagePath: image.key,
                fileName: imageName,
                fallbackUrl: image.cdnUrl,
              })
            }}
            title="Download"
            aria-label={`Download ${imageName}`}
            className="h-8 w-8 p-0 rounded-full text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
          >
            <Download className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={isToggling}
            onClick={handleLikeClick}
            title={isToggling ? "Updating favorite..." : isLiked ? "Remove from favorites" : "Add to favorites"}
            aria-label={isLiked ? `Unfavorite ${imageName}` : `Favorite ${imageName}`}
            className={`h-8 w-8 p-0 rounded-full transition-colors ${
              isLiked
                ? "text-red-500 hover:text-red-600"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
            }`}
          >
            {isToggling ? (
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
            ) : (
              <Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
            )}
          </Button>
        </div>
      </motion.div>

      {/* Image Viewer Modal */}
      <ImageViewer
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        imageUrl={image.cdnUrl}
        imageName={imageName}
      />
    </>
  )
}

