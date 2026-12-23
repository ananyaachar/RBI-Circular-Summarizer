import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AUTH_EXPIRED_EVENT } from '../services/api';

const AuthContext = createContext(null);

async function parseJsonSafe(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);   // { username, name, role } or null
  const [loading, setLoading] = useState(true);   // true while checking /api/auth/me

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
      const data = await parseJsonSafe(res);
      setUser(
        res.ok && data && data.authenticated
          ? { username: data.username, name: data.name, role: data.role || 'user' }
          : null
      );
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  // Clear session state automatically whenever any API call returns 401
  useEffect(() => {
    function handleAuthExpired() {
      setUser(null);
    }
    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
  }, []);

  async function login(username, password) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok) {
      throw new Error((data && data.error) || `Login failed (HTTP ${res.status})`);
    }
    if (!data || !data.username) {
      throw new Error('Unexpected login response from server.');
    }
    setUser({ username: data.username, name: data.name, role: data.role || 'user' });
    return data;
  }

  async function register(name, username, password) {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, username, password }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok) {
      throw new Error((data && data.error) || `Registration failed (HTTP ${res.status})`);
    }
    if (!data || !data.username) {
      throw new Error('Unexpected registration response from server.');
    }
    setUser({ username: data.username, name: data.name, role: data.role || 'user' });
    return data;
  }

  async function logout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    } finally {
      setUser(null);
    }
  }

  const isAdmin = user?.role === 'admin';

  return (
    <AuthContext.Provider value={{ user, isAdmin, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
