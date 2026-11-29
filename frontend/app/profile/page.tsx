'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  MdArrowBack,
  MdDeleteForever,
  MdLock,
  MdPerson,
  MdSave,
} from 'react-icons/md';
import Button from '@/app/components/atoms/Button';
import Card from '@/app/components/atoms/Card';
import TextInput from '@/app/components/atoms/TextInput';
import { TopNavbar } from '@/app/components/organisms/TopNavbar';
import { useAuth } from '@/hooks/useAuth';
import { formatDateTimeID } from '@/utils/formatters';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ProfilePage() {
  const { user, loading, isAuthenticated, updateProfile, deleteAccount } =
    useAuth();
  const router = useRouter();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [profileError, setProfileError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [loading, isAuthenticated, router]);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
    }
  }, [user]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[#FFF8F7]">
        <TopNavbar />
        <main className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-[#58413F] sm:px-8">
          Memuat profil operator...
        </main>
      </div>
    );
  }

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setProfileError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setProfileError('Nama minimal 2 karakter');
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setProfileError('Format email tidak valid');
      return;
    }
    if (trimmedName === user.name && trimmedEmail === user.email) {
      setProfileError('Belum ada perubahan');
      return;
    }

    setSavingProfile(true);
    const updated = await updateProfile({
      name: trimmedName,
      email: trimmedEmail,
    });
    setSavingProfile(false);
    if (updated) {
      setName(updated.name);
      setEmail(updated.email);
    }
  };

  const savePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordError(null);

    if (currentPassword.trim() === '') {
      setPasswordError('Password saat ini wajib diisi');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Password baru minimal 8 karakter');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi password baru tidak sama');
      return;
    }

    setSavingPassword(true);
    const updated = await updateProfile({
      current_password: currentPassword,
      new_password: newPassword,
    });
    setSavingPassword(false);
    if (updated) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  const removeAccount = async (event: React.FormEvent) => {
    event.preventDefault();
    setDeleteError(null);

    if (deletePassword.trim() === '') {
      setDeleteError('Masukkan password untuk konfirmasi');
      return;
    }
    if (!deleteConfirmed) {
      setDeleteError('Centang konfirmasi penghapusan terlebih dahulu');
      return;
    }

    setDeleting(true);
    const ok = await deleteAccount(deletePassword);
    setDeleting(false);
    if (!ok) {
      setDeletePassword('');
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF8F7]">
      <TopNavbar />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25px] text-[#8B716E]">
              Pengaturan Akun
            </p>
            <h2 className="font-display mt-1 text-[28px] font-normal leading-9 text-[#251918]">
              Profil Operator
            </h2>
            <p className="mt-1 text-xs text-[#58413F]">
              Terdaftar sejak {formatDateTimeID(user.created_at)}
            </p>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 self-start rounded-[12px] border border-[#DFBFBC] bg-white px-3.5 py-2 text-xs font-bold text-[#58413F] transition-colors hover:border-[#7E1117] hover:text-[#7E1117]"
          >
            <MdArrowBack className="text-base" />
            Kembali ke Workspace
          </Link>
        </div>

        <Card bgColor="elevated" className="w-full">
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="flex items-center gap-2 border-b border-[#DFBFBC]/60 pb-3">
              <MdPerson className="text-lg text-[#7E1117]" />
              <div>
                <h3 className="text-sm font-bold text-[#251918]">Data Profil</h3>
                <p className="text-xs text-[#58413F]">
                  Perbarui nama tampilan dan alamat email login operator.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextInput
                label="Nama"
                variant="outlined"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={savingProfile}
              />
              <TextInput
                label="Email"
                variant="outlined"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={savingProfile}
              />
            </div>

            {profileError && (
              <p className="text-xs text-[#BA1A1A]">{profileError}</p>
            )}

            <div className="flex justify-end pt-1">
              <Button
                type="submit"
                label={savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
                variant="contained"
                color="primary"
                prefix={<MdSave />}
                disabled={savingProfile}
                className="px-4 py-2 text-xs"
              />
            </div>
          </form>
        </Card>

        <Card bgColor="elevated" className="w-full">
          <form onSubmit={savePassword} className="space-y-4">
            <div className="flex items-center gap-2 border-b border-[#DFBFBC]/60 pb-3">
              <MdLock className="text-lg text-[#7E1117]" />
              <div>
                <h3 className="text-sm font-bold text-[#251918]">Ganti Password</h3>
                <p className="text-xs text-[#58413F]">
                  Password lama diverifikasi di server sebelum password baru disimpan.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <TextInput
                label="Password saat ini"
                variant="outlined"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                disabled={savingPassword}
              />
              <TextInput
                label="Password baru"
                variant="outlined"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={savingPassword}
              />
              <TextInput
                label="Ulangi password baru"
                variant="outlined"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={savingPassword}
              />
            </div>

            {passwordError && (
              <p className="text-xs text-[#BA1A1A]">{passwordError}</p>
            )}

            <div className="flex justify-end pt-1">
              <Button
                type="submit"
                label={savingPassword ? 'Menyimpan...' : 'Ganti Password'}
                variant="contained"
                color="secondary"
                prefix={<MdLock />}
                disabled={savingPassword}
                className="px-4 py-2 text-xs"
              />
            </div>
          </form>
        </Card>

        <form
          onSubmit={removeAccount}
          className="space-y-4 rounded-[20px] border border-[#BA1A1A]/30 bg-[#FFF0EF] p-6"
        >
          <div className="flex items-center gap-2">
            <MdDeleteForever className="text-lg text-[#BA1A1A]" />
            <h3 className="text-sm font-bold text-[#93000A]">Hapus Akun</h3>
          </div>
          <p className="text-xs leading-relaxed text-[#58413F]">
            Seluruh riwayat klasifikasi milik akun ini ikut terhapus permanen.
            Tindakan ini tidak bisa dibatalkan.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-end">
            <TextInput
              label="Password"
              variant="outlined"
              type="password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              disabled={deleting}
            />
            <label className="flex items-center gap-2 pb-3 text-xs font-medium text-[#58413F]">
              <input
                type="checkbox"
                checked={deleteConfirmed}
                onChange={(e) => setDeleteConfirmed(e.target.checked)}
                disabled={deleting}
                className="h-4 w-4 accent-[#BA1A1A]"
              />
              Saya mengerti dan ingin menghapus akun ini
            </label>
          </div>
          {deleteError && <p className="text-xs text-[#BA1A1A]">{deleteError}</p>}
          <div className="flex justify-end">
            <Button
              type="submit"
              label={deleting ? 'Menghapus...' : 'Hapus Akun'}
              variant="contained"
              color="primary"
              prefix={<MdDeleteForever />}
              disabled={deleting}
              className="bg-[#BA1A1A] px-4 py-2 text-xs enabled:hover:bg-[#93000A]"
            />
          </div>
        </form>
      </main>
    </div>
  );
}
