import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, Mail, Lock, ShieldCheck, KeyRound, ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form'
import { useAuth } from '@/contexts/useAuth'
import { useRoleBasedNavigation } from '@/hooks/useRoleBasedNavigation'
import { Seo } from '@/components/seo/Seo'

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

type LoginFormData = z.infer<typeof loginSchema>

const Login = () => {
  const [showPassword, setShowPassword] = useState(false)
  const [mfaChallenge, setMfaChallenge] = useState<{ token: string; email: string } | null>(null)
  const [mfaCode, setMfaCode] = useState('')
  const [useBackupCode, setUseBackupCode] = useState(false)
  const [mfaError, setMfaError] = useState('')

  const { login, verifyTwoFactorLogin, loading: isLoading, user } = useAuth()
  const { navigateBasedOnRole } = useRoleBasedNavigation()
  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  useEffect(() => {
    if (user?.id) {
      navigateBasedOnRole()
    }
  }, [user?.id, navigateBasedOnRole])

  const onSubmit = async (data: LoginFormData) => {
    const result = await login(data.email, data.password)
    if (result.requiresTwoFactor && result.mfaToken) {
      setMfaChallenge({ token: result.mfaToken, email: result.email || data.email })
      setMfaCode('')
      setUseBackupCode(false)
      setMfaError('')
      return
    }
    if (result.error) {
      if (result.error.toLowerCase().includes('email')) {
        form.setError('email', { type: 'manual', message: result.error })
      } else if (result.error.toLowerCase().includes('password')) {
        form.setError('password', { type: 'manual', message: result.error })
      } else {
        form.setError('root', { type: 'manual', message: result.error })
      }
    }
  }

  const handleVerifyTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!mfaChallenge) return

    const trimmed = mfaCode.trim()
    if (!useBackupCode && !/^\d{6}$/.test(trimmed)) {
      setMfaError('Please enter the 6-digit code from your authenticator app.')
      return
    }
    if (useBackupCode && trimmed.length < 6) {
      setMfaError('Please enter a valid backup recovery code.')
      return
    }

    setMfaError('')
    const result = await verifyTwoFactorLogin(mfaChallenge.token, trimmed)
    if (!result.success) {
      setMfaError(result.error || 'Invalid verification code.')
      if (result.locked) {
        setMfaChallenge(null)
        setMfaCode('')
        form.setError('root', {
          type: 'manual',
          message: result.error || 'Too many invalid attempts. Please sign in again.',
        })
      }
    }
  }

  const handleBackToLogin = () => {
    setMfaChallenge(null)
    setMfaCode('')
    setMfaError('')
    setUseBackupCode(false)
  }

  return (
    <div className="login-register-page min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 p-4">
      <Seo
        title="Sign in"
        path="/login"
        description="Sign in to FileFlow to upload, organize, and share your files, videos, images, and documents securely from anywhere."
      />
      <div className="w-full max-w-md">
        <Card className="shadow-xl border-0 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm">
          {mfaChallenge ? (
            <>
              <CardHeader className="text-center pb-4">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400">
                  {useBackupCode ? (
                    <KeyRound className="h-6 w-6" />
                  ) : (
                    <ShieldCheck className="h-6 w-6" />
                  )}
                </div>
                <CardTitle className="text-xl text-gray-900 dark:text-white">
                  Two-Factor Verification
                </CardTitle>
                <CardDescription className="text-gray-600 dark:text-gray-400">
                  {useBackupCode
                    ? `Enter a single-use backup code for ${mfaChallenge.email}`
                    : `Enter the 6-digit code from your authenticator app for ${mfaChallenge.email}`}
                </CardDescription>
              </CardHeader>

              <CardContent>
                <form onSubmit={handleVerifyTwoFactor} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="mfa-code" className="text-gray-700 dark:text-gray-300">
                      {useBackupCode ? 'Backup recovery code' : 'Authenticator code'}
                    </Label>
                    <Input
                      id="mfa-code"
                      type="text"
                      autoFocus
                      autoComplete="one-time-code"
                      inputMode={useBackupCode ? 'text' : 'numeric'}
                      placeholder={useBackupCode ? 'XXXX-XXXX' : '123456'}
                      value={mfaCode}
                      onChange={(e) => {
                        const val = e.target.value
                        setMfaCode(
                          useBackupCode
                            ? val.toUpperCase().slice(0, 12)
                            : val.replace(/\D/g, '').slice(0, 6)
                        )
                        if (mfaError) setMfaError('')
                      }}
                      className="text-center font-mono text-lg tracking-widest h-12 bg-white dark:bg-gray-700 border-gray-200 dark:border-gray-600"
                    />
                  </div>

                  {mfaError && (
                    <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                      <p className="text-sm text-red-600 dark:text-red-400">{mfaError}</p>
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant="submit"
                    className="w-full h-11 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-medium shadow-lg hover:shadow-xl transition-all duration-200"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <div className="flex items-center">
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                        Verifying...
                      </div>
                    ) : (
                      'Verify & Sign In'
                    )}
                  </Button>

                  <div className="flex items-center justify-between text-sm pt-1">
                    <button
                      type="button"
                      onClick={handleBackToLogin}
                      className="inline-flex items-center gap-1 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Back to sign in
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUseBackupCode((prev) => !prev)
                        setMfaCode('')
                        setMfaError('')
                      }}
                      className="text-blue-600 hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
                    >
                      {useBackupCode ? 'Use authenticator app' : 'Use backup code'}
                    </button>
                  </div>
                </form>
              </CardContent>
            </>
          ) : (
            <>
              <CardHeader className="text-center pb-4">
                <CardTitle className="text-xl text-gray-900 dark:text-white">Sign In</CardTitle>
                <CardDescription className="text-gray-600 dark:text-gray-400">
                  Enter your credentials to access your account
                </CardDescription>
              </CardHeader>

              <CardContent>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <FormLabel className="text-gray-700 dark:text-gray-300">
                            Email <span className="text-red-500">*</span>
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                              <Input
                                type="email"
                                placeholder="Enter your email"
                                className="pl-10 bg-white dark:bg-gray-700 border-gray-200 dark:border-gray-600 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-1 focus:ring-blue-500/20"
                                {...field}
                              />
                            </div>
                          </FormControl>
                          <FormMessage className="text-sm" />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <FormLabel className="text-gray-700 dark:text-gray-300">
                            Password <span className="text-red-500">*</span>
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                              <Input
                                type={showPassword ? 'text' : 'password'}
                                placeholder="Enter your password"
                                className="pl-10 pr-10 bg-white dark:bg-gray-700 border-gray-200 dark:border-gray-600 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-1 focus:ring-blue-500/20"
                                {...field}
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                              >
                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </FormControl>
                          <FormMessage className="text-sm" />
                        </FormItem>
                      )}
                    />

                    <div className="flex items-center justify-between text-sm">
                      <label className="flex items-center">
                        <input type="checkbox" className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 mr-2" />
                        <span className="text-gray-600 dark:text-gray-400">Remember me</span>
                      </label>
                      <Link to="/forgot-password" className="text-blue-600 hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300 transition-colors">
                        Forgot password?
                      </Link>
                    </div>

                    {form.formState.errors.root && (
                      <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                        <p className="text-sm text-red-600 dark:text-red-400">
                          {form.formState.errors.root.message}
                        </p>
                      </div>
                    )}

                    <Button
                      type="submit"
                      variant="submit"
                      className="w-full h-11 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-medium shadow-lg hover:shadow-xl transition-all duration-200"
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <div className="flex items-center">
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                          Signing in...
                        </div>
                      ) : (
                        'Sign In'
                      )}
                    </Button>
                  </form>
                </Form>
              </CardContent>

              <CardFooter className="justify-center pt-4 border-t border-gray-100 dark:border-gray-700">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Don't have an account?{' '}
                  <Link
                    to="/register"
                    className="text-blue-600 hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300 font-medium transition-colors"
                  >
                    Sign up
                  </Link>
                </p>
              </CardFooter>
            </>
          )}
        </Card>
      </div>
    </div>
  )
}

export default Login
