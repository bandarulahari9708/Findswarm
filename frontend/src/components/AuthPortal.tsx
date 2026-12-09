'use client';

import React, { useState } from 'react';
import {
  Radar,
  Mail,
  Lock,
  User,
  KeyRound,
  ArrowRight,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Eye,
  EyeOff,
  Sparkles,
} from 'lucide-react';
import type { AuthUser } from '@/types/findswarm';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

type AuthMode = 'login' | 'signup' | 'forgot';

interface AuthPortalProps {
  onAuthenticated: (user: AuthUser, token: string) => void;
}

const BLOCKED_DUMMY_DOMAINS = new Set([
  'example.com',
  'example.org',
  'test.com',
  'fake.com',
  'invalid.com',
  'mailinator.com',
  'tempmail.com',
  'yopmail.com',
]);

function validateEmailAddress(rawEmail: string): string | null {
  const email = rawEmail.trim().toLowerCase();
  const emailRegex = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
  if (!emailRegex.test(email)) {
    return 'Please enter a valid email address (e.g. name@gmail.com).';
  }
  const domain = email.split('@')[1];
  if (BLOCKED_DUMMY_DOMAINS.has(domain)) {
    return `Dummy or disposable email domain (${domain}) is not allowed. Please use your valid email address.`;
  }
  return null;
}

function validateStrongPassword(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include uppercase, lowercase, and at least one number.';
  }
  return null;
}

export default function AuthPortal({ onAuthenticated }: AuthPortalProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetCode, setResetCode] = useState('');
  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setResetStep('request');
    setResetCode('');
    setIssuedCode(null);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, current: AuthMode) => {
    const order: AuthMode[] = ['login', 'signup', 'forgot'];
    const idx = order.indexOf(current);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = order[(idx + 1) % order.length];
      switchMode(next);
      document.getElementById(`auth-tab-${next}`)?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = order[(idx - 1 + order.length) % order.length];
      switchMode(prev);
      document.getElementById(`auth-tab-${prev}`)?.focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    const emailError = validateEmailAddress(cleanEmail);
    if (emailError) {
      setErrorMsg(emailError);
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        if (!password) {
          setErrorMsg('Please enter your password.');
          setLoading(false);
          return;
        }
        const res = await fetch(`${API_BASE}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Invalid email or password.');
        }
        onAuthenticated(data.user, data.token);
      } else if (mode === 'signup') {
        if (!fullName.trim()) {
          setErrorMsg('Please enter your full name.');
          setLoading(false);
          return;
        }
        const pwdError = validateStrongPassword(password);
        if (pwdError) {
          setErrorMsg(pwdError);
          setLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          setErrorMsg('Passwords do not match.');
          setLoading(false);
          return;
        }
        const res = await fetch(`${API_BASE}/api/auth/signup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: cleanEmail,
            password,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Unable to create account.');
        }
        onAuthenticated(data.user, data.token);
      } else if (mode === 'forgot') {
        if (resetStep === 'request') {
          const res = await fetch(`${API_BASE}/api/auth/forgot-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: cleanEmail }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data.error || 'Failed to generate recovery code.');
          }
          setIssuedCode(data.resetCode || null);
          setResetCode(data.resetCode || '');
          setResetStep('confirm');
          setPassword('');
          setConfirmPassword('');
          setSuccessMsg(data.message || 'Recovery code issued. Enter your new password below.');
        } else {
          const pwdError = validateStrongPassword(password);
          if (pwdError) {
            setErrorMsg(pwdError);
            setLoading(false);
            return;
          }
          if (password !== confirmPassword) {
            setErrorMsg('Passwords do not match.');
            setLoading(false);
            return;
          }
          const res = await fetch(`${API_BASE}/api/auth/reset-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: cleanEmail,
              resetCode: resetCode.trim(),
              newPassword: password,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data.error || 'Failed to reset password.');
          }
          setMode('login');
          setResetStep('request');
          setIssuedCode(null);
          setResetCode('');
          setPassword('');
          setConfirmPassword('');
          setSuccessMsg(data.message || 'Password updated! Please sign in.');
        }
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main id="main-content" tabIndex={-1} className="flex min-h-screen items-center justify-center px-3 py-8 sm:px-4 sm:py-10">
      <a
        href="#auth-panel"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-sky-400 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-950"
      >
        Skip to sign in form
      </a>
      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-slate-700/80 bg-slate-900/90 shadow-2xl shadow-sky-950/30 backdrop-blur-xl md:grid-cols-12">
        {/* Left Branding Panel */}
        <section
          aria-label="Platform overview"
          className="flex flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950/60 p-6 sm:p-7 md:col-span-5 md:border-r md:border-slate-800"
        >
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-lg shadow-sky-500/25">
                <Radar className="h-6 w-6 text-white" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-white">FindSwarm AI</h1>
                <p className="text-xs font-medium text-sky-300">BESTIU Campus Detective</p>
              </div>
            </div>

            <h2 className="mt-6 text-xl font-bold leading-snug text-white">
              Autonomous 4-Agent Lost &amp; Found Verification
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              Sign in with your registered email and password to report belongings, run AI
              matching, and unlock your 4-digit handover PIN.
            </p>

            <div className="mt-6 space-y-3">
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
                <div>
                  <h3 className="text-xs font-semibold text-slate-100">
                    Vision &amp; Cross-Modal Matching
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Automatic visual attribute indexing &amp; campus proximity scoring.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <div>
                  <h3 className="text-xs font-semibold text-slate-100">
                    Anti-Fraud Ownership Gate
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Hidden-clue quizzes protect all campus items before pickup PIN release.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-6 border-t border-slate-800 pt-4 text-xs text-slate-400">
            Persisted in Cloud Postgres • Instant Signup &amp; Recovery
          </p>
        </section>

        {/* Right Form Panel */}
        <section id="auth-panel" aria-label="Account authentication" className="p-5 sm:p-7 md:col-span-7">
          <div
            role="tablist"
            aria-label="Authentication modes"
            className="mb-6 grid grid-cols-3 gap-1 rounded-xl border border-slate-700 bg-slate-950/90 p-1"
          >
            <button
              id="auth-tab-login"
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              aria-controls="auth-tabpanel"
              tabIndex={mode === 'login' ? 0 : -1}
              onKeyDown={(e) => handleTabKeyDown(e, 'login')}
              onClick={() => switchMode('login')}
              className={`min-h-[40px] rounded-lg px-2 py-2 text-xs font-semibold transition sm:text-sm ${
                mode === 'login'
                  ? 'bg-sky-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              Login
            </button>
            <button
              id="auth-tab-signup"
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              aria-controls="auth-tabpanel"
              tabIndex={mode === 'signup' ? 0 : -1}
              onKeyDown={(e) => handleTabKeyDown(e, 'signup')}
              onClick={() => switchMode('signup')}
              className={`min-h-[40px] rounded-lg px-2 py-2 text-xs font-semibold transition sm:text-sm ${
                mode === 'signup'
                  ? 'bg-sky-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              Create Account
            </button>
            <button
              id="auth-tab-forgot"
              type="button"
              role="tab"
              aria-selected={mode === 'forgot'}
              aria-controls="auth-tabpanel"
              tabIndex={mode === 'forgot' ? 0 : -1}
              onKeyDown={(e) => handleTabKeyDown(e, 'forgot')}
              onClick={() => switchMode('forgot')}
              className={`min-h-[40px] rounded-lg px-2 py-2 text-xs font-semibold transition sm:text-sm ${
                mode === 'forgot'
                  ? 'bg-sky-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              Forgot Password
            </button>
          </div>

          <div
            id="auth-tabpanel"
            role="tabpanel"
            aria-labelledby={`auth-tab-${mode}`}
          >
          <div className="mb-5">
            <h2 className="text-xl font-bold text-white">
              {mode === 'login'
                ? 'Sign in to FindSwarm AI'
                : mode === 'signup'
                  ? 'Create your account'
                  : 'Reset your password'}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              {mode === 'login'
                ? 'Enter your email and password to open the FindSwarm AI dashboard.'
                : mode === 'signup'
                  ? 'Register with a valid email address and strong password.'
                  : resetStep === 'request'
                    ? 'Enter your registered email to generate a 6-digit password recovery code.'
                    : 'Enter the 6-digit recovery code and choose a new password.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-fullname"
                  className="mb-1.5 block text-sm font-medium text-slate-200"
                >
                  Full Name *
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="w-full rounded-xl border border-slate-600 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-sm font-medium text-slate-200"
              >
                Email Address *
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="w-full rounded-xl border border-slate-600 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            {mode === 'forgot' && resetStep === 'confirm' && (
              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="auth-reset-code"
                    className="text-sm font-medium text-slate-200"
                  >
                    6-Digit Recovery Code *
                  </label>
                  {issuedCode && (
                    <span className="rounded-md bg-sky-500/20 px-2.5 py-0.5 font-mono text-xs font-bold text-sky-200">
                      Code: {issuedCode}
                    </span>
                  )}
                </div>
                <input
                  id="auth-reset-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2.5 font-mono text-sm tracking-widest text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
                />
              </div>
            )}

            {(mode !== 'forgot' || resetStep === 'confirm') && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="auth-password"
                    className="text-sm font-medium text-slate-200"
                  >
                    {mode === 'forgot' ? 'New Password *' : 'Password *'}
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-semibold text-sky-300 underline-offset-4 hover:text-sky-200 hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'login'
                        ? 'Enter your password'
                        : '8+ chars with uppercase, lowercase & number'
                    }
                    className="w-full rounded-xl border border-slate-600 bg-slate-950 py-2.5 pl-9 pr-11 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-2 rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {(mode === 'signup' || (mode === 'forgot' && resetStep === 'confirm')) && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="mb-1.5 block text-sm font-medium text-slate-200"
                >
                  Confirm Password *
                </label>
                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-xl border border-slate-600 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-500/50 bg-rose-950/60 px-3.5 py-3 text-sm text-rose-100"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-emerald-500/50 bg-emerald-950/60 px-3.5 py-3 text-sm text-emerald-100"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300"
                  aria-hidden="true"
                />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 py-2.5 text-sm font-bold text-white shadow-lg shadow-sky-500/20 transition hover:from-sky-400 hover:to-indigo-500 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Processing...
                </>
              ) : (
                <>
                  {mode === 'login'
                    ? 'Sign In'
                    : mode === 'signup'
                      ? 'Create Account'
                      : resetStep === 'request'
                        ? 'Get Recovery Code'
                        : 'Update Password'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 border-t border-slate-800 pt-4 text-center text-sm text-slate-300">
            {mode === 'login' ? (
              <>
                Don&apos;t have an account yet?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-semibold text-sky-300 underline-offset-4 hover:text-sky-200 hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold text-sky-300 underline-offset-4 hover:text-sky-200 hover:underline"
                >
                  Back to Login
                </button>
              </>
            )}
          </div>
          </div>
        </section>
      </div>
    </main>
  );
}
