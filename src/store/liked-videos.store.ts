import { create } from 'zustand'
import type { VideoData } from '@/pages/videos-page'
import favoriteApi, { type FavoriteRecord } from '@/api/favorite.api'
import type { FileSystemNode } from '@/types/file.types'
import { getVideoFileUrl } from '@/lib/video-utils'
import { formatFileSize } from '@/lib/utils'

export type FavoriteMediaCategory = 'video' | 'image' | 'document'

export interface LikedVideo extends VideoData {
  favoriteId: string
  fileId: string
  likedAt: string
  fileType: string
  mediaCategory: FavoriteMediaCategory
}

export interface ToggleFavoriteTarget {
  fileId?: string
  storagePath?: string
  name?: string
  size?: number
  fileType?: string
  cdnUrl?: string
  duration?: number
  thumbnailPath?: string
}

interface LikedVideosStore {
  favorites: LikedVideo[]
  /** Filtered view of video favorites (backwards-compatible with admin video components) */
  likedVideos: LikedVideo[]
  /** Set of keys (fileId and/or storagePath and/or favoriteId) currently in-flight */
  pendingKeys: Record<string, boolean>
  loadedUserId: string | null
  isLoading: boolean
  hasLoaded: boolean
  error: string | null
  isVideoLiked: (videoKey: string) => boolean
  isFavorite: (target: { fileId?: string; storagePath?: string }) => boolean
  isTogglingVideo: (videoKey: string) => boolean
  isTogglingFavorite: (target: { fileId?: string; storagePath?: string; favoriteId?: string }) => boolean
  loadLikedVideos: (force?: boolean, userId?: string | null) => Promise<void>
  toggleLike: (video: VideoData) => Promise<boolean>
  toggleFavorite: (target: ToggleFavoriteTarget) => Promise<boolean>
  removeLikedVideo: (videoKeyOrFavoriteId: string) => Promise<void>
  removeFavoriteById: (favoriteId: string) => Promise<void>
  clearLikedVideos: () => Promise<void>
  resetStore: () => void
}

function sortFavorites(items: LikedVideo[]) {
  return [...items].sort(
    (a, b) => new Date(b.likedAt).getTime() - new Date(a.likedAt).getTime()
  )
}

function detectCategory(file?: FileSystemNode, fallbackType?: string, fallbackKey?: string): FavoriteMediaCategory {
  const fileType = (file?.file_info?.file_type || fallbackType || '').toLowerCase()
  const storagePath = (file?.file_info?.storage_path || fallbackKey || '').toLowerCase()
  const name = (file?.name || storagePath).toLowerCase()

  if (
    fileType.startsWith('video/') ||
    storagePath.startsWith('videos/') ||
    /\.(mp4|mkv|mov|webm|avi|m4v)$/i.test(name)
  ) {
    return 'video'
  }

  if (
    fileType.startsWith('image/') ||
    storagePath.startsWith('images/') ||
    /\.(jpg|jpeg|png|gif|webp|svg|bmp|avif|heic)$/i.test(name)
  ) {
    return 'image'
  }

  return 'document'
}

function favoriteToItem(favorite: FavoriteRecord): LikedVideo | null {
  const file = favorite.file
  if (!file) return null

  const storagePath = file.file_info?.storage_path || ''
  const size = file.file_info?.file_size ?? 0
  const mediaCategory = detectCategory(file)

  return {
    key: storagePath || favorite.file_id,
    size,
    lastModified: new Date(file.updated_at || file.created_at),
    etag: favorite.id,
    cdnUrl: storagePath ? getVideoFileUrl(storagePath) : '',
    fileName: file.name || storagePath.split('/').pop() || favorite.file_id,
    formattedSize: formatFileSize(size),
    formattedDate: '',
    duration: file.file_info?.duration ?? undefined,
    thumbnail_path: file.file_info?.thumbnail_path ?? undefined,
    audio_tracks: file.file_info?.audio_tracks as VideoData['audio_tracks'],
    favoriteId: favorite.id,
    fileId: favorite.file_id,
    likedAt: favorite.created_at,
    fileType: file.file_info?.file_type || '',
    mediaCategory,
  }
}

export const useLikedVideosStore = create<LikedVideosStore>()((set, get) => ({
  favorites: [],
  likedVideos: [],
  pendingKeys: {},
  loadedUserId: null,
  isLoading: false,
  hasLoaded: false,
  error: null,

  isVideoLiked: (videoKey: string) =>
    get().favorites.some(item => item.key === videoKey),

  isFavorite: ({ fileId, storagePath }) =>
    get().favorites.some(
      item =>
        (fileId && item.fileId === fileId) ||
        (storagePath && item.key === storagePath)
    ),

  isTogglingVideo: (videoKey: string) => Boolean(get().pendingKeys[videoKey]),

  isTogglingFavorite: ({ fileId, storagePath, favoriteId }) => {
    const p = get().pendingKeys
    return Boolean(
      (fileId && p[fileId]) ||
      (storagePath && p[storagePath]) ||
      (favoriteId && p[favoriteId])
    )
  },

  loadLikedVideos: async (force = false, userId = null) => {
    const state = get()
    const userChanged = Boolean(userId && state.loadedUserId && state.loadedUserId !== userId)
    if (state.isLoading || (state.hasLoaded && !force && !userChanged)) {
      return
    }

    set({ isLoading: true, error: null, ...(userChanged ? { favorites: [], likedVideos: [] } : {}) })
    try {
      const records = await favoriteApi.getAllFavorites({
        limit: 100,
        sortBy: 'created_at',
        sortOrder: 'DESC',
      })
      const favorites = sortFavorites(
        records
          .map(favoriteToItem)
          .filter((item): item is LikedVideo => Boolean(item))
      )

      set({
        favorites,
        likedVideos: favorites,
        loadedUserId: userId ?? state.loadedUserId,
        isLoading: false,
        hasLoaded: true,
      })
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } }; message?: string }
      set({
        isLoading: false,
        error: err?.response?.data?.message || err?.message || 'Failed to load favorites',
      })
    }
  },

  toggleFavorite: async (target: ToggleFavoriteTarget) => {
    const existing = get().favorites.find(
      item =>
        (target.fileId && item.fileId === target.fileId) ||
        (target.storagePath && item.key === target.storagePath)
    )

    const lockTokens = [
      target.fileId,
      target.storagePath,
      existing?.fileId,
      existing?.key,
      existing?.favoriteId,
    ].filter((t): t is string => Boolean(t))

    // Ignore duplicate clicks while already in-flight for this item
    const currentPending = get().pendingKeys
    if (lockTokens.some(t => currentPending[t])) {
      return Boolean(existing)
    }

    set(state => {
      const nextPending = { ...state.pendingKeys }
      for (const t of lockTokens) nextPending[t] = true
      return { pendingKeys: nextPending }
    })

    try {
      if (existing) {
        await favoriteApi.deleteFavorite(existing.favoriteId)
        const next = get().favorites.filter(item => item.favoriteId !== existing.favoriteId)
        set({ favorites: next, likedVideos: next })
        return false
      }

      const payload = target.fileId
        ? { file_id: target.fileId }
        : { storage_path: target.storagePath }
      const created = await favoriteApi.createFavorite(payload)
      const mapped =
        favoriteToItem(created) || {
          key: target.storagePath || created.file_id,
          size: target.size ?? 0,
          lastModified: new Date(),
          etag: created.id,
          cdnUrl: target.cdnUrl || (target.storagePath ? getVideoFileUrl(target.storagePath) : ''),
          fileName: target.name || target.storagePath?.split('/').pop() || created.file_id,
          formattedSize: formatFileSize(target.size ?? 0),
          formattedDate: '',
          duration: target.duration,
          thumbnail_path: target.thumbnailPath,
          favoriteId: created.id,
          fileId: created.file_id,
          likedAt: created.created_at,
          fileType: target.fileType || '',
          mediaCategory: detectCategory(undefined, target.fileType, target.storagePath),
        }

      const next = sortFavorites([...get().favorites, mapped])
      set({ favorites: next, likedVideos: next })
      return true
    } finally {
      set(state => {
        const nextPending = { ...state.pendingKeys }
        for (const t of lockTokens) delete nextPending[t]
        return { pendingKeys: nextPending }
      })
    }
  },

  toggleLike: async (video: VideoData) => {
    return get().toggleFavorite({
      storagePath: video.key,
      name: video.fileName,
      size: video.size,
      cdnUrl: video.cdnUrl,
      duration: video.duration,
      thumbnailPath: video.thumbnail_path,
      fileType: 'video/mp4',
    })
  },

  removeFavoriteById: async (favoriteId: string) => {
    const existing = get().favorites.find(item => item.favoriteId === favoriteId)
    const lockTokens = [favoriteId, existing?.fileId, existing?.key].filter((t): t is string => Boolean(t))
    if (lockTokens.some(t => get().pendingKeys[t])) return

    set(state => {
      const nextPending = { ...state.pendingKeys }
      for (const t of lockTokens) nextPending[t] = true
      return { pendingKeys: nextPending }
    })

    try {
      await favoriteApi.deleteFavorite(favoriteId)
      const next = get().favorites.filter(item => item.favoriteId !== favoriteId)
      set({ favorites: next, likedVideos: next })
    } finally {
      set(state => {
        const nextPending = { ...state.pendingKeys }
        for (const t of lockTokens) delete nextPending[t]
        return { pendingKeys: nextPending }
      })
    }
  },

  removeLikedVideo: async (videoKeyOrFavoriteId: string) => {
    const existing = get().favorites.find(
      item => item.key === videoKeyOrFavoriteId || item.favoriteId === videoKeyOrFavoriteId
    )
    if (!existing) return

    await favoriteApi.deleteFavorite(existing.favoriteId)
    const next = get().favorites.filter(item => item.favoriteId !== existing.favoriteId)
    set({ favorites: next, likedVideos: next })
  },

  clearLikedVideos: async () => {
    const current = get().favorites
    await Promise.all(current.map(item => favoriteApi.deleteFavorite(item.favoriteId)))
    set({ favorites: [], likedVideos: [] })
  },

  resetStore: () => {
    set({
      favorites: [],
      likedVideos: [],
      pendingKeys: {},
      loadedUserId: null,
      hasLoaded: false,
      isLoading: false,
      error: null,
    })
  },
}))
