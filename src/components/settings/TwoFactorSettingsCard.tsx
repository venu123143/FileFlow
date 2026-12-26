import { useState, useEffect } from "react"
import { Shield, KeyRound, AlertTriangle, Loader2 } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/contexts/useAuth"
import authApi from "@/api/auth.api"
import type { TwoFactorStatusResponse } from "@/types/user.types"
import { TwoFactorSetupModal } from "./TwoFactorSetupModal"
import { DisableTwoFactorModal } from "./DisableTwoFactorModal"

export function TwoFactorSettingsCard() {
  const { user, updateTwoFactorEnabled } = useAuth()
  const [status, setStatus] = useState<TwoFactorStatusResponse | null>(null)
  const [loadingStatus, setLoadingStatus] = useState(false)
  const [setupOpen, setSetupOpen] = useState(false)
  const [actionModal, setActionModal] = useState<"disable" | "regenerate" | null>(null)

  const enabled = status?.enabled ?? Boolean(user?.two_factor_enabled)
  const remainingCodes = status?.backup_codes_remaining ?? 0

  useEffect(() => {
    let cancelled = false
    const loadStatus = async () => {
      setLoadingStatus(true)
      try {
        const res = await authApi.getTwoFactorStatus()
        if (!cancelled && res?.data) {
          const data = res.data as TwoFactorStatusResponse
          setStatus(data)
          if (Boolean(user?.two_factor_enabled) !== Boolean(data.enabled)) {
            updateTwoFactorEnabled(Boolean(data.enabled))
          }
        }
      } catch {
        // Keep cached user.two_factor_enabled state if status call fails
      } finally {
        if (!cancelled) setLoadingStatus(false)
      }
    }
    if (user?.id) {
      void loadStatus()
    }
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const handleToggle = (checked: boolean) => {
    if (checked && !enabled) {
      setSetupOpen(true)
    } else if (!checked && enabled) {
      setActionModal("disable")
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Two-Factor Authentication
              </CardTitle>
              <CardDescription className="mt-1">
                Add an extra layer of security using Google Authenticator, Microsoft Authenticator, or any TOTP app.
              </CardDescription>
            </div>
            {loadingStatus && !status ? (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            ) : enabled ? (
              <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/15">
                Enabled
              </Badge>
            ) : (
              <Badge variant="outline" className="text-muted-foreground">
                Disabled
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-0.5">
              <Label>Enable 2FA</Label>
              <p className="text-sm text-muted-foreground">
                Require a 6-digit verification code every time you sign in
              </p>
            </div>
            <Switch checked={enabled} onCheckedChange={handleToggle} />
          </div>

          {enabled && status && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs">
              <div className="flex items-center gap-2 text-muted-foreground">
                <KeyRound className="h-3.5 w-3.5" />
                <span>
                  Backup recovery codes remaining:{" "}
                  <strong className="text-foreground">{remainingCodes}</strong>
                </span>
              </div>
              {remainingCodes <= 2 && (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Running low — regenerate soon
                </span>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {!enabled ? (
              <Button variant="outline" onClick={() => setSetupOpen(true)}>
                Setup 2FA
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => setActionModal("regenerate")}>
                  Regenerate Backup Codes
                </Button>
                <Button
                  variant="outline"
                  className="text-destructive hover:text-destructive border-destructive/30 hover:bg-destructive/10"
                  onClick={() => setActionModal("disable")}
                >
                  Disable 2FA
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <TwoFactorSetupModal
        open={setupOpen}
        onOpenChange={setSetupOpen}
        onEnabled={(backupCount) => {
          setStatus({
            enabled: true,
            verified_at: new Date().toISOString(),
            backup_codes_remaining: backupCount,
          })
          updateTwoFactorEnabled(true)
        }}
      />

      <DisableTwoFactorModal
        open={actionModal !== null}
        mode={actionModal ?? "disable"}
        onOpenChange={(open) => {
          if (!open) setActionModal(null)
        }}
        onDisabled={() => {
          setStatus({
            enabled: false,
            verified_at: null,
            backup_codes_remaining: 0,
          })
          updateTwoFactorEnabled(false)
        }}
        onRegenerated={(count) => {
          setStatus((prev) => ({
            enabled: true,
            verified_at: prev?.verified_at ?? new Date().toISOString(),
            backup_codes_remaining: count,
          }))
        }}
      />
    </>
  )
}
