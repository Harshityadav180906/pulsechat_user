import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../api/client';

const AuthContext = createContext(null);

const TOKEN_KEY = 'pulsechat_token';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '');
  const [followPolicy, setFollowPolicy] = useState('mutual');
  const [loading, setLoading] = useState(true);

  const persistSession = useCallback((nextToken, nextUser, policy = 'mutual') => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    setToken(nextToken);
    setUser(nextUser);
    setFollowPolicy(policy);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken('');
    setUser(null);
  }, []);

  // Validate stored JWT on initial mount
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      if (!token) {
        if (active) setLoading(false);
        return;
      }
      try {
        const { data } = await authAPI.me();
        if (active) {
          setUser(data.user);
          if (data.followPolicy) setFollowPolicy(data.followPolicy);
        }
      } catch (_err) {
        if (active) {
          localStorage.removeItem(TOKEN_KEY);
          setToken('');
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    bootstrap();
    return () => {
      active = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const login = useCallback(
    async (identifier, password) => {
      const { data } = await authAPI.login({ identifier, password });
      persistSession(data.token, data.user, data.followPolicy || 'mutual');
      return data.user;
    },
    [persistSession]
  );

  const register = useCallback(
    async (formData) => {
      const { data } = await authAPI.register(formData);
      persistSession(data.token, data.user, data.followPolicy || 'mutual');
      return data.user;
    },
    [persistSession]
  );

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const { data } = await authAPI.me();
      setUser(data.user);
      if (data.followPolicy) setFollowPolicy(data.followPolicy);
    } catch (_err) {
      // ignore transient refresh failure
    }
  }, [token]);

  const gateMessage =
    followPolicy === 'mutual'
      ? 'Follow each other to send messages or call'
      : 'Follow this user to send messages or call';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        followPolicy,
        gateMessage,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
