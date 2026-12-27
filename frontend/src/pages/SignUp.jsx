import React, { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MessageCircle,
  User,
  AtSign,
  Mail,
  Lock,
  Camera,
  Eye,
  EyeOff,
  Loader2,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const SignUp = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const fileInputRef = useRef(null);

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Profile picture must be an image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Profile picture must be smaller than 5 MB.');
      return;
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    setError('');
  };

  const clearAvatar = () => {
    setAvatarFile(null);
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarPreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !username.trim() || !email.trim() || !password) {
      setError('Please fill in all required fields.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    const formData = new FormData();
    formData.append('name', name.trim());
    formData.append('username', username.trim().toLowerCase());
    formData.append('email', email.trim().toLowerCase());
    formData.append('password', password);
    if (avatarFile) formData.append('avatar', avatarFile);

    setSubmitting(true);
    try {
      await register(formData);
      try {
        sessionStorage.setItem('pulsechat_prompt_notif', '1');
      } catch (_e) {
        // ignore storage errors
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full app-shell-backdrop flex flex-col relative overflow-y-auto custom-scroll">
      <div className="dark:hidden h-52 w-full bg-[#008069] absolute top-0 left-0 right-0" />

      <div className="relative z-10 w-full max-w-2xl mx-auto px-4 py-6 sm:py-10 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-3 mb-6">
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

        <div className="bg-theme-surface/95 backdrop-blur rounded-2xl shadow-2xl border border-theme-borderStrong p-6 sm:p-9 my-auto">
          <h1 className="text-2xl font-semibold text-theme-text">Create your account</h1>
          <p className="text-sm text-theme-muted mt-1">
            Join PulseChat to discover people, create private groups, and chat in real time.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 px-4 py-3 rounded-xl bg-theme-danger/15 border border-theme-danger/40 text-sm text-theme-danger"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="flex items-center gap-4 pb-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-20 h-20 rounded-full bg-theme-input border-2 border-dashed border-theme-secondary hover:border-theme-accent flex items-center justify-center overflow-hidden transition group"
                  aria-label="Upload profile picture"
                >
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Profile preview" className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="w-6 h-6 text-theme-muted group-hover:text-theme-accent transition" />
                  )}
                </button>
                {avatarPreview && (
                  <button
                    type="button"
                    onClick={clearAvatar}
                    className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-theme-hover text-white flex items-center justify-center hover:bg-theme-danger transition"
                    aria-label="Remove profile picture"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </div>
              <div>
                <p className="text-sm font-medium text-theme-text">Profile picture (optional)</p>
                <p className="text-xs text-theme-muted mt-0.5">JPG, PNG, GIF or WEBP up to 5 MB</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-theme-text mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-theme-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-theme-input border border-theme-borderStrong text-base sm:text-sm text-theme-text placeholder:text-theme-muted/55 focus:outline-none focus:ring-2 focus:ring-theme-primary/50 focus:border-theme-primary"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="username" className="block text-sm font-medium text-theme-text mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <AtSign className="w-4 h-4 text-theme-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.replace(/\s+/g, '').toLowerCase())}
                    placeholder="alex_morgan"
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-theme-input border border-theme-borderStrong text-base sm:text-sm text-theme-text placeholder:text-theme-muted/55 focus:outline-none focus:ring-2 focus:ring-theme-primary/50 focus:border-theme-primary"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-theme-text mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-theme-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-theme-input border border-theme-borderStrong text-base sm:text-sm text-theme-text placeholder:text-theme-muted/55 focus:outline-none focus:ring-2 focus:ring-theme-primary/50 focus:border-theme-primary"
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
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-theme-input border border-theme-borderStrong text-base sm:text-sm text-theme-text placeholder:text-theme-muted/55 focus:outline-none focus:ring-2 focus:ring-theme-primary/50 focus:border-theme-primary"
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
              {submitting ? 'Creating account...' : 'Sign Up'}
            </button>
          </form>

          <p className="mt-6 text-sm text-center text-theme-muted">
            Already have an account?{' '}
            <Link to="/signin" className="font-semibold text-theme-accent hover:underline">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SignUp;
