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
import {
  ShieldCheck,
  Loader2,
  Copy,
  Check,
  Download,
  AlertTriangle,
  Smartphone,
} from "lucide-react"
import { toast } from "sonner"
import authApi from "@/api/auth.api"
import type { TwoFactorSetupResponse } from "@/types/user.types"

interface TwoFactorSetupModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onEnabled: (backupCodesRemaining: number) => void
}

type SetupStep = "scan" | "verify" | "backup"

export function TwoFactorSetupModal({
  open,
  onOpenChange,
  onEnabled,
}: TwoFactorSetupModalProps) {
  const [step, setStep] = useState<SetupStep>("scan")
  const [loadingSetup, setLoadingSetup] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [setupData, setSetupData] = useState<TwoFactorSetupResponse | null>(null)
  const [code, setCode] = useState("")
  const [error, setError] = useState("")
  const [copiedKey, setCopiedKey] = useState(false)
  const [backupCodes, setBackupCodes] = useState<string[]>([])
  const [copiedCodes, setCopiedCodes] = useState(false)
  const [savedConfirmed, setSavedConfirmed] = useState(false)

  useEffect(() => {
    if (!open) {
      setStep("scan")
      setSetupData(null)
      setCode("")
      setError("")
      setCopiedKey(false)
      setBackupCodes([])
      setCopiedCodes(false)
      setSavedConfirmed(false)
      return
    }

    let cancelled = false
    const startSetup = async () => {
      setLoadingSetup(true)
      setError("")
      try {
        const res = await authApi.setupTwoFactor()
        if (!cancelled) {
          setSetupData(res.data as TwoFactorSetupResponse)
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const msg =
            (err as { response?: { data?: { message?: string } }; message?: string })
              ?.response?.data?.message ||
            "Could not start 2FA setup. Please try again."
          setError(msg)
        }
      } finally {
        if (!cancelled) setLoadingSetup(false)
      }
    }

    void startSetup()
    return () => {
      cancelled = true
    }
  }, [open])

  const copyManualKey = async () => {
    if (!setupData?.manualEntryKey) return
    try {
      await navigator.clipboard.writeText(setupData.manualEntryKey)
      setCopiedKey(true)
      toast.success("Setup key copied")
      setTimeout(() => setCopiedKey(false), 2000)
    } catch {
      toast.error("Failed to copy key")
    }
  }

  const copyBackupCodes = async () => {
    try {
      await navigator.clipboard.writeText(backupCodes.join("\n"))
      setCopiedCodes(true)
      toast.success("Backup codes copied")
      setTimeout(() => setCopiedCodes(false), 2000)
    } catch {
      toast.error("Failed to copy backup codes")
    }
  }

  const downloadBackupCodes = () => {
    const content = [
      "FileFlow Two-Factor Authentication Backup Codes",
      "================================================",
      "",
      "Keep these codes in a safe place. Each code can only be used once",
      "to sign in if you lose access to your authenticator app.",
      "",
      ...backupCodes,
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

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = code.trim()
    if (!/^\d{6}$/.test(trimmed)) {
      setError("Please enter the 6-digit code from your authenticator app.")
      return
    }
    setVerifying(true)
    setError("")
    try {
      const res = await authApi.verifyTwoFactorSetup(trimmed)
      const codes = (res.data?.backup_codes ?? []) as string[]
      setBackupCodes(codes)
      setStep("backup")
      toast.success("Two-factor authentication enabled!")
      onEnabled(codes.length)
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message || "Invalid 6-digit code. Please try again."
      setError(msg)
    } finally {
      setVerifying(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && step === "backup" && !savedConfirmed) {
          toast.info("Please confirm you saved your backup codes before closing.")
          return
        }
        onOpenChange(next)
      }}
    >
      <DialogContent className="sm:max-w-md">
        {step === "scan" && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-primary" />
                Set up Authenticator App
              </DialogTitle>
              <DialogDescription>
                Scan this QR code using Google Authenticator, Microsoft Authenticator, Authy, 1Password, or any TOTP app.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              {loadingSetup ? (
                <div className="flex flex-col items-center justify-center py-10 gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  <span>Generating secure setup key...</span>
                </div>
              ) : error ? (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              ) : setupData ? (
                <>
                  <div className="flex justify-center">
                    <div className="rounded-xl border bg-white p-3 shadow-xs">
                      <img
                        src={setupData.qrCodeDataUrl}
                        alt="Two-factor authentication QR code"
                        className="h-48 w-48"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      Can&apos;t scan the QR code? Enter this key manually:
                    </Label>
                    <div className="flex items-center gap-2">
                      <Input
                        readOnly
                        value={setupData.manualEntryKey}
                        className="font-mono text-xs tracking-wider"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={copyManualKey}
                        aria-label="Copy setup key"
                      >
                        {copiedKey ? (
                          <Check className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                disabled={!setupData || loadingSetup}
                onClick={() => {
                  setError("")
                  setStep("verify")
                }}
              >
                Next: Verify Code
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "verify" && (
          <form onSubmit={handleVerify}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Verify Setup
              </DialogTitle>
              <DialogDescription>
                Enter the 6-digit code currently shown in your authenticator app for{" "}
                <span className="font-medium text-foreground">{setupData?.accountName}</span>.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="setup-totp-code">6-digit verification code</Label>
                <Input
                  id="setup-totp-code"
                  autoFocus
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  placeholder="123456"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                    if (error) setError("")
                  }}
                  className="text-center font-mono text-lg tracking-widest h-11"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setError("")
                  setStep("scan")
                }}
                disabled={verifying}
              >
                Back
              </Button>
              <Button type="submit" disabled={verifying || code.length !== 6}>
                {verifying ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  "Enable 2FA"
                )}
              </Button>
            </DialogFooter>
          </form>
        )}

        {step === "backup" && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Check className="h-5 w-5 text-emerald-500" />
                Save Your Backup Codes
              </DialogTitle>
              <DialogDescription>
                These single-use codes let you sign in if you lose access to your authenticator app. Store them safely — they will only be shown once.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-3">
                {backupCodes.map((c) => (
                  <code
                    key={c}
                    className="rounded bg-background border px-2 py-1.5 text-center font-mono text-xs font-semibold tracking-wider"
                  >
                    {c}
                  </code>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" className="flex-1" onClick={copyBackupCodes}>
                  {copiedCodes ? (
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
                <Button type="button" variant="outline" size="sm" className="flex-1" onClick={downloadBackupCodes}>
                  <Download className="h-3.5 w-3.5 mr-1.5" />
                  Download .txt
                </Button>
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>You won&apos;t be able to view these codes again after closing this window.</span>
              </div>

              <label className="flex items-center gap-2.5 text-sm cursor-pointer select-none">
                <Checkbox
                  checked={savedConfirmed}
                  onCheckedChange={(v) => setSavedConfirmed(Boolean(v))}
                />
                <span>I have saved my backup recovery codes</span>
              </label>
            </div>

            <DialogFooter>
              <Button disabled={!savedConfirmed} onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
