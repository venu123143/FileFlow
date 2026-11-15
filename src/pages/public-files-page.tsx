"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useFile } from "@/contexts/fileContext"
import { useInfiniteScroll } from "@/hooks/useIntersectionObserver"
import { PublicFileCard } from "@/components/public-files/PublicFileCard"
import { PublicFileListItem } from "@/components/public-files/PublicFileListItem"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Grid3x3, List } from "lucide-react"
import { toast } from "sonner"

type ViewMode = "grid" | "list"

const PAGE_LIMIT = 20

export function PublicFilesPage() {
  const { publicFiles, getPublicFiles } = useFile()
  const [viewMode, setViewMode] = useState<ViewMode>("grid")
  const [error, setError] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [isInitialLoading, setIsInitialLoading] = useState(false)
  const hasInitialized = useRef(false)

  const files = publicFiles?.files || []
  const metadata = publicFiles?.metadata
  const hasMore = metadata
    ? metadata.page < metadata.totalPages
    : false

  const handleLoadMore = useCallback(async () => {
    if (!hasMore || loadingMore || !metadata) return
    try {
      setLoadingMore(true)
      setError(null)
      await getPublicFiles(metadata.page + 1, PAGE_LIMIT, true)
    } catch (err: any) {
      const errorMessage = err?.message || "Failed to load more public files"
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setLoadingMore(false)
    }
  }, [hasMore, loadingMore, metadata, getPublicFiles])

  const { ref: observerRef } = useInfiniteScroll({
    loadMore: handleLoadMore,
    hasMore,
    loading: loadingMore,
  })

  useEffect(() => {
    if (hasInitialized.current) return
    hasInitialized.current = true

    const loadInitialPublicFiles = async () => {
      try {
        setError(null)
        setIsInitialLoading(true)
        await getPublicFiles(1, PAGE_LIMIT, false)
      } catch (err: any) {
        const errorMessage = err?.message || "Failed to load public files"
        setError(errorMessage)
        toast.error(errorMessage)
      } finally {
        setIsInitialLoading(false)
      }
    }

    if (!publicFiles || publicFiles.files.length === 0) {
      loadInitialPublicFiles()
    }
  }, [publicFiles, getPublicFiles])

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="p-4 sm:p-6 lg:p-8">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="mb-6"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
            <div>
              <h1 className="text-3xl lg:text-4xl font-bold text-foreground">
                Public Files
              </h1>
              <p className="text-muted-foreground mt-2 text-sm sm:text-base">
                Browse shared public files
                {metadata?.total != null ? ` · ${metadata.total} items` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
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
            </div>
          </div>
        </motion.div>

        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 mb-6"
          >
            <p className="text-destructive text-sm">{error}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                try {
                  setError(null)
                  await getPublicFiles(1, PAGE_LIMIT, false)
                } catch (err: any) {
                  const errorMessage = err?.message || "Failed to load public files"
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

        <div className="w-full">
          {isInitialLoading && files.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="bg-card rounded-lg overflow-hidden border border-border">
                  <Skeleton className="aspect-video w-full" />
                  <div className="p-3 space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-3 w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : files.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-12 text-center"
            >
              <div className="text-6xl mb-4">📄</div>
              <h3 className="text-xl font-semibold text-foreground mb-2">No public files found</h3>
              <p className="text-muted-foreground">
                Files with public access will appear here
              </p>
            </motion.div>
          ) : (
            <>
              {viewMode === "grid" ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                >
                  <AnimatePresence mode="popLayout">
                    {files.map((file, index) => (
                      <PublicFileCard key={file.id} file={file} index={index} />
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
                    {files.map((file, index) => (
                      <PublicFileListItem key={file.id} file={file} index={index} />
                    ))}
                  </AnimatePresence>
                </motion.div>
              )}

              {loadingMore && (
                viewMode === "grid" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mt-4">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={`skeleton-${i}`} className="bg-card rounded-lg overflow-hidden border border-border shadow-sm">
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
                      <div key={`skeleton-${i}`} className="flex items-center gap-4 p-3 rounded-lg bg-card border border-border">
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
    </div>
  )
}
