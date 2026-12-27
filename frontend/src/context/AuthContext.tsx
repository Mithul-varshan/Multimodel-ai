import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    track: string;
    role?: 'student' | 'admin';
  }) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('skillverse_token'));
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem('skillverse_user');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(!!localStorage.getItem('skillverse_token'));

  useEffect(() => {
    let active = true;
    async function verify() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get<User>('/api/auth/me');
        if (active) {
          setUser(res.data);
          localStorage.setItem('skillverse_user', JSON.stringify(res.data));
        }
      } catch {
        if (active) {
          setToken(null);
          setUser(null);
          localStorage.removeItem('skillverse_token');
          localStorage.removeItem('skillverse_user');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    verify();
    return () => {
      active = false;
    };
  }, [token]);

  const login = async (email: string, password: string) => {
    const res = await api.post<{ access_token: string; user: User }>('/api/auth/login', {
      email,
      password,
    });
    localStorage.setItem('skillverse_token', res.data.access_token);
    localStorage.setItem('skillverse_user', JSON.stringify(res.data.user));
    setToken(res.data.access_token);
    setUser(res.data.user);
  };

  const register = async (payload: {
    full_name: string;
    email: string;
    password: string;
    track: string;
    role?: 'student' | 'admin';
  }) => {
    const res = await api.post<{ access_token: string; user: User }>('/api/auth/register', payload);
    localStorage.setItem('skillverse_token', res.data.access_token);
    localStorage.setItem('skillverse_user', JSON.stringify(res.data.user));
    setToken(res.data.access_token);
    setUser(res.data.user);
  };

  const logout = () => {
    localStorage.removeItem('skillverse_token');
    localStorage.removeItem('skillverse_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
