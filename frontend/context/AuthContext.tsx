'use client';

import React, { createContext, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { showToast } from '@/app/components/atoms/toast';
import { UpdateProfilePayload } from '@/model/Auth';
import { User } from '@/model/User';
import { AuthService } from '@/services/api/auth.service';
import { getErrorMessage } from '@/utils/handleError';

interface AuthContextProps {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User | null>;
  register: (name: string, email: string, password: string) => Promise<User | null>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<User | null>;
  deleteAccount: (password: string) => Promise<boolean>;
}

export const AuthContext = createContext<AuthContextProps>({
  user: null,
  loading: true,
  isAuthenticated: false,
  login: async () => null,
  register: async () => null,
  logout: async () => {},
  refreshUser: async () => null,
  updateProfile: async () => null,
  deleteAccount: async () => false,
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const router = useRouter();

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const currentUser = await AuthService.me();
      setUser(currentUser);
      return currentUser;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    AuthService.me()
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<User | null> => {
      try {
        const loggedInUser = await AuthService.login(email, password);
        setUser(loggedInUser);
        showToast(`Selamat datang, ${loggedInUser.name}`, 'success');
        router.push('/');
        return loggedInUser;
      } catch (error) {
        const message = getErrorMessage(error);
        showToast(message, 'error');
        return null;
      }
    },
    [router]
  );

  const register = useCallback(
    async (name: string, email: string, password: string): Promise<User | null> => {
      try {
        const registeredUser = await AuthService.register({ name, email, password });
        setUser(registeredUser);
        showToast(`Akun ${registeredUser.name} berhasil didaftarkan`, 'success');
        router.push('/');
        return registeredUser;
      } catch (error) {
        const message = getErrorMessage(error);
        showToast(message, 'error');
        return null;
      }
    },
    [router]
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await AuthService.logout();
    } catch {
      // Abaikan jika sesi sudah kedaluwarsa di server
    } finally {
      setUser(null);
      showToast('Sesi operator berakhir', 'info');
      router.push('/login');
    }
  }, [router]);

  const updateProfile = useCallback(
    async (payload: UpdateProfilePayload): Promise<User | null> => {
      try {
        const updated = await AuthService.updateProfile(payload);
        setUser(updated);
        showToast('Profil berhasil diperbarui', 'success');
        return updated;
      } catch (error) {
        showToast(getErrorMessage(error), 'error');
        return null;
      }
    },
    []
  );

  const deleteAccount = useCallback(
    async (password: string): Promise<boolean> => {
      try {
        await AuthService.deleteAccount(password);
        setUser(null);
        showToast('Akun berhasil dihapus', 'success');
        router.push('/login');
        return true;
      } catch (error) {
        showToast(getErrorMessage(error), 'error');
        return false;
      }
    },
    [router]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshUser,
        updateProfile,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
