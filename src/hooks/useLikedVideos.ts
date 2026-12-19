"use client"

import { useEffect } from 'react'
import { useLikedVideosStore } from '@/store/liked-videos.store'
import { useAuth } from '@/contexts/useAuth'

export type {
  LikedVideo,
  FavoriteMediaCategory,
  ToggleFavoriteTarget,
} from '@/store/liked-videos.store'

export function useLikedVideos() {
  const { user } = useAuth()
  const favorites = useLikedVideosStore(state => state.favorites)
  const likedVideos = useLikedVideosStore(state => state.likedVideos)
  const isLoading = useLikedVideosStore(state => state.isLoading)
  const pendingKeys = useLikedVideosStore(state => state.pendingKeys)
  const error = useLikedVideosStore(state => state.error)
  const loadLikedVideos = useLikedVideosStore(state => state.loadLikedVideos)
  const isVideoLiked = useLikedVideosStore(state => state.isVideoLiked)
  const isFavorite = useLikedVideosStore(state => state.isFavorite)
  const isTogglingVideo = useLikedVideosStore(state => state.isTogglingVideo)
  const isTogglingFavorite = useLikedVideosStore(state => state.isTogglingFavorite)
  const toggleLike = useLikedVideosStore(state => state.toggleLike)
  const toggleFavorite = useLikedVideosStore(state => state.toggleFavorite)
  const removeLikedVideo = useLikedVideosStore(state => state.removeLikedVideo)
  const removeFavoriteById = useLikedVideosStore(state => state.removeFavoriteById)
  const clearLikedVideos = useLikedVideosStore(state => state.clearLikedVideos)
  const resetStore = useLikedVideosStore(state => state.resetStore)

  useEffect(() => {
    if (user?.id) {
      void loadLikedVideos(false, user.id)
    } else {
      resetStore()
    }
  }, [user?.id, loadLikedVideos, resetStore])

  return {
    favorites,
    likedVideos,
    pendingKeys,
    isLoading,
    error,
    loadLikedVideos,
    isVideoLiked,
    isFavorite,
    isTogglingVideo,
    isTogglingFavorite,
    toggleLike,
    toggleFavorite,
    removeLikedVideo,
    removeFavoriteById,
    clearLikedVideos,
  }
}
