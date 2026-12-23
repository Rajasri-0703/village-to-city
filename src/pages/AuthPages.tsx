import React, { useState, useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { PageId, User } from '../types';
import { apiFetch, setAuthToken } from '../lib/api';

interface AuthPagesProps {
  mode: 'login' | 'register' | 'forgot-password';
  onNavigate: (page: PageId) => void;
  onAuthSuccess: (user: User) => void;
}

export const AuthPages: React.FC<AuthPagesProps> = ({ mode, onNavigate, onAuthSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'seeker' | 'owner'>('seeker');
  const [originTown, setOriginTown] = useState('');
  const [preferredCity, setPreferredCity] = useState('Bengaluru');

  // Forgot / Reset password
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devResetHint, setDevResetHint] = useState<string | null>(null);

  // Admin first-run claim
  const [adminStatus, setAdminStatus] = useState<{ adminClaimed: boolean; envPasscodeConfigured: boolean }>({
    adminClaimed: true,
    envPasscodeConfigured: false,
  });
  const [showAdminClaim, setShowAdminClaim] = useState(false);
  const [adminPasscode, setAdminPasscode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ adminClaimed: boolean; envPasscodeConfigured: boolean }>('/api/auth/admin-status')
      .then(setAdminStatus)
      .catch(() => {});
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, fullName, phone, role, originTown, preferredCity }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/claim-admin', {
        method: 'POST',
        body: JSON.stringify({ email, fullName, password, passcode: adminPasscode }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin setup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiFetch<{ message: string; developmentResetToken?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMessage(res.message);
      if (res.developmentResetToken) {
        setDevResetHint(res.developmentResetToken);
        setResetToken(res.developmentResetToken);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      setMessage(res.message);
      setTimeout(() => onNavigate('login'), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 space-y-6">
      <div className="p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {showAdminClaim
              ? 'First-Run Admin Setup'
              : mode === 'login'
                ? 'Sign In to OoruToCity'
                : mode === 'register'
                  ? 'Create Your Account'
                  : 'Reset Your Password'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {showAdminClaim
              ? 'Claim the initial platform Administrator account with your own email and password.'
              : mode === 'login'
                ? 'Access saved homes, enquiries, roommates, and your Settlement Passport.'
                : mode === 'register'
                  ? 'Join as a House Seeker or House Owner.'
                  : 'Generate a password reset token and set a new password.'}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
        {message && (
          <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-xs text-teal-800 dark:text-teal-200">
            {message}
          </div>
        )}

        {showAdminClaim ? (
          <form onSubmit={handleClaimAdmin} className="space-y-3 text-sm">
            <input
              type="text"
              required
              placeholder="Administrator Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <input
              type="email"
              required
              placeholder="Administrator Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Password (min 8 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            {adminStatus.envPasscodeConfigured && (
              <input
                type="password"
                required
                placeholder="Server ADMIN_PASSCODE"
                value={adminPasscode}
                onChange={(e) => setAdminPasscode(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 font-semibold bg-slate-900 dark:bg-teal-600 text-white rounded-lg"
            >
              {loading ? 'Creating Admin...' : 'Claim Administrator Account'}
            </button>
            <button
              type="button"
              onClick={() => setShowAdminClaim(false)}
              className="w-full py-2 text-xs text-slate-500 underline"
            >
              Back to Standard Sign In
            </button>
          </form>
        ) : mode === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-3 text-sm">
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <input
              type="password"
              required
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 font-semibold bg-teal-600 text-white rounded-lg hover:bg-teal-500 disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
            <div className="flex items-center justify-between pt-2 text-xs">
              <button type="button" onClick={() => onNavigate('forgot-password')} className="text-slate-500 hover:underline">
                Forgot password?
              </button>
              <button type="button" onClick={() => onNavigate('register')} className="font-semibold text-teal-700 dark:text-teal-400 hover:underline">
                Create account
              </button>
            </div>
          </form>
        ) : mode === 'register' ? (
          <form onSubmit={handleRegister} className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setRole('seeker')}
                className={`py-2 text-xs font-semibold rounded-md ${
                  role === 'seeker' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                House Seeker
              </button>
              <button
                type="button"
                onClick={() => setRole('owner')}
                className={`py-2 text-xs font-semibold rounded-md ${
                  role === 'owner' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                House Owner
              </button>
            </div>

            <input
              type="text"
              required
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <input
              type="tel"
              placeholder="Mobile Number (e.g. +91 98...)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password (min 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            {role === 'seeker' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Origin Town / Village"
                  value={originTown}
                  onChange={(e) => setOriginTown(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Target City"
                  value={preferredCity}
                  onChange={(e) => setPreferredCity(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 font-semibold bg-teal-600 text-white rounded-lg hover:bg-teal-500 disabled:opacity-50"
            >
              {loading ? 'Creating Account...' : `Register as ${role === 'owner' ? 'House Owner' : 'House Seeker'}`}
            </button>
            <p className="text-center text-xs text-slate-500 pt-1">
              Already have an account?{' '}
              <button type="button" onClick={() => onNavigate('login')} className="font-semibold text-teal-700 dark:text-teal-400 hover:underline">
                Sign In
              </button>
            </p>
          </form>
        ) : (
          <div className="space-y-4 text-sm">
            <form onSubmit={handleForgotPassword} className="space-y-3">
              <input
                type="email"
                required
                placeholder="Enter your registered email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <button type="submit" disabled={loading} className="w-full py-2.5 font-semibold bg-slate-900 dark:bg-teal-600 text-white rounded-lg">
                Request Reset Token
              </button>
            </form>

            {devResetHint && (
              <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono-nums break-all">
                Development Reset Token: {devResetHint}
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <input
                type="text"
                required
                placeholder="Reset Token"
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="New Password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <button type="submit" disabled={loading} className="w-full py-2.5 font-semibold bg-teal-600 text-white rounded-lg">
                Update Password
              </button>
            </form>

            <button type="button" onClick={() => onNavigate('login')} className="text-xs text-slate-500 underline">
              Back to Sign In
            </button>
          </div>
        )}
      </div>

      {!adminStatus.adminClaimed && !showAdminClaim && (
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <ShieldCheck className="h-4 w-4 text-teal-600 shrink-0" />
            <span>No Administrator has been claimed yet.</span>
          </div>
          <button
            type="button"
            onClick={() => setShowAdminClaim(true)}
            className="font-semibold text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
          >
            Setup Admin
          </button>
        </div>
      )}
    </div>
  );
};
