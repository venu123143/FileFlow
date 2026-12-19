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

interface ImageCardProps {
  image: ImageData
  index: number
  selected?: boolean
  selectionMode?: boolean
  onToggleSelect?: (key: string) => void
}

export function ImageCard({
  image,
  index,
  selected = false,
  selectionMode = false,
  onToggleSelect,
}: ImageCardProps) {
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
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ duration: 0.2, delay: index * 0.03 }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="group cursor-pointer"
        onClick={() => {
          if (selectionMode && onToggleSelect) {
            onToggleSelect(image.key)
          } else {
            setIsViewerOpen(true)
          }
        }}
      >
        <div className={`bg-card rounded-lg overflow-hidden border shadow-sm hover:shadow-md transition-all duration-200 ${selected ? 'ring-2 ring-primary border-primary' : ''}`}>
          {/* Thumbnail Container */}
          <div className="relative aspect-square bg-muted overflow-hidden">
            {onToggleSelect && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleSelect(image.key)
                }}
                aria-label={selected ? `Deselect ${imageName}` : `Select ${imageName}`}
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
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{
                  opacity: isHovered ? 1 : 0,
                  scale: isHovered ? 1 : 0.8
                }}
                transition={{ duration: 0.2 }}
                className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm"
              >
                <div className="bg-white/90 dark:bg-white rounded-full p-4 shadow-lg">
                  <ZoomIn className="h-8 w-8 text-slate-900" />
                </div>
              </motion.div>
            )}

            {/* Download & Favorite Buttons */}
            {loaded && (
              <div
                className={`absolute top-2 right-2 flex items-center gap-1.5 transition-all duration-200 ${
                  isToggling
                    ? "opacity-100 scale-100"
                    : "opacity-100 scale-100 lg:opacity-0 lg:scale-90 lg:group-hover:opacity-100 lg:group-hover:scale-100"
                }`}
              >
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
                  className="h-8 w-8 p-0 rounded-full bg-white/90 dark:bg-black/80 backdrop-blur-sm hover:bg-white dark:hover:bg-black/90 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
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
                  className={`h-8 w-8 p-0 rounded-full bg-white/90 dark:bg-black/80 backdrop-blur-sm hover:bg-white dark:hover:bg-black/90 transition-colors ${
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
            )}
          </div>

          {/* Image Info */}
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

