import { motion } from "framer-motion";
import { useState } from "react";
import { isDeletedFile, isPrivateFile, isSharedFile } from "@/types/file-manager";
import type { FileItem, PageConfig, ViewConfig, FileActionHandlers } from "@/types/file-manager";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { VideoPlayerModal } from "@/components/player/VideoPlayerModal";
import { ImageViewer } from "@/components/custom/ImageViewer";
import { isVideoFile, getVideoFileUrl } from "@/lib/video-utils";
import { isImageFile, getImageFileUrl } from "@/lib/image-utils";
import { ACCESS_LEVEL } from "@/types/file.types";
import { MoreHorizontal, Download, Share2, Edit, Trash2, RotateCcw, Lock, Users, Shield, Play, FolderOpen, ShieldCheck, Globe, Check, RefreshCw, Heart, Loader2 } from "lucide-react";
import { useLikedVideos } from "@/hooks/useLikedVideos";
import { toast } from "sonner";

interface FileListItemProps {
  file: FileItem;
  index: number;
  isSelected: boolean;
  pageConfig: PageConfig;
  viewConfig: ViewConfig;
  actionHandlers: FileActionHandlers;
}

export function FileListItem({
  file,
  index,
  isSelected,
  pageConfig,
  viewConfig,
  actionHandlers
}: FileListItemProps) {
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

  const handleRowClick = () => {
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

  const { itemHeight } = viewConfig.list;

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
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>Deleted {file.deletedDate}</span>
              <span>•</span>
              <span>by {file.deletedBy}</span>
            </div>
          );
        }
        break;

      case "private":
        if (isPrivateFile(file)) {
          return (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {pageConfig.showSize && <span>{file.size}</span>}
              {pageConfig.showSize && pageConfig.showModified && <span>•</span>}
              {pageConfig.showModified && <span>{file.modified}</span>}
              {file.encrypted && <Lock className="h-3 w-3 text-blue-500" />}
              {file.sensitive && <Shield className="h-3 w-3 text-red-500" />}
            </div>
          );
        }
        break;

      case "shared":
        if (isSharedFile(file)) {
          return (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>Shared by {file.sharedBy.name}</span>
              <span>•</span>
              <span>{file.sharedDate}</span>
            </div>
          );
        }
        break;

      default:
        return (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {pageConfig.showSize && <span>{file.size}</span>}
            {pageConfig.showSize && pageConfig.showModified && <span>•</span>}
            {pageConfig.showModified && <span>{file.modified}</span>}
            {pageConfig.showShared && file.shared && <Share2 className="h-3 w-3 text-blue-500" />}
          </div>
        );
    }
  };

  const renderPageSpecificBadges = () => {
    switch (pageConfig.variant) {
      case "deleted":
        if (isDeletedFile(file)) {
          return (
            <div className="flex items-center gap-2 shrink-0">
              <Badge variant="secondary" className="text-xs bg-orange-100 text-orange-700">
                {file.daysLeft} days left
              </Badge>
            </div>
          );
        }
        break;

      case "private":
        if (isPrivateFile(file)) {
          return (
            <div className="flex items-center gap-2 shrink-0">
              {file.encrypted && <Lock className="h-4 w-4 text-blue-500" />}
              {file.sensitive && <Shield className="h-4 w-4 text-red-500" />}
            </div>
          );
        }
        break;

      case "shared":
        if (isSharedFile(file)) {
          return (
            <div className="flex items-center gap-2 shrink-0">
              <Users className="h-4 w-4 text-blue-500" />
              <Badge variant="secondary" className="text-xs bg-blue-100 text-blue-700">
                {file.permission}
              </Badge>
            </div>
          );
        }
        break;

      default:
        return (
          <div className="flex items-center gap-2 shrink-0">
            {/* No badges for standard files */}
          </div>
        );
    }
  };

  return (
    <>
      <motion.div
        key={file.id}
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2, delay: index * 0.03 }}
        className={`flex items-center gap-3 p-2 sm:p-3 hover:bg-muted/50 transition-colors group cursor-pointer ${itemHeight}`}
        onClick={handleRowClick}
      >
      <Checkbox
        checked={isSelected}
        onCheckedChange={() => onFileSelect(file.id)}
        onClick={(e) => e.stopPropagation()}
      />

      {pageConfig.showThumbnails && file.thumbnail ? (
        <div className="w-8 h-8 rounded-lg overflow-hidden bg-muted flex-shrink-0 relative">
          <img
            src={`${import.meta.env.VITE_API_CDN_URL}/${file.thumbnail}`}
            alt={file.name}
            className="w-full h-full object-cover"
          />
          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30">
              <Play className="h-3 w-3 text-white" />
            </div>
          )}
        </div>
      ) : (
        <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0 relative">
          <file.icon className="h-4 w-4 text-muted-foreground" />
          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-lg">
              <Play className="h-2 w-2 text-white" />
            </div>
          )}
        </div>
      )}

      <div className="flex-1 min-w-0 file-item-content">
        <p className="font-medium truncate text-sm whitespace-nowrap">{file.name}</p>
        {renderPageSpecificInfo()}
      </div>

      {renderPageSpecificBadges()}

      {canFavorite && (
        <Button
          variant="ghost"
          size="sm"
          disabled={isToggling}
          onClick={handleToggleFavorite}
          title={isToggling ? "Updating favorite..." : favorited ? "Remove from favorites" : "Add to favorites"}
          aria-label={favorited ? `Unfavorite ${file.name}` : `Favorite ${file.name}`}
          className={`h-7 w-7 p-0 shrink-0 rounded-full transition-colors ${
            favorited
              ? "text-red-500 hover:text-red-600"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {isToggling ? (
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
          ) : (
            <Heart className={`h-4 w-4 ${favorited ? "fill-current" : ""}`} />
          )}
        </Button>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0 shrink-0"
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
          {onMove && ( // Add move option for standard variant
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
      </motion.div>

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
    </>
  );
}