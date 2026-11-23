import { toast } from 'sonner';
import { getDownloadUrl } from '@/api/upload.api';

export interface DownloadOptions {
  storagePath: string;
  fileName: string;
  /** Optional CDN fallback URL if presigned URL request fails */
  fallbackUrl?: string;
}

function triggerAnchorDownload(url: string, fileName: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Starts a native browser download via a presigned S3 URL with
 * Content-Disposition: attachment, so large videos/files stream directly
 * to disk without buffering into browser memory.
 */
export async function triggerFileDownload({
  storagePath,
  fileName,
  fallbackUrl,
}: DownloadOptions): Promise<void> {
  if (!storagePath) {
    toast.error('Download failed', {
      description: 'File path not found.',
      duration: 4000,
    });
    return;
  }

  const cleanName = fileName || storagePath.split('/').pop() || 'download';
  const loadingToast = toast.loading('Preparing download...', {
    description: cleanName,
  });

  try {
    const presignedUrl = await getDownloadUrl(storagePath, cleanName);
    triggerAnchorDownload(presignedUrl, cleanName);
    toast.dismiss(loadingToast);
    toast.success('Download started', {
      description: cleanName,
      duration: 3000,
    });
  } catch (err: any) {
    toast.dismiss(loadingToast);
    if (fallbackUrl) {
      triggerAnchorDownload(fallbackUrl, cleanName);
      toast.success('Download started', {
        description: cleanName,
        duration: 3000,
      });
      return;
    }
    toast.error('Download failed', {
      description: err?.response?.data?.message || err?.message || 'Could not start download.',
      duration: 4000,
    });
  }
}
