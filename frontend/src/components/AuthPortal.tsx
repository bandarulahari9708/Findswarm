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
  const [campusId, setCampusId] = useState('');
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
            campusId: campusId.trim() || undefined,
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
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-slate-800/90 bg-slate-900/80 shadow-2xl shadow-sky-950/30 backdrop-blur-xl md:grid-cols-12">
        {/* Left Branding Panel */}
        <div className="flex flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950/60 p-7 md:col-span-5 md:border-r md:border-slate-800/80">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-lg shadow-sky-500/25">
                <Radar className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-white">FindSwarm AI</h1>
                <p className="text-[11px] font-medium text-sky-400">
                  BESTIU Campus Detective
                </p>
              </div>
            </div>

            <h2 className="mt-7 text-xl font-bold leading-snug text-white">
              Autonomous 4-Agent Lost &amp; Found Verification
            </h2>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
              Sign in with your registered email and password to report belongings, run Gemini
              multimodal matching, and unlock your 4-digit handover PIN.
            </p>

            <div className="mt-6 space-y-2.5">
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-800/80 bg-slate-950/50 p-2.5">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                <div>
                  <p className="text-xs font-semibold text-slate-200">
                    Vision &amp; Cross-Modal Matching
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Automatic visual attribute indexing &amp; campus proximity scoring.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-800/80 bg-slate-950/50 p-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <p className="text-xs font-semibold text-slate-200">
                    Anti-Fraud Ownership Gate
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Hidden-clue quizzes protect all campus items before pickup PIN release.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-800/80 pt-4 text-[11px] text-slate-500">
            Persisted in Supabase Postgres • Instant Signup &amp; Recovery
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-7 md:col-span-7">
          {/* Mode Switcher Tabs */}
          <div className="mb-6 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'login'
                  ? 'bg-sky-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'signup'
                  ? 'bg-sky-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => switchMode('forgot')}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'forgot'
                  ? 'bg-sky-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Forgot Password
            </button>
          </div>

          <div className="mb-5">
            <h3 className="text-lg font-bold text-white">
              {mode === 'login'
                ? 'Sign in to FindSwarm AI'
                : mode === 'signup'
                  ? 'Create your account'
                  : 'Reset your password'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              {mode === 'login'
                ? 'Enter your email and password to open the FindSwarm AI dashboard.'
                : mode === 'signup'
                  ? 'Register with a valid email address and strong password — instant access, no email rate limits.'
                  : resetStep === 'request'
                    ? 'Enter your registered email to generate a 6-digit password recovery code.'
                    : 'Enter the 6-digit recovery code and choose a new password.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Full Name *
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Aarav Sharma"
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Campus Roll / ID
                  </label>
                  <input
                    type="text"
                    value={campusId}
                    onChange={(e) => setCampusId(e.target.value)}
                    placeholder="BESTIU-CSE-2026"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Email Address *
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            {mode === 'forgot' && resetStep === 'confirm' && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-300">
                    6-Digit Recovery Code *
                  </label>
                  {issuedCode && (
                    <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-300">
                      Code: {issuedCode}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="6-digit code"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 px-3 py-2 font-mono text-sm tracking-widest text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
            )}

            {(mode !== 'forgot' || resetStep === 'confirm') && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-300">
                    {mode === 'forgot' ? 'New Password *' : 'Password *'}
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-[11px] font-medium text-sky-400 hover:text-sky-300"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'login'
                        ? 'Enter your password'
                        : '8+ chars with uppercase, lowercase & number'
                    }
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 py-2 pl-9 pr-10 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            {(mode === 'signup' || (mode === 'forgot' && resetStep === 'confirm')) && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Confirm Password *
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 py-2.5 text-xs font-bold text-white shadow-lg shadow-sky-500/20 transition hover:from-sky-400 hover:to-indigo-500 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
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
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 border-t border-slate-800/80 pt-4 text-center text-xs text-slate-400">
            {mode === 'login' ? (
              <>
                Don&apos;t have an account yet?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-semibold text-sky-400 hover:text-sky-300"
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
                  className="font-semibold text-sky-400 hover:text-sky-300"
                >
                  Back to Login
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
