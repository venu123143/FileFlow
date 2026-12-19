"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Search,
  X,
  User,
  Loader2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useAuth } from "@/contexts/useAuth"
import authApi from "@/api/auth.api"
import {
  syncStorage,
  type StorageAccessLevel,
  type SyncStorageReport,
} from "@/api/upload.api"
import type { IUserListItem } from "@/types/user.types"
import { toast } from "sonner"

interface SyncStorageModalProps {
  isOpen: boolean
  onClose: () => void
  /** Explicit S3 keys to sync (e.g. selected videos). Omit to sync by prefix / entire bucket. */
  selectedKeys?: string[]
  /** Default folder prefix when selectedKeys is not supplied (e.g. "videos/"). */
  defaultPrefix?: string
  /** Optional callback fired after a non-dry-run sync completes. */
  onSynced?: (report: SyncStorageReport) => void
}

const FOLDER_PREFIX_OPTIONS = [
  { value: "__all__", label: "Entire bucket" },
  { value: "videos/", label: "Videos (videos/)" },
  { value: "files/", label: "Files & Images (files/)" },
  { value: "images/", label: "Images (images/)" },
  { value: "documents/", label: "Documents (documents/)" },
]

function UserAvatar({ user, className = "h-8 w-8" }: { user: IUserListItem; className?: string }) {
  return (
    <span className={`${className} rounded-full bg-muted flex items-center justify-center flex-shrink-0 overflow-hidden`}>
      {user.avatar_url ? (
        <img src={user.avatar_url} alt="" className="h-full w-full object-cover" />
      ) : (
        <User className="h-4 w-4 text-muted-foreground" />
      )}
    </span>
  )
}

export function SyncStorageModal({
  isOpen,
  onClose,
  selectedKeys,
  defaultPrefix = "videos/",
  onSynced,
}: SyncStorageModalProps) {
  const { user: currentUser } = useAuth()

  const [searchQuery, setSearchQuery] = useState("")
  const [users, setUsers] = useState<IUserListItem[]>([])
  const [selectedUser, setSelectedUser] = useState<IUserListItem | null>(null)
  const [isSearching, setIsSearching] = useState(false)

  const [prefixOption, setPrefixOption] = useState<string>(defaultPrefix || "__all__")
  const [accessLevel, setAccessLevel] = useState<StorageAccessLevel>("protected")
  const [dryRun, setDryRun] = useState(false)

  const [isSyncing, setIsSyncing] = useState(false)
  const [error, setError] = useState("")
  const [report, setReport] = useState<SyncStorageReport | null>(null)

  const searchRef = useRef<HTMLInputElement>(null)
  const hasSelectedKeys = Boolean(selectedKeys && selectedKeys.length > 0)

  const currentUserOption: IUserListItem | null = useMemo(() => {
    if (!currentUser) return null
    return {
      id: currentUser.id,
      email: currentUser.email,
      display_name: currentUser.display_name ? `${currentUser.display_name} (You)` : `${currentUser.email} (You)`,
      avatar_url: currentUser.avatar_url ?? null,
      created_at: new Date().toISOString(),
    }
  }, [currentUser])

  // Sync default prefix when modal opens
  useEffect(() => {
    if (isOpen) {
      setPrefixOption(defaultPrefix || "__all__")
      setReport(null)
      setError("")
    }
  }, [isOpen, defaultPrefix])

  // Load initial user list & debounced search
  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    setIsSearching(true)

    const timer = setTimeout(async () => {
      try {
        const res = await authApi.getAllUsers({
          page: 1,
          limit: 50,
          search: searchQuery.trim(),
        })
        const payload = res?.data
        const list: IUserListItem[] = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.users)
            ? payload.users
            : []
        if (!cancelled) setUsers(list)
      } catch {
        if (!cancelled) setUsers([])
      } finally {
        if (!cancelled) setIsSearching(false)
      }
    }, searchQuery.trim() ? 250 : 0)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [isOpen, searchQuery])

  const combinedUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list: IUserListItem[] = []
    if (
      currentUserOption &&
      (!q ||
        currentUserOption.email.toLowerCase().includes(q) ||
        (currentUserOption.display_name?.toLowerCase().includes(q) ?? false))
    ) {
      list.push(currentUserOption)
    }
    for (const u of users) {
      if (!list.some(existing => existing.id === u.id)) {
        list.push(u)
      }
    }
    return list
  }, [currentUserOption, users, searchQuery])

  const reset = () => {
    setSearchQuery("")
    setSelectedUser(null)
    setAccessLevel("protected")
    setDryRun(false)
    setError("")
    setReport(null)
    setIsSyncing(false)
  }

  const handleClose = () => {
    if (isSyncing) return
    onClose()
    reset()
  }

  const handleSync = async () => {
    if (!selectedUser) {
      setError("Please select a user to own the synced files.")
      return
    }
    setIsSyncing(true)
    setError("")
    setReport(null)
    try {
      const result = await syncStorage({
        owner_id: selectedUser.id,
        ...(hasSelectedKeys
          ? { keys: selectedKeys }
          : { prefix: prefixOption === "__all__" ? undefined : prefixOption }),
        access_level: accessLevel,
        dry_run: dryRun,
      })
      setReport(result)
      if (dryRun) {
        toast.info(
          `Dry run: ${result.wouldInsert?.length ?? 0} file(s) would be synced (${result.alreadyInDb} already in DB)`
        )
      } else {
        toast.success(
          `Synced ${result.inserted} file(s) to ${selectedUser.display_name || selectedUser.email}`
        )
        onSynced?.(result)
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string; error?: string } }; message?: string }
      const msg = axiosErr?.response?.data?.message || axiosErr?.response?.data?.error || axiosErr?.message || "Failed to sync storage"
      setError(msg)
      toast.error(msg)
    } finally {
      setIsSyncing(false)
    }
  }

  const title = hasSelectedKeys
    ? `Sync ${selectedKeys!.length} selected ${selectedKeys!.length === 1 ? "item" : "items"}`
    : "Sync bucket files to user"

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 bg-black/50 backdrop-blur-[2px] z-50 flex items-end sm:items-center justify-center sm:p-4"
          onClick={handleClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="bg-background border border-border shadow-xl w-full sm:max-w-lg max-h-[90dvh] rounded-t-2xl sm:rounded-xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-border">
              <div className="min-w-0">
                <h2 className="text-base font-semibold truncate">{title}</h2>
                <p className="text-xs text-muted-foreground">
                  {hasSelectedKeys
                    ? "Create database records for the selected S3 files if missing."
                    : "Scan S3 storage and bulk-insert missing file records for the chosen user."}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 flex-shrink-0 text-muted-foreground"
                onClick={handleClose}
                disabled={isSyncing}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Body */}
            <div className="px-5 py-4 space-y-4 overflow-y-auto flex-1">
              {/* Target User Selector */}
              <div className="space-y-2">
                <Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Target Owner
                </Label>
                {selectedUser ? (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-primary/40 bg-primary/5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar user={selectedUser} className="h-8 w-8" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {selectedUser.display_name || selectedUser.email}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {selectedUser.email}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedUser(null)}
                      disabled={isSyncing}
                      className="h-7 px-2 text-xs"
                    >
                      Change
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                      <input
                        ref={searchRef}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search users by name or email..."
                        aria-label="Search users"
                        className="w-full h-9 pl-9 pr-9 rounded-md border border-input bg-transparent text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:border-ring"
                      />
                      {isSearching && (
                        <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
                      )}
                    </div>

                    <div className="max-h-44 overflow-y-auto rounded-md border border-border divide-y divide-border">
                      {combinedUsers.length === 0 ? (
                        <div className="p-4 text-center text-xs text-muted-foreground">
                          {isSearching ? "Loading users..." : "No users found"}
                        </div>
                      ) : (
                        combinedUsers.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => setSelectedUser(u)}
                            className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-muted/60 transition-colors"
                          >
                            <UserAvatar user={u} className="h-7 w-7" />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium truncate">
                                {u.display_name || u.email}
                              </p>
                              <p className="text-xs text-muted-foreground truncate">
                                {u.email}
                              </p>
                            </div>
                            {u.id === currentUser?.id && (
                              <ShieldCheck className="h-4 w-4 text-primary flex-shrink-0" />
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Scope / Prefix (only shown when no explicit keys selected) */}
              {!hasSelectedKeys ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Bucket Folder</Label>
                    <Select
                      value={prefixOption}
                      onValueChange={setPrefixOption}
                      disabled={isSyncing}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Choose folder" />
                      </SelectTrigger>
                      <SelectContent>
                        {FOLDER_PREFIX_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Access Level</Label>
                    <Select
                      value={accessLevel}
                      onValueChange={(v) => setAccessLevel(v as StorageAccessLevel)}
                      disabled={isSyncing}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="protected">Protected</SelectItem>
                        <SelectItem value="private">Private</SelectItem>
                        <SelectItem value="public">Public</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Access Level</Label>
                  <Select
                    value={accessLevel}
                    onValueChange={(v) => setAccessLevel(v as StorageAccessLevel)}
                    disabled={isSyncing}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="protected">Protected</SelectItem>
                      <SelectItem value="private">Private</SelectItem>
                      <SelectItem value="public">Public</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Dry Run toggle */}
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
                <div>
                  <Label htmlFor="sync-dry-run" className="text-sm font-medium cursor-pointer">
                    Preview only (Dry run)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Count missing records without writing anything to Postgres
                  </p>
                </div>
                <Switch
                  id="sync-dry-run"
                  checked={dryRun}
                  onCheckedChange={setDryRun}
                  disabled={isSyncing}
                />
              </div>

              {/* Error banner */}
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Sync Report */}
              {report && (
                <div className="rounded-lg border border-border bg-muted/40 p-3.5 space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-medium text-sm text-foreground">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    <span>{report.wouldInsert ? "Dry Run Summary" : "Sync Summary"}</span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {(report.durationMs / 1000).toFixed(1)}s
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    <div className="rounded bg-background p-2 border border-border">
                      <div className="text-muted-foreground">Scanned</div>
                      <div className="text-sm font-semibold">{report.scanned}</div>
                    </div>
                    <div className="rounded bg-background p-2 border border-border">
                      <div className="text-muted-foreground">Already in DB</div>
                      <div className="text-sm font-semibold">{report.alreadyInDb}</div>
                    </div>
                    <div className="rounded bg-background p-2 border border-border">
                      <div className="text-muted-foreground">
                        {report.wouldInsert ? "Would Insert" : "Inserted"}
                      </div>
                      <div className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                        {report.wouldInsert ? report.wouldInsert.length : report.inserted}
                      </div>
                    </div>
                    <div className="rounded bg-background p-2 border border-border">
                      <div className="text-muted-foreground">Failed</div>
                      <div className="text-sm font-semibold text-destructive">
                        {report.failed.length}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border bg-muted/20">
              <Button variant="outline" size="sm" onClick={handleClose} disabled={isSyncing}>
                Close
              </Button>
              <Button
                size="sm"
                onClick={handleSync}
                disabled={isSyncing || !selectedUser}
              >
                {isSyncing ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Syncing...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    {dryRun ? "Run Preview" : "Sync Now"}
                  </>
                )}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
