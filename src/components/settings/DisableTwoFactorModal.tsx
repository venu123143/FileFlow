import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Loader2, ShieldOff, RefreshCw, Copy, Check, Download } from "lucide-react"
import { toast } from "sonner"
import authApi from "@/api/auth.api"

interface DisableTwoFactorModalProps {
  open: boolean
  mode: "disable" | "regenerate"
  onOpenChange: (open: boolean) => void
  onDisabled?: () => void
  onRegenerated?: (backupCodesRemaining: number) => void
}

export function DisableTwoFactorModal({
  open,
  mode,
  onOpenChange,
  onDisabled,
  onRegenerated,
}: DisableTwoFactorModalProps) {
  const [password, setPassword] = useState("")
  const [code, setCode] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [newCodes, setNewCodes] = useState<string[] | null>(null)
  const [copied, setCopied] = useState(false)
  const [savedConfirmed, setSavedConfirmed] = useState(false)

  useEffect(() => {
    if (!open) {
      setPassword("")
      setCode("")
      setSubmitting(false)
      setError("")
      setNewCodes(null)
      setCopied(false)
      setSavedConfirmed(false)
    }
  }, [open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password) {
      setError("Please enter your current password.")
      return
    }
    if (!code.trim() || code.trim().length < 6) {
      setError(
        mode === "disable"
          ? "Please enter your 6-digit authenticator code or a backup code."
          : "Please enter the 6-digit code from your authenticator app."
      )
      return
    }

    setSubmitting(true)
    setError("")
    try {
      if (mode === "disable") {
        await authApi.disableTwoFactor(password, code.trim())
        toast.success("Two-factor authentication disabled")
        onDisabled?.()
        onOpenChange(false)
      } else {
        const res = await authApi.regenerateBackupCodes(password, code.trim())
        const codes = (res.data?.backup_codes ?? []) as string[]
        setNewCodes(codes)
        onRegenerated?.(codes.length)
        toast.success("New backup codes generated")
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message || "Verification failed. Please try again."
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const copyCodes = async () => {
    if (!newCodes) return
    try {
      await navigator.clipboard.writeText(newCodes.join("\n"))
      setCopied(true)
      toast.success("Backup codes copied")
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Failed to copy backup codes")
    }
  }

  const downloadCodes = () => {
    if (!newCodes) return
    const content = [
      "FileFlow Two-Factor Authentication Backup Codes (Regenerated)",
      "=============================================================",
      "",
      "Previous backup codes are now invalid.",
      "Each code below can only be used once.",
      "",
      ...newCodes,
      "",
    ].join("\n")
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "fileflow-2fa-backup-codes.txt"
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && newCodes && !savedConfirmed) {
          toast.info("Please confirm you saved your new backup codes before closing.")
          return
        }
        onOpenChange(next)
      }}
    >
      <DialogContent className="sm:max-w-md">
        {newCodes ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Check className="h-5 w-5 text-emerald-500" />
                New Backup Codes Generated
              </DialogTitle>
              <DialogDescription>
                Your old backup codes are no longer valid. Save these new single-use codes securely.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-3">
                {newCodes.map((c) => (
                  <code
                    key={c}
                    className="rounded bg-background border px-2 py-1.5 text-center font-mono text-xs font-semibold tracking-wider"
                  >
                    {c}
                  </code>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" className="flex-1" onClick={copyCodes}>
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 mr-1.5 text-emerald-500" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 mr-1.5" />
                      Copy All
                    </>
                  )}
                </Button>
                <Button type="button" variant="outline" size="sm" className="flex-1" onClick={downloadCodes}>
                  <Download className="h-3.5 w-3.5 mr-1.5" />
                  Download .txt
                </Button>
              </div>

              <label className="flex items-center gap-2.5 text-sm cursor-pointer select-none">
                <Checkbox
                  checked={savedConfirmed}
                  onCheckedChange={(v) => setSavedConfirmed(Boolean(v))}
                />
                <span>I have saved my new backup recovery codes</span>
              </label>
            </div>

            <DialogFooter>
              <Button disabled={!savedConfirmed} onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {mode === "disable" ? (
                  <>
                    <ShieldOff className="h-5 w-5 text-destructive" />
                    Disable Two-Factor Authentication
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-5 w-5 text-primary" />
                    Regenerate Backup Codes
                  </>
                )}
              </DialogTitle>
              <DialogDescription>
                {mode === "disable"
                  ? "Confirm your current password and an authenticator (or backup) code to turn off 2FA."
                  : "Confirm your current password and a 6-digit authenticator code. All previous backup codes will be invalidated."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="2fa-confirm-password">Current Password</Label>
                <Input
                  id="2fa-confirm-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (error) setError("")
                  }}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="2fa-confirm-code">
                  {mode === "disable" ? "Authenticator or Backup Code" : "6-digit Authenticator Code"}
                </Label>
                <Input
                  id="2fa-confirm-code"
                  type="text"
                  autoComplete="one-time-code"
                  inputMode={mode === "disable" ? "text" : "numeric"}
                  placeholder={mode === "disable" ? "123456 or XXXX-XXXX" : "123456"}
                  value={code}
                  onChange={(e) => {
                    const val = e.target.value
                    setCode(
                      mode === "disable"
                        ? val.toUpperCase().slice(0, 12)
                        : val.replace(/\D/g, "").slice(0, 6)
                    )
                    if (error) setError("")
                  }}
                  className="font-mono tracking-wider"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant={mode === "disable" ? "destructive" : "default"}
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Verifying...
                  </>
                ) : mode === "disable" ? (
                  "Disable 2FA"
                ) : (
                  "Regenerate Codes"
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
