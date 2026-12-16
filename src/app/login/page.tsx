'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail, ShieldCheck, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { AppDataStore, DEMO_PROFILES, getKecamatanProfiles } from '@/lib/store';
import { isSupabaseConfigured, createClient } from '@/lib/supabase/client';
import {
  AdminKecamatanJenjangScope,
  getAdminKecamatanScopeLabel,
  normalizeAdminKecamatanScope,
  normalizeRole,
  UserProfile,
} from '@/lib/types';

type LoginRole = 'admin_dinas' | 'admin_kecamatan' | 'operator_sekolah';
type SelectedKecScope = 'auto' | AdminKecamatanJenjangScope;

function findLocalManagedUser(email: string): Partial<UserProfile> | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = localStorage.getItem('boyolali_users_list');
    if (!raw) return undefined;
    const list = JSON.parse(raw) as UserProfile[];
    return list.find((u) => u.email?.trim().toLowerCase() === email);
  } catch {
    return undefined;
  }
}

export default function LoginPage() {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<LoginRole>('admin_dinas');
  const [selectedKecScope, setSelectedKecScope] =
    useState<SelectedKecScope>('auto');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleManualLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password.trim()) {
      setErrorMsg('Alamat email dan kata sandi wajib diisi secara manual.');
      return;
    }

    setLoading(true);
    try {
      const kecProfiles = getKecamatanProfiles();
      const matchedKecProfile = kecProfiles[cleanEmail];

      if (isSupabaseConfigured()) {
        const supabase = createClient();
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error || !data.user) {
          setErrorMsg('Email atau kata sandi tidak valid.');
          setLoading(false);
          return;
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select(`
            *,
            kecamatan:kecamatan_id (nama),
            lembaga:lembaga_id (nama)
          `)
          .eq('id', data.user.id)
          .maybeSingle();

        const meta = data.user.user_metadata || {};
        const localSaved = findLocalManagedUser(cleanEmail);

        const resolvedRole = normalizeRole(
          profile?.role ||
          meta.role ||
          localSaved?.role ||
          matchedKecProfile?.role ||
          'operator_sekolah'
        );

        if (
          profile?.aktif === false ||
          meta.aktif === false ||
          localSaved?.aktif === false
        ) {
          await supabase.auth.signOut();
          setErrorMsg('Akun Anda sedang dinonaktifkan oleh Admin Dinas.');
          setLoading(false);
          return;
        }

        if (resolvedRole !== selectedRole) {
          await supabase.auth.signOut();
          setErrorMsg('Peran yang dipilih tidak sesuai dengan hak akses akun ini.');
          setLoading(false);
          return;
        }

        const rawProfileScope = (
          profile as Record<string, unknown> | null
        )?.jenjang_scope;
        const resolvedJenjangScope =
          resolvedRole === 'admin_kecamatan'
            ? normalizeAdminKecamatanScope(
                rawProfileScope ??
                  meta.jenjang_scope ??
                  localSaved?.jenjang_scope ??
                  matchedKecProfile?.jenjang_scope
              )
            : null;

        if (resolvedRole === 'admin_kecamatan' && selectedKecScope !== 'auto') {
          if (resolvedJenjangScope !== selectedKecScope) {
            await supabase.auth.signOut();
            const actualLabel = getAdminKecamatanScopeLabel(resolvedJenjangScope);
            const expectedLabel = getAdminKecamatanScopeLabel(selectedKecScope);
            setErrorMsg(
              actualLabel
                ? `Akun ini terikat pada kelompok naungan ${actualLabel}, bukan ${expectedLabel}.`
                : `Akun kecamatan ini belum memiliki kelompok naungan khusus. Pilih "Otomatis Sesuai Akun Terdaftar" untuk masuk.`
            );
            setLoading(false);
            return;
          }
        }

        const resolvedNama =
          profile?.nama ||
          meta.nama ||
          localSaved?.nama ||
          matchedKecProfile?.nama ||
          cleanEmail;

        const resolvedKecId: string | null =
          (profile?.kecamatan_id ??
            meta.kecamatan_id ??
            localSaved?.kecamatan_id ??
            matchedKecProfile?.kecamatan_id) ??
          null;

        const resolvedKecNama: string | null =
          (profile?.kecamatan?.nama ??
            profile?.kecamatan_nama ??
            meta.kecamatan_nama ??
            localSaved?.kecamatan_nama ??
            matchedKecProfile?.kecamatan_nama) ??
          null;

        const resolvedLemId: string | null =
          (profile?.lembaga_id ?? meta.lembaga_id ?? localSaved?.lembaga_id) ??
          null;

        const resolvedLemNama: string | null =
          (profile?.lembaga?.nama ??
            profile?.lembaga_nama ??
            meta.lembaga_nama ??
            localSaved?.lembaga_nama) ??
          null;

        await AppDataStore.syncFromSupabase();

        const initialUser: UserProfile = {
          id: data.user.id,
          email: data.user.email || cleanEmail,
          nama: resolvedNama,
          role: resolvedRole,
          kecamatan_id: resolvedKecId,
          kecamatan_nama: resolvedKecNama,
          lembaga_id: resolvedLemId,
          lembaga_nama: resolvedLemNama,
          jenjang_scope: resolvedJenjangScope,
        };

        const finalUser = await AppDataStore.ensureOperatorLembaga(initialUser);
        await AppDataStore.setCurrentUser(finalUser, true);
        await AppDataStore.syncFromSupabase(true);
        router.push('/dashboard');
        return;
      }

      const localSaved = findLocalManagedUser(cleanEmail);
      const matchedProfile =
        Object.values(DEMO_PROFILES).find(
          (p) =>
            p.email.toLowerCase() === cleanEmail &&
            normalizeRole(p.role) === selectedRole
        ) ||
        (matchedKecProfile && normalizeRole(matchedKecProfile.role) === selectedRole
          ? matchedKecProfile
          : undefined) ||
        (localSaved &&
        localSaved.id &&
        localSaved.nama &&
        localSaved.email &&
        localSaved.role &&
        normalizeRole(localSaved.role) === selectedRole
          ? (localSaved as UserProfile)
          : undefined);

      if (!matchedProfile) {
        setErrorMsg('Akun tidak ditemukan atau peran tidak sesuai dengan email yang dimasukkan.');
        setLoading(false);
        return;
      }

      const demoScope =
        selectedRole === 'admin_kecamatan'
          ? normalizeAdminKecamatanScope(matchedProfile.jenjang_scope)
          : null;
      if (selectedRole === 'admin_kecamatan' && selectedKecScope !== 'auto') {
        if (demoScope !== selectedKecScope) {
          const actualLabel = getAdminKecamatanScopeLabel(demoScope);
          const expectedLabel = getAdminKecamatanScopeLabel(selectedKecScope);
          setErrorMsg(
            actualLabel
              ? `Akun ini terikat pada kelompok naungan ${actualLabel}, bukan ${expectedLabel}.`
              : `Akun kecamatan ini belum memiliki kelompok naungan khusus. Pilih "Otomatis Sesuai Akun Terdaftar" untuk masuk.`
          );
          setLoading(false);
          return;
        }
      }

      await AppDataStore.setCurrentUser(
        {
          ...matchedProfile,
          role: selectedRole,
          jenjang_scope: demoScope,
        },
        true
      );
      await AppDataStore.syncFromSupabase();
      router.push('/dashboard');
    } catch {
      setErrorMsg('Terjadi kesalahan saat memproses login.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex flex-col items-center justify-center p-4">
      <div className="text-center text-white mb-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-blue-200 text-xs font-semibold mb-2">
          <ShieldCheck className="w-4 h-4" />
          SIM-PAUDNI BOYOLALI
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
          DINAS PENDIDIKAN DAN KEBUDAYAAN KAB. BOYOLALI
        </h1>
        <p className="text-xs text-blue-200/80 mt-1">
          Sistem Informasi Data Lembaga &amp; Peserta Didik TK, KB, SPS, dan TPA
        </p>
      </div>

      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 sm:p-7">
        <form onSubmit={handleManualLogin} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Pilih Peran Pengguna (Role) *
            </label>
            <select
              value={selectedRole}
              onChange={(e) => {
                const next = e.target.value as LoginRole;
                setSelectedRole(next);
                if (next !== 'admin_kecamatan') {
                  setSelectedKecScope('auto');
                }
              }}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800 font-medium focus:ring-1 focus:ring-blue-600 outline-none"
            >
              <option value="admin_dinas">Admin Dinas</option>
              <option value="admin_kecamatan">
                Admin Kecamatan (TK / Gabungan KB, SPS, TPA)
              </option>
              <option value="operator_sekolah">Operator Sekolah</option>
            </select>
          </div>

          {selectedRole === 'admin_kecamatan' && (
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-2">
              <label className="block font-semibold text-slate-700">
                Kelompok Naungan Kecamatan
              </label>
              <select
                value={selectedKecScope}
                onChange={(e) =>
                  setSelectedKecScope(e.target.value as SelectedKecScope)
                }
                className="w-full border border-amber-300 rounded-lg px-3 py-2 bg-white text-slate-800 font-medium focus:ring-1 focus:ring-amber-500 outline-none"
              >
                <option value="auto">Otomatis Sesuai Akun Terdaftar</option>
                <option value="tk">TK Saja (Khusus Jenjang TK)</option>
                <option value="kb_sps_tpa">Gabungan KB, SPS, dan TPA</option>
              </select>
              <p className="text-[11px] text-amber-900/90 leading-relaxed">
                Admin kecamatan dibagi 2 kelompok: khusus <strong>TK</strong> dan
                gabungan <strong>KB, SPS, TPA</strong>. Pilih otomatis atau sesuaikan
                dengan naungan akun kecamatan Anda.
              </p>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Alamat Email Akun *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Masukkan email sesuai peran"
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:ring-1 focus:ring-blue-600 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Kata Sandi (Password) *
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full pl-9 pr-9 py-2 border border-slate-300 rounded-lg text-slate-800 focus:ring-1 focus:ring-blue-600 outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 focus:outline-none"
                tabIndex={-1}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={loading}
            className="w-full justify-center mt-2"
          >
            {loading ? 'Memverifikasi Akun...' : 'Masuk ke Sistem →'}
          </Button>
        </form>
      </div>
    </div>
  );
}