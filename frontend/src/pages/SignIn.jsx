import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { MessageCircle, Lock, Mail, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const SignIn = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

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
    <div className="min-h-screen w-full bg-[#eae6df] flex flex-col relative overflow-y-auto">
      {/* Classic WhatsApp Web top green banner */}
      <div className="h-52 w-full bg-wa-greenDark absolute top-0 left-0 right-0" />

      <div className="relative z-10 w-full max-w-5xl mx-auto px-4 py-8 flex-1 flex flex-col">
        {/* Brand header */}
        <div className="flex items-center gap-3 text-white mb-8">
          <div className="w-10 h-10 rounded-full bg-white/15 backdrop-blur flex items-center justify-center">
            <MessageCircle className="w-6 h-6 text-white" />
          </div>
          <span className="text-lg font-semibold tracking-wide">PULSECHAT</span>
        </div>

        {/* Auth Card */}
        <div className="bg-white rounded-xl shadow-lg border border-black/5 overflow-hidden grid grid-cols-1 md:grid-cols-12 my-auto">
          <div className="md:col-span-5 bg-[#f7f9fa] p-8 md:p-10 flex flex-col justify-between border-b md:border-b-0 md:border-r border-wa-border">
            <div>
              <h1 className="text-2xl font-semibold text-wa-text">Welcome back</h1>
              <p className="mt-3 text-sm text-wa-muted leading-relaxed">
                Real-time messaging, photos, videos, 24-hour statuses, and encrypted peer-to-peer
                voice &amp; video calls with people you mutually follow.
              </p>
            </div>
            <div className="mt-8 space-y-3 text-xs text-wa-muted">
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-wa-green" />
                <span>Mutual-follow privacy gate enforced on server &amp; socket</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-wa-green" />
                <span>Direct WebRTC voice &amp; video calling</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-wa-green" />
                <span>Auto-expiring 24-hour status stories</span>
              </div>
            </div>
          </div>

          <div className="md:col-span-7 p-8 md:p-10">
            <h2 className="text-xl font-semibold text-wa-text">Sign In</h2>
            <p className="text-sm text-wa-muted mt-1">Enter your account details to continue.</p>

            {error && (
              <div
                role="alert"
                className="mt-5 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="identifier" className="block text-sm font-medium text-wa-text mb-1.5">
                  Email or Username
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-wa-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com or username"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-300 text-sm text-wa-text placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-wa-green/40 focus:border-wa-green transition"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-wa-text mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-wa-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-gray-300 text-sm text-wa-text placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-wa-green/40 focus:border-wa-green transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-wa-muted hover:text-wa-text"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-wa-green hover:bg-wa-greenDark text-white font-medium text-sm transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <p className="mt-6 text-sm text-center text-wa-muted">
              Don&apos;t have an account?{' '}
              <Link to="/signup" className="font-semibold text-wa-greenDark hover:underline">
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
