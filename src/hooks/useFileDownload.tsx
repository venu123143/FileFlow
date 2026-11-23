import { useCallback } from 'react';
import { toast } from 'sonner';
import type { FileItem } from '@/types/file-manager';
import { triggerFileDownload } from '@/lib/download';

/**
 * Custom hook for downloading files using presigned S3 attachment URLs.
 */
export const useFileDownload = () => {
  const downloadFile = useCallback(async (file: FileItem): Promise<void> => {
    if (file.type === 'folder') {
      toast.info('Cannot download folders', {
        description: 'Please download files individually from within the folder.',
        duration: 4000,
      });
      return;
    }

    const storagePath = file.file_info?.storage_path;
    if (!storagePath) {
      toast.error('Download failed', {
        description: 'File path not found. Please try again.',
        duration: 4000,
      });
      return;
    }

    const fallbackUrl = import.meta.env.VITE_API_CDN_URL
      ? `${import.meta.env.VITE_API_CDN_URL}/${storagePath}`
      : undefined;

    await triggerFileDownload({
      storagePath,
      fileName: file.name,
      fallbackUrl,
    });
  }, []);

  const downloadMultipleFiles = useCallback(async (files: FileItem[]): Promise<void> => {
    const downloadableFiles = files.filter(file => file.type === 'file');
    const folderCount = files.length - downloadableFiles.length;

    if (folderCount > 0) {
      toast.info(`Skipping ${folderCount} folder${folderCount > 1 ? 's' : ''}`, {
        description: 'Only files can be downloaded. Folders will be skipped.',
        duration: 4000,
      });
    }

    if (downloadableFiles.length === 0) {
      toast.error('No files to download', {
        description: 'Please select at least one file.',
        duration: 3000,
      });
      return;
    }

    toast.info(`Downloading ${downloadableFiles.length} file${downloadableFiles.length > 1 ? 's' : ''}`, {
      description: 'Your downloads will start shortly.',
      duration: 3000,
    });

    for (let i = 0; i < downloadableFiles.length; i++) {
      await downloadFile(downloadableFiles[i]);
      if (i < downloadableFiles.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
  }, [downloadFile]);

  return {
    downloadFile,
    downloadMultipleFiles,
  };
};
