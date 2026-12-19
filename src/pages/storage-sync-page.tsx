"use client"

import { useState, useEffect, useMemo } from "react"
import { motion } from "framer-motion"
import {
  Search,
  User,
  Loader2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Database,
  FolderSync,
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

const FOLDER_PREFIX_OPTIONS = [
  { value: "__all__", label: "Entire bucket" },
  { value: "videos/", label: "Videos (videos/)" },
  { value: "files/", label: "Files & Images (files/)" },
  { value: "images/", label: "Images (images/)" },
  { value: "documents/", label: "Documents (documents/)" },
]

function UserAvatar({ user, className = "h-9 w-9" }: { user: IUserListItem; className?: string }) {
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

export function StorageSyncPage() {
  const { user: currentUser } = useAuth()

  const [searchQuery, setSearchQuery] = useState("")
  const [users, setUsers] = useState<IUserListItem[]>([])
  const [selectedUser, setSelectedUser] = useState<IUserListItem | null>(null)
  const [isSearching, setIsSearching] = useState(false)

  const [prefixOption, setPrefixOption] = useState<string>("__all__")
  const [accessLevel, setAccessLevel] = useState<StorageAccessLevel>("protected")
  const [dryRun, setDryRun] = useState(false)

  const [isSyncing, setIsSyncing] = useState(false)
  const [error, setError] = useState("")
  const [report, setReport] = useState<SyncStorageReport | null>(null)

  const currentUserOption: IUserListItem | null = useMemo(() => {
    if (!currentUser) return null
    return {
      id: currentUser.id,
      email: currentUser.email,
      display_name: currentUser.display_name
        ? `${currentUser.display_name} (You)`
        : `${currentUser.email} (You)`,
      avatar_url: currentUser.avatar_url ?? null,
      created_at: new Date().toISOString(),
    }
  }, [currentUser])

  useEffect(() => {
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
  }, [searchQuery])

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
        prefix: prefixOption === "__all__" ? undefined : prefixOption,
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
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string; error?: string } }; message?: string }
      const msg =
        axiosErr?.response?.data?.message ||
        axiosErr?.response?.data?.error ||
        axiosErr?.message ||
        "Failed to sync storage"
      setError(msg)
      toast.error(msg)
    } finally {
      setIsSyncing(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="mb-6"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
              <FolderSync className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-400 bg-clip-text text-transparent">
                Storage Sync
              </h1>
              <p className="text-slate-600 dark:text-slate-400 text-sm">
                Sync files in the S3 bucket that don&apos;t yet have Postgres records to any user
              </p>
            </div>
          </div>
        </motion.div>

        <div className="bg-card border border-border rounded-xl shadow-sm p-5 sm:p-6 space-y-6">
          {/* Step 1: Select Owner */}
          <div className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              1. Select Target User
            </Label>

            {selectedUser ? (
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-primary/40 bg-primary/5">
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar user={selectedUser} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      {selectedUser.display_name || selectedUser.email}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {selectedUser.email}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedUser(null)}
                  disabled={isSyncing}
                >
                  Change User
                </Button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search users by name or email..."
                    aria-label="Search users"
                    className="w-full h-10 pl-9 pr-9 rounded-md border border-input bg-transparent text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:border-ring"
                  />
                  {isSearching && (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
                  )}
                </div>

                <div className="max-h-56 overflow-y-auto rounded-lg border border-border divide-y divide-border">
                  {combinedUsers.length === 0 ? (
                    <div className="p-6 text-center text-sm text-muted-foreground">
                      {isSearching ? "Loading users..." : "No users match your search"}
                    </div>
                  ) : (
                    combinedUsers.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setSelectedUser(u)}
                        className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-muted/60 transition-colors"
                      >
                        <UserAvatar user={u} className="h-8 w-8" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">
                            {u.display_name || u.email}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {u.email}
                          </p>
                        </div>
                        {u.id === currentUser?.id && (
                          <span className="inline-flex items-center gap-1 text-xs text-primary font-medium">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Admin
                          </span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Scope & Access */}
          <div className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              2. Scope &amp; Permissions
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-sm">Bucket Folder</Label>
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
                <Label className="text-sm">Default Access Level</Label>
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

            <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-3 mt-2">
              <div>
                <Label htmlFor="page-dry-run" className="text-sm font-medium cursor-pointer">
                  Preview only (Dry run)
                </Label>
                <p className="text-xs text-muted-foreground">
                  Check how many bucket files are missing in Postgres without writing rows
                </p>
              </div>
              <Switch
                id="page-dry-run"
                checked={dryRun}
                onCheckedChange={setDryRun}
                disabled={isSyncing}
              />
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Action */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-border">
            <Button
              onClick={handleSync}
              disabled={isSyncing || !selectedUser}
            >
              {isSyncing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Syncing Storage...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  {dryRun ? "Run Dry-Run Preview" : "Sync Missing Files"}
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Report Card */}
        {report && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 bg-card border border-border rounded-xl shadow-sm p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-base">
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                <span>{report.wouldInsert ? "Dry-Run Report" : "Sync Completed"}</span>
              </div>
              <span className="text-xs text-muted-foreground">
                Completed in {(report.durationMs / 1000).toFixed(1)}s
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-lg bg-muted/40 border border-border p-3">
                <div className="text-xs text-muted-foreground">Scanned in S3</div>
                <div className="text-xl font-bold mt-0.5">{report.scanned}</div>
              </div>
              <div className="rounded-lg bg-muted/40 border border-border p-3">
                <div className="text-xs text-muted-foreground">Already in DB</div>
                <div className="text-xl font-bold mt-0.5">{report.alreadyInDb}</div>
              </div>
              <div className="rounded-lg bg-muted/40 border border-border p-3">
                <div className="text-xs text-muted-foreground">
                  {report.wouldInsert ? "Would Insert" : "Inserted"}
                </div>
                <div className="text-xl font-bold mt-0.5 text-emerald-600 dark:text-emerald-400">
                  {report.wouldInsert ? report.wouldInsert.length : report.inserted}
                </div>
              </div>
              <div className="rounded-lg bg-muted/40 border border-border p-3">
                <div className="text-xs text-muted-foreground">Failed</div>
                <div className="text-xl font-bold mt-0.5 text-destructive">
                  {report.failed.length}
                </div>
              </div>
            </div>

            {report.wouldInsert && report.wouldInsert.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Database className="h-3.5 w-3.5" />
                  <span>Sample keys missing from database ({report.wouldInsert.length} total):</span>
                </div>
                <div className="max-h-48 overflow-y-auto rounded-md border border-border bg-muted/30 p-2.5 text-xs font-mono space-y-1">
                  {report.wouldInsert.slice(0, 100).map((k) => (
                    <div key={k} className="truncate">{k}</div>
                  ))}
                  {report.wouldInsert.length > 100 && (
                    <div className="text-muted-foreground pt-1">
                      ...and {report.wouldInsert.length - 100} more
                    </div>
                  )}
                </div>
              </div>
            )}

            {report.failed.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-destructive">
                  Failed keys ({report.failed.length}):
                </div>
                <div className="max-h-40 overflow-y-auto rounded-md border border-destructive/30 bg-destructive/5 p-2.5 text-xs font-mono space-y-1">
                  {report.failed.map((f) => (
                    <div key={f.key} className="truncate">
                      {f.key}: {f.error}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  )
}
