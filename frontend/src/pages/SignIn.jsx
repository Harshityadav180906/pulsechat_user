import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { MessageCircle, Lock, Mail, Eye, EyeOff, Loader2, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const SignIn = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from?.pathname || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Please enter your email (or username) and password.');
      return;
    }
    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full app-shell-backdrop flex flex-col relative overflow-y-auto custom-scroll">
      <div className="dark:hidden h-52 w-full bg-[#008069] absolute top-0 left-0 right-0" />

      <div className="relative z-10 w-full max-w-5xl mx-auto px-4 py-6 sm:py-10 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-3 mb-6 sm:mb-8">
          <div className="flex items-center gap-3 text-white">
            <div className="w-10 h-10 rounded-xl bg-white/15 dark:bg-theme-primary flex items-center justify-center shadow-lg">
              <MessageCircle className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-bold tracking-wide">PULSECHAT</span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2.5 rounded-full bg-white/15 dark:bg-theme-surface border border-white/20 dark:border-theme-borderStrong text-white dark:text-theme-accent hover:bg-white/25 dark:hover:bg-theme-hover transition"
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="bg-theme-surface/95 backdrop-blur rounded-2xl shadow-2xl border border-theme-borderStrong overflow-hidden grid grid-cols-1 md:grid-cols-12 my-auto">
          <div className="md:col-span-5 bg-theme-header p-6 sm:p-10 flex flex-col justify-between border-b md:border-b-0 md:border-r border-theme-border">
            <div>
              <h1 className="text-2xl font-semibold text-theme-text">Welcome back</h1>
              <p className="mt-3 text-sm text-theme-muted leading-relaxed">
                Real-time 1-on-1 &amp; private group messaging, photos, videos, 24-hour statuses,
                and peer-to-peer WebRTC voice &amp; video calls.
              </p>
            </div>
            <div className="mt-6 sm:mt-8 space-y-3 text-xs text-theme-muted">
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-theme-accent shrink-0" />
                <span>Mutual-follow privacy gate on server &amp; socket</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-theme-primary shrink-0" />
                <span>Private groups visible only to members</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-theme-secondary shrink-0" />
                <span>Auto-expiring 24-hour status stories</span>
              </div>
            </div>
          </div>

          <div className="md:col-span-7 p-6 sm:p-10">
            <h2 className="text-xl font-semibold text-theme-text">Sign In</h2>
            <p className="text-sm text-theme-muted mt-1">Enter your account details to continue.</p>

            {error && (
              <div
                role="alert"
                className="mt-5 px-4 py-3 rounded-xl bg-theme-danger/15 border border-theme-danger/40 text-sm text-theme-danger"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="identifier" className="block text-sm font-medium text-theme-text mb-1.5">
                  Email or Username
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-theme-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com or username"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-theme-input border border-theme-borderStrong text-base sm:text-sm text-theme-text placeholder:text-theme-muted/55 focus:outline-none focus:ring-2 focus:ring-theme-primary/50 focus:border-theme-primary transition"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-theme-text mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-theme-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-theme-input border border-theme-borderStrong text-base sm:text-sm text-theme-text placeholder:text-theme-muted/55 focus:outline-none focus:ring-2 focus:ring-theme-primary/50 focus:border-theme-primary transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-theme-muted hover:text-theme-text"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-xl bg-theme-primary hover:bg-theme-primaryHover text-white font-semibold text-sm transition disabled:opacity-60 flex items-center justify-center gap-2 shadow-lg"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <p className="mt-6 text-sm text-center text-theme-muted">
              Don&apos;t have an account?{' '}
              <Link to="/signup" className="font-semibold text-theme-accent hover:underline">
                Create one
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignIn;
