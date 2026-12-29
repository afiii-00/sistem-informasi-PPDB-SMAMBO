import React, { createContext, useContext, useEffect, useState } from 'react';
import { mockDb } from '../../mocks/mockDb';
import { env } from '../../lib/env';
import { apiRequest, getApiToken, setApiToken } from '../../lib/apiClient';
import { dispatchLatestMockWhatsApp } from '../../lib/whatsappRelay';

const AuthContext = createContext(null);
const STORAGE_KEY = 'spmb_auth_session';

function readMockSession() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    if (parsed.role === 'applicant' && parsed.registrationNumber) {
      const fresh = mockDb.getApplicantById(parsed.registrationNumber);
      if (fresh) return { ...parsed, name: fresh.name, status: fresh.status, phone: fresh.phone };
    }
    return parsed;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (env.USE_MOCK ? readMockSession() : null));
  const [isLoading, setIsLoading] = useState(!env.USE_MOCK);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (env.USE_MOCK) {
      setIsLoading(false);
      return undefined;
    }

    let active = true;
    const token = getApiToken();
    if (!token) {
      setIsLoading(false);
      return undefined;
    }

    apiRequest('/auth/me')
      .then((res) => {
        if (active) {
          setUser(res.data);
          setAuthError('');
        }
      })
      .catch(() => {
        if (active) {
          setApiToken('');
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = async (role, identifier, password, extra = {}) => {
    setIsLoading(true);
    setAuthError('');
    try {
      if (!env.USE_MOCK) {
        const res = await apiRequest('/auth/login', {
          method: 'POST',
          body: { role, identifier: identifier.trim(), password },
        });
        setApiToken(res.data.token);
        setUser(res.data.user);
        return res.data.user;
      }

      if (role === 'admin') {
        const adminUser = {
          id: 'adm_01',
          name: 'Panitia SPMB SMAMBO',
          email: identifier || 'panitia@smambo.sch.id',
          role: 'admin',
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(adminUser));
        setUser(adminUser);
        return adminUser;
      }

      let applicant = mockDb.getApplicantByEmail(identifier);
      if (!applicant) {
        const all = mockDb.getApplicants();
        applicant = all.find((candidate) => candidate.phone === identifier || candidate.id.toLowerCase() === identifier.toLowerCase());
      }
      if (!applicant) {
        applicant = mockDb.createApplicant({
          name: extra.name || 'Calon Siswa Baru',
          email: identifier.includes('@') ? identifier : `${identifier}@demo.id`,
          phone: identifier.includes('@') ? (extra.phone || '081234567890') : identifier,
        });
      }

      const appUser = {
        id: applicant.id,
        name: applicant.name,
        email: applicant.email,
        phone: applicant.phone,
        role: 'applicant',
        registrationNumber: applicant.id,
        status: applicant.status,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appUser));
      setUser(appUser);
      return appUser;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (name, email, phone, password) => {
    setIsLoading(true);
    setAuthError('');
    try {
      if (!env.USE_MOCK) {
        const res = await apiRequest('/auth/register', {
          method: 'POST',
          body: { name, email, phone, password },
        });
        setApiToken(res.data.token);
        setUser(res.data.user);
        return res.data.user;
      }

      const newApplicant = mockDb.createApplicant({ name, email, phone });
      await dispatchLatestMockWhatsApp(mockDb);
      const appUser = {
        id: newApplicant.id,
        name: newApplicant.name,
        email: newApplicant.email,
        phone: newApplicant.phone,
        role: 'applicant',
        registrationNumber: newApplicant.id,
        status: newApplicant.status,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appUser));
      setUser(appUser);
      return appUser;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setApiToken('');
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
  };

  const refreshUser = async () => {
    if (!user) return;
    if (env.USE_MOCK && user.registrationNumber) {
      const fresh = mockDb.getApplicantById(user.registrationNumber);
      if (fresh) {
        const updated = { ...user, name: fresh.name, status: fresh.status, phone: fresh.phone };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        setUser(updated);
      }
      return;
    }
    if (!env.USE_MOCK) {
      const res = await apiRequest('/auth/me');
      setUser(res.data);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      role: user?.role,
      login,
      register,
      logout,
      refreshUser,
      isLoading,
      authError,
      useMock: env.USE_MOCK,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
