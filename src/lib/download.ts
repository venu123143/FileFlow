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
 * Starts a native browser download via CDN (`?download=1`, handled by the
 * Cloudflare Response Header Transform Rule setting `Content-Disposition: attachment`),
 * falling back to a presigned S3 attachment URL if `VITE_API_CDN_URL` is unset.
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
  const cdnBase = (import.meta.env.VITE_API_CDN_URL || '').replace(/\/$/, '');

  if (cdnBase) {
    const cleanKey = storagePath.replace(/^\/+/, '');
    const cdnDownloadUrl = `${cdnBase}/${cleanKey}?download=1`;
    triggerAnchorDownload(cdnDownloadUrl, cleanName);
    toast.success('Download started', {
      description: cleanName,
      duration: 3000,
    });
    return;
  }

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
