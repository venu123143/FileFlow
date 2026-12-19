"use client"

import { useMemo, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { VideoCard } from "@/components/videos/VideoCard"
import { VideoListItem } from "@/components/videos/VideoListItem"
import { ImageCard } from "@/components/images/ImageCard"
import { ImageListItem } from "@/components/images/ImageListItem"
import { DocumentCard } from "@/components/documents/DocumentCard"
import { DocumentListItem } from "@/components/documents/DocumentListItem"
import { Button } from "@/components/ui/button"
import { Grid3x3, List, Heart, Trash2, Loader2 } from "lucide-react"
import { formatRelativeTime } from "@/lib/utils"
import { toast } from "sonner"
import {
  useLikedVideos,
  type LikedVideo,
  type FavoriteMediaCategory,
} from "@/hooks/useLikedVideos"

type ViewMode = "grid" | "list"
type FilterTab = "all" | FavoriteMediaCategory

export function LikedVideosPage() {
  const [viewMode, setViewMode] = useState<ViewMode>("grid")
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all")
  const {
    favorites,
    isLoading,
    error,
    loadLikedVideos,
    isTogglingFavorite,
    removeFavoriteById,
    clearLikedVideos,
  } = useLikedVideos()

  const handleRemove = async (favoriteId: string) => {
    try {
      await removeFavoriteById(favoriteId)
      toast.success("Removed from favorites")
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        "Failed to remove favorite"
      toast.error(msg)
    }
  }

  const handleClearAll = async () => {
    if (window.confirm("Are you sure you want to remove all favorites?")) {
      try {
        await clearLikedVideos()
        toast.success("All favorites cleared")
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { message?: string } }; message?: string })
            ?.response?.data?.message ||
          (err as { message?: string })?.message ||
          "Failed to clear favorites"
        toast.error(msg)
      }
    }
  }

  const transformedFavorites = useMemo(
    () =>
      favorites.map((item: LikedVideo) => ({
        ...item,
        formattedDate: formatRelativeTime(new Date(item.likedAt)),
      })),
    [favorites]
  )

  const counts = useMemo(() => {
    const c = { all: transformedFavorites.length, video: 0, image: 0, document: 0 }
    for (const item of transformedFavorites) {
      c[item.mediaCategory] += 1
    }
    return c
  }, [transformedFavorites])

  const filteredItems = useMemo(
    () =>
      activeFilter === "all"
        ? transformedFavorites
        : transformedFavorites.filter(item => item.mediaCategory === activeFilter),
    [transformedFavorites, activeFilter]
  )

  const renderGridItem = (item: LikedVideo, index: number) => {
    switch (item.mediaCategory) {
      case "image":
        return <ImageCard image={item} index={index} />
      case "document":
        return <DocumentCard document={item} index={index} />
      case "video":
      default:
        return <VideoCard video={item} index={index} />
    }
  }

  const renderListItem = (item: LikedVideo, index: number) => {
    switch (item.mediaCategory) {
      case "image":
        return <ImageListItem image={item} index={index} />
      case "document":
        return <DocumentListItem document={item} index={index} />
      case "video":
      default:
        return <VideoListItem video={item} index={index} />
    }
  }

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
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg">
                <Heart className="h-6 w-6 text-red-600 dark:text-red-400 fill-current" />
              </div>
              <div>
                <h1 className="text-3xl lg:text-4xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-400 bg-clip-text text-transparent">
                  Favorites
                </h1>
                <p className="text-slate-600 dark:text-slate-400 mt-1 text-sm sm:text-base">
                  {favorites.length > 0
                    ? `${favorites.length} item${favorites.length !== 1 ? "s" : ""} in your favorites`
                    : "No favorites yet"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={viewMode === "grid" ? "default" : "outline"}
                size="sm"
                onClick={() => setViewMode("grid")}
                className="shrink-0"
              >
                <Grid3x3 className="h-4 w-4 mr-2" />
                Grid
              </Button>
              <Button
                variant={viewMode === "list" ? "default" : "outline"}
                size="sm"
                onClick={() => setViewMode("list")}
                className="shrink-0"
              >
                <List className="h-4 w-4 mr-2" />
                List
              </Button>
              {favorites.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearAll}
                  className="shrink-0 text-red-600 hover:text-red-700 border-red-200 hover:border-red-300 dark:text-red-400 dark:hover:text-red-300 dark:border-red-800 dark:hover:border-red-700"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Clear All
                </Button>
              )}
            </div>
          </div>

          {/* Filter pills when user has mixed favorite types */}
          {favorites.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "all", label: `All (${counts.all})` },
                  { id: "video", label: `Videos (${counts.video})` },
                  { id: "image", label: `Images (${counts.image})` },
                  { id: "document", label: `Documents (${counts.document})` },
                ] as Array<{ id: FilterTab; label: string }>
              ).map(tab => (
                <Button
                  key={tab.id}
                  variant={activeFilter === tab.id ? "default" : "outline"}
                  size="sm"
                  onClick={() => setActiveFilter(tab.id)}
                  className="h-8 text-xs"
                >
                  {tab.label}
                </Button>
              ))}
            </div>
          )}
        </motion.div>

        {/* Main Content */}
        <div className="w-full">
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
                onClick={() => void loadLikedVideos(true)}
                className="mt-2"
              >
                Retry
              </Button>
            </motion.div>
          )}

          {isLoading && favorites.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-12 text-center"
            >
              <div className="animate-spin rounded-full h-10 w-10 border-4 border-slate-300 border-t-slate-900 dark:border-slate-700 dark:border-t-white" />
            </motion.div>
          ) : filteredItems.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-12 text-center"
            >
              <div className="p-4 rounded-full bg-red-100/70 dark:bg-red-950/40 mb-4">
                <Heart className="h-10 w-10 text-red-500" />
              </div>
              <h3 className="text-xl font-semibold mb-2">
                {favorites.length === 0 ? "No favorites yet" : `No ${activeFilter}s in favorites`}
              </h3>
              <p className="text-muted-foreground mb-4">
                Tap the heart icon on any file or video to save it to your favorites
              </p>
              {favorites.length === 0 ? (
                <Button onClick={() => window.history.back()} variant="outline">
                  Browse Files
                </Button>
              ) : (
                <Button onClick={() => setActiveFilter("all")} variant="outline">
                  Show All Favorites
                </Button>
              )}
            </motion.div>
          ) : viewMode === "grid" ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
            >
              <AnimatePresence mode="popLayout">
                {filteredItems.map((item, index) => {
                  const removing = isTogglingFavorite({
                    favoriteId: item.favoriteId,
                    fileId: item.fileId,
                    storagePath: item.key,
                  })
                  return (
                    <div key={item.favoriteId} className="relative group">
                      {renderGridItem(item, index)}
                      <div
                        className={`absolute top-2 left-2 z-20 transition-opacity ${
                          removing
                            ? "opacity-100"
                            : "opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
                        }`}
                      >
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={removing}
                          title={removing ? "Removing..." : "Remove from favorites"}
                          aria-label={`Remove ${item.fileName} from favorites`}
                          onClick={e => {
                            e.stopPropagation()
                            void handleRemove(item.favoriteId)
                          }}
                          className="h-8 w-8 p-0 rounded-full bg-white/90 dark:bg-black/80 backdrop-blur-sm hover:bg-red-100 dark:hover:bg-red-900/80 text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors"
                        >
                          {removing ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </AnimatePresence>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-2"
            >
              <AnimatePresence mode="popLayout">
                {filteredItems.map((item, index) => {
                  const removing = isTogglingFavorite({
                    favoriteId: item.favoriteId,
                    fileId: item.fileId,
                    storagePath: item.key,
                  })
                  return (
                    <div key={item.favoriteId} className="relative group">
                      {renderListItem(item, index)}
                      <div
                        className={`absolute right-2 top-1/2 -translate-y-1/2 z-20 transition-opacity ${
                          removing
                            ? "opacity-100"
                            : "opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
                        }`}
                      >
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={removing}
                          title={removing ? "Removing..." : "Remove from favorites"}
                          aria-label={`Remove ${item.fileName} from favorites`}
                          onClick={e => {
                            e.stopPropagation()
                            void handleRemove(item.favoriteId)
                          }}
                          className="h-8 w-8 p-0 rounded-full bg-white/90 dark:bg-black/80 backdrop-blur-sm hover:bg-red-100 dark:hover:bg-red-900/80 text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors"
                        >
                          {removing ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  )
}
