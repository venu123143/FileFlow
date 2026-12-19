import { motion } from "framer-motion";
import { useState } from "react";
import { isDeletedFile, isPrivateFile, isSharedFile } from "@/types/file-manager";
import type { FileItem, PageConfig, FileActionHandlers } from "@/types/file-manager";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { MoreHorizontal, Download, Share2, Edit, Trash2, RotateCcw, Lock, Users, Play, FolderOpen, ShieldCheck, Globe, Check, RefreshCw, Heart, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { VideoPlayerModal } from "@/components/player/VideoPlayerModal";
import { ImageViewer } from "@/components/custom/ImageViewer";
import { isVideoFile, getVideoFileUrl } from "@/lib/video-utils";
import { isImageFile, getImageFileUrl } from "@/lib/image-utils";
import { ACCESS_LEVEL } from "@/types/file.types";
import { useLikedVideos } from "@/hooks/useLikedVideos";
import { toast } from "sonner";

interface FileGridItemProps {
  file: FileItem;
  index: number;
  isSelected: boolean;
  pageConfig: PageConfig;
  actionHandlers: FileActionHandlers;
}

export function FileGridItem({
  file,
  index,
  isSelected,
  pageConfig,
  actionHandlers
}: FileGridItemProps) {
  const [isVideoPlayerOpen, setIsVideoPlayerOpen] = useState(false);
  const [isImageViewerOpen, setIsImageViewerOpen] = useState(false);

  const {
    onFileSelect,
    onItemClick,
    onDownload,
    onShare,
    onRename,
    onDelete,
    onRestore,
    onCustomAction,
    onMove,
    onChangeAccessLevel,
    onRevokeShare,
    onReCache
  } = actionHandlers;

  const isVideo = file.type === 'file' && isVideoFile(file);
  const isImage = file.type === 'file' && isImageFile(file);
  const canFavorite = file.type === 'file' && pageConfig.variant !== 'deleted';
  const { isFavorite, isTogglingFavorite, toggleFavorite } = useLikedVideos();
  const favorited = canFavorite && isFavorite({ fileId: file.id, storagePath: file.file_info?.storage_path });
  const isToggling = canFavorite && isTogglingFavorite({ fileId: file.id, storagePath: file.file_info?.storage_path });

  const handleToggleFavorite = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    void toggleFavorite({
      fileId: file.id,
      storagePath: file.file_info?.storage_path,
      name: file.name,
      size: file.file_info?.file_size,
      fileType: file.file_info?.file_type,
      duration: file.file_info?.duration ?? undefined,
      thumbnailPath: file.file_info?.thumbnail_path ?? undefined,
    }).catch((err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message ||
        (err as { message?: string })?.message ||
        "Failed to update favorite";
      toast.error(msg);
    });
  };

  const handleCardClick = () => {
    onItemClick(file);
    if (isVideo) {
      setIsVideoPlayerOpen(true);
    } else if (isImage) {
      setIsImageViewerOpen(true);
    }
  };

  const handleVideoPlayerClose = () => {
    setIsVideoPlayerOpen(false);
  };

  const handleImageViewerClose = () => {
    setIsImageViewerOpen(false);
  };

  const renderCustomActions = () => {
    if (!pageConfig.customActions) return null;

    return pageConfig.customActions.map((action, idx) => (
      <DropdownMenuItem
        key={idx}
        onClick={() => onCustomAction?.(action.label, file)}
        className={action.variant === "destructive" ? "text-red-600" : ""}
      >
        <action.icon className="h-4 w-4 mr-2" />
        {action.label}
      </DropdownMenuItem>
    ));
  };

  const renderPageSpecificInfo = () => {
    switch (pageConfig.variant) {
      case "deleted":
        if (isDeletedFile(file)) {
          return (
            <div className="w-full h-9 flex items-center justify-center gap-1 flex-wrap">
              <Badge variant="secondary" className="text-xs bg-orange-100 text-orange-700">
                {file.daysLeft} days left
              </Badge>
            </div>
          );
        }
        // Fallback for deleted files that don't match the type guard
        return (
          <div className="w-full h-9 flex items-center justify-center gap-1 flex-wrap">
            {/* No badges for non-deleted files */}
          </div>
        );

      default:
        return (
          <div className="w-full h-9 flex items-center justify-center gap-1 flex-wrap">
            {pageConfig.showShared && file.shared && <Share2 className="h-3 w-3 text-blue-500" />}
          </div>
        );
    }
  };

  return (
    <motion.div
      key={file.id}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2, delay: index * 0.05 }}
      className="w-full"
    >
      <Card
        className="group px-0 py-1 hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col h-full"
        onClick={handleCardClick}
      >
        <CardContent className="p-2 flex flex-col flex-grow">
          {/* Header with checkbox and menu */}
          <div className="flex w-full items-start justify-between mb-2">
            <Checkbox
              checked={isSelected}
              onCheckedChange={() => onFileSelect(file.id)}
              onClick={(e) => e.stopPropagation()}
            />
            <div className="flex items-center gap-1">
              {canFavorite && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isToggling}
                  onClick={handleToggleFavorite}
                  title={isToggling ? "Updating favorite..." : favorited ? "Remove from favorites" : "Add to favorites"}
                  aria-label={favorited ? `Unfavorite ${file.name}` : `Favorite ${file.name}`}
                  className={`h-6 w-6 p-0 rounded-full transition-colors ${
                    favorited
                      ? "text-red-500 hover:text-red-600"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {isToggling ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  ) : (
                    <Heart className={`h-3.5 w-3.5 ${favorited ? "fill-current" : ""}`} />
                  )}
                </Button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <MoreHorizontal className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {isVideo && (
                    <DropdownMenuItem onClick={() => setIsVideoPlayerOpen(true)}>
                      <Play className="h-4 w-4 mr-2" />
                      Play Video
                    </DropdownMenuItem>
                  )}
                  {isImage && (
                    <DropdownMenuItem onClick={() => setIsImageViewerOpen(true)}>
                      <Play className="h-4 w-4 mr-2" />
                      View Image
                    </DropdownMenuItem>
                  )}
                  {canFavorite && (
                    <DropdownMenuItem disabled={isToggling} onClick={() => handleToggleFavorite()}>
                      {isToggling ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin text-primary" />
                      ) : (
                        <Heart className={`h-4 w-4 mr-2 ${favorited ? "text-red-500 fill-red-500" : ""}`} />
                      )}
                      {isToggling ? "Updating..." : favorited ? "Remove from Favorites" : "Add to Favorites"}
                    </DropdownMenuItem>
                  )}
                  {onDownload && (
                    <DropdownMenuItem onClick={() => onDownload(file)}>
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </DropdownMenuItem>
                  )}
                  {onReCache && file.file_info?.storage_path && (
                    <DropdownMenuItem onClick={() => onReCache(file)}>
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Re-cache
                    </DropdownMenuItem>
                  )}
                  {onShare && !isSharedFile(file) && (
                    <DropdownMenuItem onClick={() => onShare(file)}>
                      <Share2 className="h-4 w-4 mr-2" />
                      Share
                    </DropdownMenuItem>
                  )}
                  {onRevokeShare && isSharedFile(file) && file.isOwner && file.share_id && (
                    <DropdownMenuItem onClick={() => onRevokeShare(file)} className="text-orange-600">
                      <Share2 className="h-4 w-4 mr-2" />
                      Revoke Share
                    </DropdownMenuItem>
                  )}
                  {onMove && (
                    <DropdownMenuItem onClick={() => onMove(file)}>
                      <FolderOpen className="h-4 w-4 mr-2" />
                      Move
                    </DropdownMenuItem>
                  )}
                  {onRename && (
                    <DropdownMenuItem onClick={() => onRename(file)}>
                      <Edit className="h-4 w-4 mr-2" />
                      Rename
                    </DropdownMenuItem>
                  )}
                  {onChangeAccessLevel && !isSharedFile(file) && (
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger>
                        <ShieldCheck className="h-4 w-4 mr-2" />
                        Change Access Level
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent>
                        <DropdownMenuItem onClick={() => onChangeAccessLevel(file, ACCESS_LEVEL.PUBLIC)}>
                          <Globe className="h-4 w-4 mr-2" />
                          Public
                          {file.access_level === ACCESS_LEVEL.PUBLIC && <Check className="h-4 w-4 ml-auto" />}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onChangeAccessLevel(file, ACCESS_LEVEL.PROTECTED)}>
                          <Users className="h-4 w-4 mr-2" />
                          Protected
                          {file.access_level === ACCESS_LEVEL.PROTECTED && <Check className="h-4 w-4 ml-auto" />}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onChangeAccessLevel(file, ACCESS_LEVEL.PRIVATE)}>
                          <Lock className="h-4 w-4 mr-2" />
                          Private
                          {file.access_level === ACCESS_LEVEL.PRIVATE && <Check className="h-4 w-4 ml-auto" />}
                        </DropdownMenuItem>
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  )}
                  {onRestore && isDeletedFile(file) && (
                    <DropdownMenuItem onClick={() => onRestore(file)}>
                      <RotateCcw className="h-4 w-4 mr-2" />
                      Restore
                    </DropdownMenuItem>
                  )}
                  {renderCustomActions()}
                  {onDelete && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => onDelete(file)}
                        className="text-red-600"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Main content area */}
          <div className="flex flex-col items-center text-center space-y-2 flex-grow justify-between file-item-content">
            {/* Icon/Thumbnail with status overlay */}
            <div className="relative">
              {pageConfig.showThumbnails && file.thumbnail ? (
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg overflow-hidden bg-muted flex-shrink-0 relative">
                  <img
                    src={`${import.meta.env.VITE_API_CDN_URL}/${file.thumbnail}`}
                    alt={file.name}
                    className="w-full h-full object-cover"
                  />
                  {isVideo && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <Play className="h-4 w-4 text-white" />
                    </div>
                  )}
                </div>
              ) : (
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-muted flex items-center justify-center flex-shrink-0 relative">
                  <file.icon className="h-5 w-5 sm:h-6 sm:w-6 text-muted-foreground" />
                  {isVideo && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-lg">
                      <Play className="h-3 w-3 text-white" />
                    </div>
                  )}
                </div>
              )}

              {pageConfig.variant === "shared" && isSharedFile(file) && (
                <div className="absolute -top-1 -right-1 h-5 w-5 bg-green-500 rounded-full flex items-center justify-center">
                  <Users className="h-3 w-3 text-white" />
                </div>
              )}
              {pageConfig.variant === "private" && isPrivateFile(file) && (
                <>
                  {file.encrypted && (
                    <div className="absolute -top-1 -right-1 h-5 w-5 bg-green-500 rounded-full flex items-center justify-center">
                      <Lock className="h-3 w-3 text-white" />
                    </div>
                  )}
                </>
              )}
              {pageConfig.variant === "standard" && (
                <>
                  {pageConfig.showShared && file.shared && (
                    <div className="absolute -top-1 -right-1 h-5 w-5 bg-green-500 rounded-full flex items-center justify-center">
                      <Share2 className="h-3 w-3 text-white" />
                    </div>
                  )}
                </>
              )}
            </div>

            {/* File name and metadata */}
            <div className="w-full min-h-[2.5rem] flex flex-col justify-center">
              <p className="font-medium text-xs truncate" title={file.name}>
                {file.name}
              </p>
              {pageConfig.showSize && (
                <p className="text-xs text-muted-foreground">{file.size}</p>
              )}
              {pageConfig.showModified && (
                <p className="text-xs text-muted-foreground">{file.modified}</p>
              )}
            </div>
            {renderPageSpecificInfo()}
          </div>
        </CardContent>
      </Card>

      {/* Video Player Modal */}
      {isVideo && isVideoPlayerOpen && (
        <VideoPlayerModal
          isOpen={isVideoPlayerOpen}
          onClose={handleVideoPlayerClose}
          videoUrl={getVideoFileUrl(file.file_info?.storage_path || "")}
          videoName={file.name}
          storagePath={file.file_info?.storage_path}
          poster={file.file_info?.thumbnail_path ? getImageFileUrl(file.file_info.thumbnail_path) : undefined}
          duration={file.file_info?.duration ?? undefined}
          audioTracks={file.file_info?.audio_tracks}
        />
      )}

      {/* Image Viewer Modal */}
      {isImage && isImageViewerOpen && (
        <ImageViewer
          isOpen={isImageViewerOpen}
          onClose={handleImageViewerClose}
          imageUrl={getImageFileUrl(file.file_info?.storage_path || "")}
          imageName={file.name}
        />
      )}
    </motion.div>
  );
}