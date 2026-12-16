'use client';

import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  KeyRound,
  CheckCircle2,
  ShieldAlert,
  RotateCcw,
  Copy,
  Check,
  Trash2,
  Eye,
  EyeOff,
  Download,
  Printer,
  Pencil,
  UploadCloud,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ImportResultModal } from '@/components/ui/ImportResultModal';
import {
  UserImportModal,
  ImportedUserRecord,
} from '@/components/pengguna/UserImportModal';
import {
  TablePaginationControls,
  TableRowLimitBar,
} from '@/components/ui/TablePaginationControls';
import { exportTableToExcel } from '@/lib/excel';
import { AppDataStore, getKecamatanProfiles } from '@/lib/store';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import {
  UserProfile,
  Kecamatan,
  Lembaga,
  Jenjang,
  AdminKecamatanJenjangScope,
  BulkImportResult,
  normalizeRole,
  normalizeAdminKecamatanScope,
  getAdminKecamatanScopeLabel,
} from '@/lib/types';
import { formatDateIndo } from '@/lib/utils';

const DEFAULT_PASSWORD = '123456';
const DELETED_USERS_STORAGE_KEY = 'boyolali_deleted_users';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ManagedUser extends UserProfile {
  password?: string;
  password_status?: 'default' | 'changed';
}

const INITIAL_MANAGED_USERS: ManagedUser[] = [
  {
    id: 'usr-admin',
    nama: 'Admin Dinas PAUDNI',
    email: 'admin.dinas@boyolali.go.id',
    role: 'admin_dinas',
    password: DEFAULT_PASSWORD,
    password_status: 'default',
    created_at: '2026-11-01T08:00:00Z',
  },
  {
    id: 'usr-kec-boyolali',
    nama: 'Petugas Korwil Kec. Boyolali',
    email: 'kec.boyolali@boyolali.go.id',
    role: 'admin_kecamatan',
    kecamatan_id: 'kec-boyolali',
    kecamatan_nama: 'Boyolali',
    password: DEFAULT_PASSWORD,
    password_status: 'default',
    created_at: '2026-11-02T09:00:00Z',
  },
  {
    id: 'usr-kec-mojosongo',
    nama: 'Petugas Korwil Kec. Mojosongo',
    email: 'kec.mojosongo@boyolali.go.id',
    role: 'admin_kecamatan',
    kecamatan_id: 'kec-mojosongo',
    kecamatan_nama: 'Mojosongo',
    password: DEFAULT_PASSWORD,
    password_status: 'default',
    created_at: '2026-11-02T09:30:00Z',
  },
  {
    id: 'usr-lem-1',
    nama: 'Operator TK Negeri Pembina',
    email: 'tk.pembina@boyolali.go.id',
    role: 'operator_sekolah',
    kecamatan_id: 'kec-boyolali',
    kecamatan_nama: 'Boyolali',
    lembaga_id: 'lem-1',
    lembaga_nama: 'TK Negeri Pembina Boyolali',
    password: DEFAULT_PASSWORD,
    password_status: 'default',
    created_at: '2026-11-03T10:00:00Z',
  },
  {
    id: 'usr-lem-2',
    nama: 'Operator KB Permata Hati',
    email: 'kb.permata@boyolali.go.id',
    role: 'operator_sekolah',
    kecamatan_id: 'kec-mojosongo',
    kecamatan_nama: 'Mojosongo',
    lembaga_id: 'lem-2',
    lembaga_nama: 'KB Permata Hati Mojosongo',
    password: DEFAULT_PASSWORD,
    password_status: 'default',
    created_at: '2026-11-03T11:00:00Z',
  },
];

function getDeletedKeys(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(DELETED_USERS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed
        .map((item) => String(item || '').trim().toLowerCase())
        .filter(Boolean)
    );
  } catch {
    return new Set();
  }
}

function addDeletedKeys(keys: string[]): void {
  if (typeof window === 'undefined') return;
  const current = getDeletedKeys();
  for (const k of keys) {
    const clean = String(k || '').trim().toLowerCase();
    if (clean) current.add(clean);
  }
  localStorage.setItem(DELETED_USERS_STORAGE_KEY, JSON.stringify(Array.from(current)));
}

function clearDeletedKeys(keys: string[]): void {
  if (typeof window === 'undefined') return;
  const current = getDeletedKeys();
  for (const k of keys) {
    current.delete(String(k || '').trim().toLowerCase());
  }
  localStorage.setItem(DELETED_USERS_STORAGE_KEY, JSON.stringify(Array.from(current)));
}

function isUserDeleted(user: ManagedUser, deletedSet: Set<string>): boolean {
  const idKey = String(user.id || '').trim().toLowerCase();
  const emailKey = String(user.email || '').trim().toLowerCase();
  return Boolean(
    (idKey && deletedSet.has(idKey)) || (emailKey && deletedSet.has(emailKey))
  );
}

function mergeKecamatanUsers(
  baseList: ManagedUser[],
  deletedSet: Set<string>
): ManagedUser[] {
  const kecMap = getKecamatanProfiles();
  const kecUsers: ManagedUser[] = Object.values(kecMap).map((kp) => ({
    ...kp,
    password: DEFAULT_PASSWORD,
    password_status: 'default',
    created_at: kp.created_at || new Date().toISOString(),
  }));

  const byEmail = new Map<string, ManagedUser>();
  for (const item of baseList) {
    if (item.email && !isUserDeleted(item, deletedSet)) {
      byEmail.set(item.email.trim().toLowerCase(), item);
    }
  }

  for (const ku of kecUsers) {
    if (isUserDeleted(ku, deletedSet)) continue;
    const key = ku.email.trim().toLowerCase();
    const existing = byEmail.get(key);
    if (existing) {
      byEmail.set(key, {
        ...ku,
        ...existing,
        role: existing.role || ku.role,
        kecamatan_id: existing.kecamatan_id ?? ku.kecamatan_id,
        kecamatan_nama: existing.kecamatan_nama ?? ku.kecamatan_nama,
        jenjang_scope: existing.jenjang_scope ?? ku.jenjang_scope ?? null,
        password: existing.password || DEFAULT_PASSWORD,
        password_status: existing.password_status || 'default',
      });
    } else {
      byEmail.set(key, ku);
    }
  }

  return Array.from(byEmail.values());
}

type CreatableRole = 'admin_kecamatan' | 'operator_sekolah';

export default function PenggunaPage() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [usersList, setUsersList] = useState<ManagedUser[]>([]);
  const [kecamatanList, setKecamatanList] = useState<Kecamatan[]>([]);
  const [lembagaList, setLembagaList] = useState<Lembaga[]>([]);

  // Filter & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [passwordFilter, setPasswordFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  // Modal, Loading & Notifikasi
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);
  const [isImportResultOpen, setIsImportResultOpen] = useState(false);
  const [editTargetUser, setEditTargetUser] = useState<ManagedUser | null>(null);
  const [resetTargetUser, setResetTargetUser] = useState<ManagedUser | null>(null);
  const [deleteTargetUser, setDeleteTargetUser] = useState<ManagedUser | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [alertSuccess, setAlertSuccess] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Form Edit Akun
  const [editNama, setEditNama] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<'admin_dinas' | 'admin_kecamatan' | 'operator_sekolah'>('operator_sekolah');
  const [editKecamatanId, setEditKecamatanId] = useState('');
  const [editKecamatanScope, setEditKecamatanScope] = useState<
    AdminKecamatanJenjangScope | ''
  >('tk');
  const [editLembagaId, setEditLembagaId] = useState('');
  const [editLembagaNama, setEditLembagaNama] = useState('');
  const [editLembagaJenjang, setEditLembagaJenjang] = useState<Jenjang>('TK');
  const [editAktif, setEditAktif] = useState<boolean>(true);
  const [editNewPassword, setEditNewPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editError, setEditError] = useState('');

  // State Reset / Ubah Sandi & Hasil Password Baru (hanya di memori sementara)
  const [resetMode, setResetMode] = useState<'default' | 'custom'>('default');
  const [resetCustomPassword, setResetCustomPassword] = useState('');
  const [showResetCustomPassword, setShowResetCustomPassword] = useState(false);
  const [passwordResult, setPasswordResult] = useState<{
    nama: string;
    email: string;
    password: string;
    actionLabel: string;
  } | null>(null);
  const [showResultPassword, setShowResultPassword] = useState(false);
  const [copiedResultPassword, setCopiedResultPassword] = useState(false);

  // Form Buat Akun
  const [formNama, setFormNama] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState<CreatableRole>('operator_sekolah');
  const [formKecamatanId, setFormKecamatanId] = useState('');
  const [formKecamatanScope, setFormKecamatanScope] =
    useState<AdminKecamatanJenjangScope>('tk');
  const [formLembagaId, setFormLembagaId] = useState('');
  const [formLembagaNama, setFormLembagaNama] = useState('');
  const [formLembagaJenjang, setFormLembagaJenjang] = useState<Jenjang>('TK');
  const [formPassword, setFormPassword] = useState(DEFAULT_PASSWORD);
  const [showFormPassword, setShowFormPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [resetError, setResetError] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const persistUsers = (nextUsers: ManagedUser[]) => {
    const deletedSet = getDeletedKeys();
    const cleaned = nextUsers.filter((u) => !isUserDeleted(u, deletedSet));
    setUsersList(cleaned);
    if (typeof window !== 'undefined') {
      const sanitizedForStorage = cleaned.map(({ password: _pw, ...rest }) => rest);
      localStorage.setItem('boyolali_users_list', JSON.stringify(sanitizedForStorage));
    }
  };

  const loadData = async () => {
    const user = AppDataStore.getCurrentUser();
    setCurrentUser(user);

    await AppDataStore.syncFromSupabase();

    const kec = AppDataStore.getKecamatan();
    setKecamatanList(kec);
    if (kec.length > 0 && !formKecamatanId) setFormKecamatanId(kec[0].id);

    const lem = AppDataStore.getLembagaList();
    setLembagaList(lem);

    const deletedSet = getDeletedKeys();

    let localUsers: ManagedUser[] = [];
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('boyolali_users_list');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            localUsers = parsed;
          }
        } catch {
          localUsers = [];
        }
      }
    }

    const usingSupabase = isSupabaseConfigured();
    if (!usingSupabase) {
      const fallbackInitial =
        localUsers.length > 0 ? localUsers : INITIAL_MANAGED_USERS;
      const mergedInitial = mergeKecamatanUsers(fallbackInitial, deletedSet);
      persistUsers(mergedInitial);
    } else if (localUsers.length > 0) {
      // Sementara sebelum response /api/pengguna tiba, hanya tampilkan user dengan UUID valid jika sudah ada di cache
      const cachedUuidUsers = localUsers.filter(
        (u) => /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(u.id || ''))
      );
      if (cachedUuidUsers.length > 0) {
        persistUsers(cachedUuidUsers);
      }
    }

    try {
      const res = await fetch('/api/pengguna', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));

      if (res.ok && Array.isArray(data.users)) {
        const dbUsers: ManagedUser[] = (data.users as ManagedUser[]).filter(
          (d) => !isUserDeleted(d, deletedSet)
        );
        const localById = new Map<string, ManagedUser>();
        const localByEmail = new Map<string, ManagedUser>();

        for (const lu of localUsers) {
          if (lu.id) localById.set(lu.id, lu);
          if (lu.email) localByEmail.set(lu.email.trim().toLowerCase(), lu);
        }

        if (usingSupabase) {
          const syncedUsers: ManagedUser[] = dbUsers.map((du) => {
            const localMatch =
              localById.get(du.id) ||
              (du.email ? localByEmail.get(du.email.trim().toLowerCase()) : undefined);
            const latestStatus = du.password_status || 'default';
            return {
              ...du,
              password_status: latestStatus,
              password:
                latestStatus === 'default'
                  ? DEFAULT_PASSWORD
                  : localMatch?.password || DEFAULT_PASSWORD,
            };
          });
          persistUsers(syncedUsers);
          return;
        }

        if (dbUsers.length > 0) {
          const dbById = new Map<string, ManagedUser>();
          const dbByEmail = new Map<string, ManagedUser>();
          for (const d of dbUsers) {
            if (d.id) dbById.set(d.id, d);
            if (d.email) dbByEmail.set(d.email.trim().toLowerCase(), d);
          }

          const mergedBase = mergeKecamatanUsers(
            localUsers.length > 0 ? localUsers : INITIAL_MANAGED_USERS,
            deletedSet
          );
          const updatedLocal = mergedBase.map((lu) => {
            const match =
              dbById.get(lu.id) || dbByEmail.get(lu.email.trim().toLowerCase());
            if (!match) return lu;

            const latestStatus = match.password_status || lu.password_status || 'default';
            return {
              ...lu,
              id: match.id || lu.id,
              nama: match.nama || lu.nama,
              role: match.role || lu.role,
              kecamatan_id: match.kecamatan_id ?? lu.kecamatan_id,
              kecamatan_nama: match.kecamatan_nama ?? lu.kecamatan_nama,
              lembaga_id: match.lembaga_id ?? lu.lembaga_id,
              lembaga_nama: match.lembaga_nama ?? lu.lembaga_nama,
              password_status: latestStatus,
              password:
                latestStatus === 'default'
                  ? DEFAULT_PASSWORD
                  : lu.password || DEFAULT_PASSWORD,
            };
          });

          const existingEmails = new Set(
            updatedLocal.map((u) => u.email.trim().toLowerCase())
          );
          const existingIds = new Set(updatedLocal.map((u) => u.id));
          const onlyInDb = dbUsers.filter(
            (d) =>
              !existingIds.has(d.id) &&
              (!d.email || !existingEmails.has(d.email.trim().toLowerCase()))
          );
          persistUsers(mergeKecamatanUsers([...onlyInDb, ...updatedLocal], deletedSet));
        }
      }
    } catch {
      if (!usingSupabase) {
        const mergedInitial = mergeKecamatanUsers(
          localUsers.length > 0 ? localUsers : INITIAL_MANAGED_USERS,
          deletedSet
        );
        persistUsers(mergedInitial);
      }
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, roleFilter, passwordFilter]);

  if (!currentUser) return null;

  const currentRole = normalizeRole(currentUser.role);

  if (currentRole !== 'admin_dinas') {
    return (
      <AppLayout title="Akses Dibatasi">
        <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
          <ShieldAlert className="w-12 h-12 mx-auto text-amber-500 mb-3" />
          <h3 className="text-base font-bold text-slate-800">
            Akses Dibatasi Khusus Admin Dinas
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Hanya Administrator Dinas Pendidikan dan Kebudayaan yang berhak mengelola akun pengguna sistem.
          </p>
        </div>
      </AppLayout>
    );
  }

  const showToast = (msg: string) => {
    setAlertSuccess(msg);
    setTimeout(() => setAlertSuccess(''), 4000);
  };

  const operatorLembagaIds = new Set(
    usersList
      .filter((u) => normalizeRole(u.role) === 'operator_sekolah' && u.lembaga_id)
      .map((u) => String(u.lembaga_id))
  );

  const sortedLembagaOptions = [...lembagaList].sort((a, b) => {
    const aLinked = operatorLembagaIds.has(String(a.id)) ? 1 : 0;
    const bLinked = operatorLembagaIds.has(String(b.id)) ? 1 : 0;
    if (aLinked !== bLinked) return aLinked - bLinked;
    return (a.nama || '').localeCompare(b.nama || '', 'id');
  });

  const handleOpenAddModal = async () => {
    setFormError('');
    setFormNama('');
    setFormEmail('');
    setFormRole('operator_sekolah');
    setFormLembagaJenjang('TK');
    setFormPassword(DEFAULT_PASSWORD);
    setShowFormPassword(false);
    setIsAddModalOpen(true);

    await AppDataStore.syncFromSupabase(true);
    const freshKec = AppDataStore.getKecamatan();
    const freshLem = AppDataStore.getLembagaList();
    setKecamatanList(freshKec);
    setLembagaList(freshLem);

    const firstUnlinked = freshLem.find(
      (l) => !operatorLembagaIds.has(String(l.id))
    );
    const defaultLem = firstUnlinked || freshLem[0];
    if (defaultLem) {
      setFormLembagaId(String(defaultLem.id));
      setFormLembagaNama(defaultLem.nama);
      setFormLembagaJenjang(defaultLem.jenjang || 'TK');
      setFormKecamatanId(
        defaultLem.kecamatan_id
          ? String(defaultLem.kecamatan_id)
          : freshKec[0]?.id
            ? String(freshKec[0].id)
            : ''
      );
    } else {
      setFormLembagaId('__manual__');
      setFormLembagaNama('');
      if (freshKec.length > 0) {
        setFormKecamatanId(String(freshKec[0].id));
      }
    }
  };

  const handleSelectLembagaOption = (val: string) => {
    setFormLembagaId(val);
    if (val === '__manual__') {
      setFormLembagaNama('');
      return;
    }
    const chosen = lembagaList.find((l) => String(l.id) === String(val));
    if (chosen) {
      setFormLembagaNama(chosen.nama);
      setFormLembagaJenjang(chosen.jenjang || 'TK');
      if (chosen.kecamatan_id) {
        setFormKecamatanId(String(chosen.kecamatan_id));
      }
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanNama = formNama.trim();
    const cleanEmail = formEmail.trim().toLowerCase();
    const isManualLembaga = formLembagaId === '__manual__' || !formLembagaId;
    const selectedExistingLembaga =
      formRole === 'operator_sekolah' && !isManualLembaga
        ? lembagaList.find((l) => String(l.id) === String(formLembagaId))
        : undefined;
    const cleanLembagaNama = selectedExistingLembaga
      ? selectedExistingLembaga.nama.trim()
      : formLembagaNama.trim();
    const cleanPassword = formPassword.trim() || DEFAULT_PASSWORD;

    if (!cleanNama || !cleanEmail) {
      setFormError('Nama lengkap dan email wajib diisi.');
      return;
    }

    const effectiveKecId =
      selectedExistingLembaga?.kecamatan_id
        ? String(selectedExistingLembaga.kecamatan_id)
        : formKecamatanId;

    if (!effectiveKecId) {
      setFormError('Kecamatan wajib dipilih.');
      return;
    }

    if (formRole === 'operator_sekolah' && !cleanLembagaNama) {
      setFormError('Lembaga terikat wajib dipilih atau diisi.');
      return;
    }

    if (cleanPassword.length < 6) {
      setFormError('Kata sandi minimal 6 karakter.');
      return;
    }

    if (usersList.some((u) => u.email.toLowerCase() === cleanEmail)) {
      setFormError('Email tersebut sudah terdaftar.');
      return;
    }

    const kecObj = kecamatanList.find((k) => String(k.id) === String(effectiveKecId));
    const matchedLembaga =
      selectedExistingLembaga ||
      lembagaList.find(
        (l) =>
          l.nama.trim().toLowerCase() === cleanLembagaNama.toLowerCase() &&
          (!effectiveKecId || String(l.kecamatan_id || '') === String(effectiveKecId))
      );

    const resolvedKecamatanId =
      effectiveKecId || matchedLembaga?.kecamatan_id || null;
    const resolvedKecamatanNama =
      kecObj?.nama || matchedLembaga?.kecamatan_nama || null;
    const resolvedLembagaNama =
      formRole === 'operator_sekolah' ? cleanLembagaNama : null;

    setIsSubmitting(true);
    try {
      let resolvedLembagaId: string | null = null;
      if (formRole === 'operator_sekolah') {
        if (matchedLembaga?.id) {
          resolvedLembagaId = String(matchedLembaga.id);
        } else {
          const createdLembaga = await AppDataStore.addLembaga({
            nama: cleanLembagaNama,
            jenjang: formLembagaJenjang,
            kecamatan_id: resolvedKecamatanId,
            kecamatan_nama: resolvedKecamatanNama,
          });
          resolvedLembagaId = createdLembaga?.id ? String(createdLembaga.id) : null;
          setLembagaList(AppDataStore.getLembagaList());
        }
      }

      const res = await fetch('/api/pengguna', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama: cleanNama,
          email: cleanEmail,
          password: cleanPassword,
          role: formRole,
          kecamatan_id: resolvedKecamatanId,
          kecamatan_nama: resolvedKecamatanNama,
          lembaga_id: resolvedLembagaId,
          lembaga_nama: resolvedLembagaNama,
          jenjang: matchedLembaga?.jenjang || formLembagaJenjang,
          jenjang_scope:
            formRole === 'admin_kecamatan' ? formKecamatanScope : null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || 'Gagal mendaftarkan akun ke Supabase Auth.');
        return;
      }

      clearDeletedKeys([cleanEmail, data.id || '']);

      const passwordStatus =
        cleanPassword === DEFAULT_PASSWORD ? ('default' as const) : ('changed' as const);

      const resolvedScopeValue =
        formRole === 'admin_kecamatan'
          ? normalizeAdminKecamatanScope(data.jenjang_scope) || formKecamatanScope
          : null;
      const scopeLabelText = getAdminKecamatanScopeLabel(resolvedScopeValue);

      const newUser: ManagedUser = {
        id: data.id || `usr-${Date.now()}`,
        nama: cleanNama,
        email: cleanEmail,
        role: formRole,
        password: cleanPassword,
        password_status: passwordStatus,
        kecamatan_id: data.kecamatan_id ?? resolvedKecamatanId,
        kecamatan_nama: data.kecamatan_nama ?? resolvedKecamatanNama,
        lembaga_id: data.lembaga_id ?? resolvedLembagaId,
        lembaga_nama: data.lembaga_nama ?? resolvedLembagaNama,
        jenjang_scope: resolvedScopeValue,
        created_at: new Date().toISOString(),
      };

      const updated = [newUser, ...usersList];
      persistUsers(updated);

      await AppDataStore.addActivityLog(
        'BUAT_AKUN',
        `Membuat akun ${newUser.nama} (${newUser.email}) peran ${newUser.role}${resolvedLembagaNama ? ` • ${resolvedLembagaNama}` : ''}${resolvedKecamatanNama ? ` Kec. ${resolvedKecamatanNama}` : ''}${scopeLabelText ? ` (${scopeLabelText})` : ''}`,
        currentUser
      );

      await AppDataStore.syncFromSupabase(true);
      await loadData();

      setFormNama('');
      setFormEmail('');
      setFormLembagaId('');
      setFormLembagaNama('');
      setFormKecamatanScope('tk');
      setFormPassword(DEFAULT_PASSWORD);
      setIsAddModalOpen(false);
      showToast(
        `Akun ${newUser.nama} berhasil dibuat${resolvedLembagaNama ? ` untuk ${resolvedLembagaNama}` : ''}${resolvedKecamatanNama ? ` (Kec. ${resolvedKecamatanNama}${scopeLabelText ? ` • ${scopeLabelText}` : ''})` : ''}.`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan jaringan saat menghubungi /api/pengguna.';
      setFormError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEditModal = async (userItem: ManagedUser) => {
    const uRole = normalizeRole(userItem.role);
    const linkedLem = userItem.lembaga_id
      ? lembagaList.find((l) => String(l.id) === String(userItem.lembaga_id))
      : undefined;
    const resolvedKecId =
      userItem.kecamatan_id ||
      linkedLem?.kecamatan_id ||
      kecamatanList[0]?.id ||
      '';

    setEditTargetUser(userItem);
    setEditNama(userItem.nama || '');
    setEditEmail(userItem.email || '');
    setEditRole(uRole);
    setEditAktif(userItem.aktif !== false);
    setEditNewPassword('');
    setShowEditPassword(false);
    setEditKecamatanId(resolvedKecId ? String(resolvedKecId) : '');
    setEditKecamatanScope(
      uRole === 'admin_kecamatan'
        ? normalizeAdminKecamatanScope(userItem.jenjang_scope) ?? ''
        : 'tk'
    );

    if (linkedLem) {
      setEditLembagaId(String(linkedLem.id));
      setEditLembagaNama(linkedLem.nama);
      setEditLembagaJenjang(linkedLem.jenjang || 'TK');
    } else if (userItem.lembaga_nama) {
      setEditLembagaId('__manual__');
      setEditLembagaNama(userItem.lembaga_nama);
      setEditLembagaJenjang('TK');
    } else if (lembagaList[0]) {
      setEditLembagaId(String(lembagaList[0].id));
      setEditLembagaNama(lembagaList[0].nama);
      setEditLembagaJenjang(lembagaList[0].jenjang || 'TK');
    } else {
      setEditLembagaId('__manual__');
      setEditLembagaNama('');
      setEditLembagaJenjang('TK');
    }
    setEditError('');

    await AppDataStore.syncFromSupabase(true);
    const freshKec = AppDataStore.getKecamatan();
    const freshLem = AppDataStore.getLembagaList();
    setKecamatanList(freshKec);
    setLembagaList(freshLem);
  };

  const handleSelectEditLembagaOption = (val: string) => {
    setEditLembagaId(val);
    if (val === '__manual__') {
      setEditLembagaNama('');
      return;
    }
    const chosen = lembagaList.find((l) => String(l.id) === String(val));
    if (chosen) {
      setEditLembagaNama(chosen.nama);
      setEditLembagaJenjang(chosen.jenjang || 'TK');
      if (chosen.kecamatan_id) {
        setEditKecamatanId(String(chosen.kecamatan_id));
      }
    }
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTargetUser) return;
    setEditError('');

    const cleanNama = editNama.trim();
    const cleanEmail = editEmail.trim().toLowerCase();
    const cleanNewPassword = editNewPassword.trim();

    if (!cleanNama) {
      setEditError('Nama lengkap wajib diisi.');
      return;
    }
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      setEditError('Format email tidak valid.');
      return;
    }
    if (cleanNewPassword && cleanNewPassword.length < 6) {
      setEditError('Kata sandi baru minimal 6 karakter.');
      return;
    }

    const isSelf = editTargetUser.id === currentUser.id;
    if (isSelf && (editRole !== 'admin_dinas' || !editAktif)) {
      setEditError(
        'Anda tidak dapat mengubah peran atau menonaktifkan akun yang sedang login.'
      );
      return;
    }

    if (
      usersList.some(
        (u) =>
          u.id !== editTargetUser.id &&
          u.email.trim().toLowerCase() === cleanEmail
      )
    ) {
      setEditError('Email tersebut sudah digunakan oleh akun lain.');
      return;
    }

    const isManualLembaga = editLembagaId === '__manual__' || !editLembagaId;
    const selectedExistingLembaga =
      editRole === 'operator_sekolah' && !isManualLembaga
        ? lembagaList.find((l) => String(l.id) === String(editLembagaId))
        : undefined;
    const cleanLembagaNama = selectedExistingLembaga
      ? selectedExistingLembaga.nama.trim()
      : editLembagaNama.trim();

    let resolvedKecId: string | null = null;
    let resolvedKecNama: string | null = null;
    let resolvedLemId: string | null = null;
    let resolvedLemNama: string | null = null;

    if (editRole === 'admin_kecamatan') {
      if (!editKecamatanId) {
        setEditError('Kecamatan wajib dipilih untuk peran Admin Kecamatan.');
        return;
      }
      const kecObj = kecamatanList.find(
        (k) => String(k.id) === String(editKecamatanId)
      );
      resolvedKecId = editKecamatanId;
      resolvedKecNama = kecObj?.nama || null;
    } else if (editRole === 'operator_sekolah') {
      const effectiveKecId = selectedExistingLembaga?.kecamatan_id
        ? String(selectedExistingLembaga.kecamatan_id)
        : editKecamatanId;
      if (!effectiveKecId) {
        setEditError('Kecamatan wajib dipilih.');
        return;
      }
      if (!cleanLembagaNama) {
        setEditError('Lembaga / sekolah wajib dipilih atau diisi.');
        return;
      }
      const kecObj = kecamatanList.find(
        (k) => String(k.id) === String(effectiveKecId)
      );
      resolvedKecId = effectiveKecId;
      resolvedKecNama =
        kecObj?.nama || selectedExistingLembaga?.kecamatan_nama || null;
      resolvedLemNama = cleanLembagaNama;
      resolvedLemId = selectedExistingLembaga?.id
        ? String(selectedExistingLembaga.id)
        : null;
    }

    setIsEditing(true);
    try {
      const usingSupabase = isSupabaseConfigured();
      const isUuidTarget =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          String(editTargetUser.id || '').trim()
        );

      if (editRole === 'operator_sekolah' && !resolvedLemId && resolvedLemNama) {
        const matchedExisting = lembagaList.find(
          (l) =>
            l.nama.trim().toLowerCase() === resolvedLemNama!.toLowerCase() &&
            (!resolvedKecId || String(l.kecamatan_id || '') === resolvedKecId)
        );
        if (matchedExisting?.id) {
          resolvedLemId = String(matchedExisting.id);
        } else {
          const createdLem = await AppDataStore.addLembaga({
            nama: resolvedLemNama,
            jenjang: editLembagaJenjang,
            kecamatan_id: resolvedKecId,
            kecamatan_nama: resolvedKecNama,
          });
          if (createdLem?.id) {
            resolvedLemId = String(createdLem.id);
            setLembagaList(AppDataStore.getLembagaList());
          }
        }
      }

      const resolvedEditScope =
        editRole === 'admin_kecamatan'
          ? normalizeAdminKecamatanScope(editKecamatanScope)
          : null;

      let apiUser: Partial<ManagedUser> | null = null;
      if (usingSupabase && isUuidTarget) {
        const res = await fetch('/api/pengguna', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editTargetUser.id,
            requesterId: currentUser.id,
            nama: cleanNama,
            email: cleanEmail,
            role: editRole,
            kecamatan_id: resolvedKecId,
            kecamatan_nama: resolvedKecNama,
            lembaga_id: resolvedLemId,
            lembaga_nama: resolvedLemNama,
            jenjang: selectedExistingLembaga?.jenjang || editLembagaJenjang,
            jenjang_scope: resolvedEditScope,
            aktif: editAktif,
            ...(cleanNewPassword ? { password: cleanNewPassword } : {}),
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setEditError(data.error || 'Gagal memperbarui akun di Supabase.');
          return;
        }
        apiUser = data.user || null;
      }

      const nextPasswordStatus = cleanNewPassword
        ? cleanNewPassword === DEFAULT_PASSWORD
          ? ('default' as const)
          : ('changed' as const)
        : editTargetUser.password_status || 'default';

      const finalScope =
        (apiUser?.role || editRole) === 'admin_kecamatan'
          ? normalizeAdminKecamatanScope(
              apiUser && 'jenjang_scope' in apiUser
                ? apiUser.jenjang_scope
                : resolvedEditScope
            )
          : null;
      const finalScopeLabel = getAdminKecamatanScopeLabel(finalScope);

      const finalUserFields = {
        nama: apiUser?.nama || cleanNama,
        email: apiUser?.email || cleanEmail,
        role: (apiUser?.role || editRole) as ManagedUser['role'],
        kecamatan_id:
          apiUser?.kecamatan_id !== undefined
            ? apiUser.kecamatan_id
            : resolvedKecId,
        kecamatan_nama:
          apiUser?.kecamatan_nama !== undefined
            ? apiUser.kecamatan_nama
            : resolvedKecNama,
        lembaga_id:
          apiUser?.lembaga_id !== undefined ? apiUser.lembaga_id : resolvedLemId,
        lembaga_nama:
          apiUser?.lembaga_nama !== undefined
            ? apiUser.lembaga_nama
            : resolvedLemNama,
        jenjang_scope: finalScope,
        password_status: nextPasswordStatus,
        aktif: apiUser?.aktif !== undefined ? apiUser.aktif : editAktif,
      };

      const updated = usersList.map((u) =>
        u.id === editTargetUser.id ? { ...u, ...finalUserFields } : u
      );
      persistUsers(updated);

      if (isSelf) {
        await AppDataStore.setCurrentUser({
          ...currentUser,
          ...finalUserFields,
        });
        setCurrentUser((prev) => (prev ? { ...prev, ...finalUserFields } : prev));
      }

      await AppDataStore.addActivityLog(
        'UBAH_AKUN',
        `Mengubah akun ${finalUserFields.nama} (${finalUserFields.email}) • Peran: ${finalUserFields.role}${finalUserFields.lembaga_nama ? ` • ${finalUserFields.lembaga_nama}` : ''}${finalUserFields.kecamatan_nama ? ` Kec. ${finalUserFields.kecamatan_nama}` : ''}${finalScopeLabel ? ` (${finalScopeLabel})` : ''} • Status: ${finalUserFields.aktif ? 'Aktif' : 'Nonaktif'}${cleanNewPassword ? ' • Kata sandi diperbarui' : ''}`,
        currentUser
      );

      await AppDataStore.syncFromSupabase(true);
      await loadData();

      setEditTargetUser(null);
      setEditNewPassword('');
      setShowEditPassword(false);
      if (cleanNewPassword) {
        setShowResultPassword(true);
        setCopiedResultPassword(false);
        setPasswordResult({
          nama: finalUserFields.nama,
          email: finalUserFields.email,
          password: cleanNewPassword,
          actionLabel: 'Kata sandi akun berhasil diperbarui',
        });
      }
      showToast(`Akun ${finalUserFields.nama} berhasil diperbarui.`);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat memperbarui data akun.';
      setEditError(msg);
    } finally {
      setIsEditing(false);
    }
  };

  const handleConfirmResetDefault = async () => {
    if (!resetTargetUser) return;
    setResetError('');

    const targetPassword =
      resetMode === 'custom' ? resetCustomPassword.trim() : DEFAULT_PASSWORD;

    if (resetMode === 'custom' && targetPassword.length < 6) {
      setResetError('Kata sandi baru minimal 6 karakter.');
      return;
    }

    setIsResetting(true);

    try {
      const res = await fetch('/api/pengguna', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: resetTargetUser.id,
          password: targetPassword,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResetError(data.error || 'Gagal memperbarui kata sandi di Supabase Auth.');
        return;
      }

      const nextStatus =
        targetPassword === DEFAULT_PASSWORD ? ('default' as const) : ('changed' as const);

      const updated = usersList.map((u) =>
        u.id === resetTargetUser.id
          ? {
            ...u,
            password_status: nextStatus,
          }
          : u
      );

      persistUsers(updated);
      await AppDataStore.addActivityLog(
        nextStatus === 'default' ? 'RESET_PASSWORD_DEFAULT' : 'RESET_PASSWORD',
        nextStatus === 'default'
          ? `Mereset kata sandi ${resetTargetUser.nama} (${resetTargetUser.email}) ke default`
          : `Mengubah kata sandi akun ${resetTargetUser.nama} (${resetTargetUser.email})`,
        currentUser
      );

      await AppDataStore.syncFromSupabase(true);
      await loadData();

      const targetName = resetTargetUser.nama;
      const targetEmail = resetTargetUser.email;
      setResetTargetUser(null);
      setResetCustomPassword('');
      setShowResetCustomPassword(false);
      setShowResultPassword(true);
      setCopiedResultPassword(false);
      setPasswordResult({
        nama: targetName,
        email: targetEmail,
        password: targetPassword,
        actionLabel:
          nextStatus === 'default'
            ? 'Kata sandi berhasil direset ke sandi awal'
            : 'Kata sandi baru berhasil diterapkan',
      });
      showToast(`Kata sandi ${targetName} berhasil diperbarui.`);
    } catch {
      setResetError('Terjadi kesalahan jaringan saat memperbarui kata sandi.');
    } finally {
      setIsResetting(false);
    }
  };

  const handleClosePasswordResult = () => {
    setPasswordResult(null);
    setShowResultPassword(false);
    setCopiedResultPassword(false);
  };

  const handleCopyResultPassword = async () => {
    if (!passwordResult) return;
    try {
      await navigator.clipboard.writeText(passwordResult.password);
      setCopiedResultPassword(true);
      setTimeout(() => setCopiedResultPassword(false), 2000);
    } catch {
      showToast('Gagal menyalin kata sandi ke clipboard.');
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteTargetUser) return;
    if (normalizeRole(deleteTargetUser.role) === 'admin_dinas') return;

    setDeleteError('');
    setIsDeleting(true);

    try {
      const res = await fetch('/api/pengguna', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: deleteTargetUser.id,
          email: deleteTargetUser.email,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(data.error || 'Gagal menghapus akun di server.');
        return;
      }

      addDeletedKeys([deleteTargetUser.id, deleteTargetUser.email]);

      const updated = usersList.filter(
        (u) =>
          u.id !== deleteTargetUser.id &&
          u.email.trim().toLowerCase() !== deleteTargetUser.email.trim().toLowerCase()
      );
      persistUsers(updated);

      await AppDataStore.addActivityLog(
        'HAPUS_AKUN',
        `Menghapus akun ${deleteTargetUser.nama} (${deleteTargetUser.email})`,
        currentUser
      );

      await AppDataStore.syncFromSupabase(true);
      await loadData();

      const targetName = deleteTargetUser.nama;
      setDeleteTargetUser(null);
      showToast(`Akun ${targetName} berhasil dihapus.`);
    } catch {
      setDeleteError('Terjadi kesalahan jaringan saat menghapus akun.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopyCredentials = async (userItem: ManagedUser) => {
    const passText = userItem.password || DEFAULT_PASSWORD;
    const text = `Email: ${userItem.email}\nPassword: ${passText}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(userItem.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast(`${userItem.email} | ${passText}`);
    }
  };

  const lembagaById = new Map(lembagaList.map((l) => [String(l.id), l]));

  const filteredUsers = usersList.filter((u) => {
    const uRole = normalizeRole(u.role);
    if (roleFilter !== 'all' && uRole !== roleFilter) return false;
    const status = u.password_status || 'default';
    if (passwordFilter !== 'all' && status !== passwordFilter) return false;

    const linkedLem = u.lembaga_id ? lembagaById.get(String(u.lembaga_id)) : undefined;
    const resolvedLemNama = u.lembaga_nama || linkedLem?.nama || '';
    const resolvedKecNama = u.kecamatan_nama || linkedLem?.kecamatan_nama || '';

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const scopeLabel =
        uRole === 'admin_kecamatan'
          ? getAdminKecamatanScopeLabel(u.jenjang_scope) || ''
          : '';
      return (
        u.nama.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        resolvedLemNama.toLowerCase().includes(q) ||
        resolvedKecNama.toLowerCase().includes(q) ||
        scopeLabel.toLowerCase().includes(q) ||
        (linkedLem?.jenjang && linkedLem.jenjang.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUsers = filteredUsers.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  const roleTitleSuffix =
    roleFilter === 'admin_dinas'
      ? ' (PERAN ADMIN DINAS)'
      : roleFilter === 'admin_kecamatan'
        ? ' (PERAN ADMIN KECAMATAN)'
        : roleFilter === 'operator_sekolah'
          ? ' (PERAN OPERATOR SEKOLAH)'
          : '';
  const usersExportTitle = `DAFTAR AKUN PENGGUNA SIM-PAUDNI — KABUPATEN BOYOLALI${roleTitleSuffix}`;

  const handleExportExcel = () => {
    const rows: (string | number)[][] = filteredUsers.map((u, idx) => {
      const linkedLem = u.lembaga_id
        ? lembagaById.get(String(u.lembaga_id))
        : undefined;
      const resolvedLemNama = u.lembaga_nama || linkedLem?.nama || '-';
      const resolvedKecNama =
        u.kecamatan_nama || linkedLem?.kecamatan_nama || '-';
      const uRole = normalizeRole(u.role);
      const scopeLabel =
        uRole === 'admin_kecamatan'
          ? getAdminKecamatanScopeLabel(u.jenjang_scope)
          : null;
      const roleLabel =
        uRole === 'admin_dinas'
          ? 'Admin Dinas'
          : uRole === 'admin_kecamatan'
            ? `Admin Kecamatan${scopeLabel ? ` (${scopeLabel})` : ''}`
            : 'Operator Sekolah';
      const statusSandi =
        (u.password_status || 'default') === 'default'
          ? `Default (${DEFAULT_PASSWORD})`
          : 'Sudah Diganti';
      const statusAkun = u.aktif === false ? 'Nonaktif' : 'Aktif';
      return [
        idx + 1,
        u.nama || '-',
        u.email || '-',
        roleLabel,
        resolvedLemNama,
        resolvedKecNama,
        statusSandi,
        statusAkun,
        formatDateIndo(u.created_at) || '-',
      ];
    });

    exportTableToExcel({
      title: usersExportTitle,
      sheetName: 'Daftar Akun',
      fileName: `Daftar_Akun_SIM_PAUDNI_${new Date().toISOString().slice(0, 10)}.xlsx`,
      headers: [
        'No',
        'Nama',
        'Email',
        'Peran',
        'Lembaga',
        'Kecamatan',
        'Status Sandi',
        'Status Akun',
        'Dibuat',
      ],
      rows,
      colWidths: [6, 26, 30, 18, 28, 18, 18, 14, 16],
    });
  };

  return (
    <AppLayout
      title="Manajemen Akun"
      subtitle="Kelola akun kecamatan, sekolah, lembaga baru, dan reset kata sandi"
      breadcrumbs={[{ label: 'Manajemen Akun' }]}
    >
      {alertSuccess && (
        <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{alertSuccess}</span>
        </div>
      )}

      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 no-print">
        <span className="text-xs font-semibold text-slate-500">
          Menampilkan <strong className="text-blue-700">{filteredUsers.length}</strong> dari{' '}
          <strong>{usersList.length}</strong> akun
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportExcel}
            disabled={filteredUsers.length === 0}
            leftIcon={<Download className="w-4 h-4" />}
          >
            Ekspor Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            disabled={filteredUsers.length === 0}
            leftIcon={<Printer className="w-4 h-4" />}
          >
            Cetak / PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void (async () => {
                await AppDataStore.syncFromSupabase(true);
                setKecamatanList(AppDataStore.getKecamatan());
                setLembagaList(AppDataStore.getLembagaList());
                setIsImportModalOpen(true);
              })();
            }}
            leftIcon={<UploadCloud className="w-4 h-4" />}
          >
            Import Akun
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => void handleOpenAddModal()}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Buat Akun Baru
          </Button>
        </div>
      </div>

      {/* Filter */}
      <Card className="mb-6 no-print">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Cari Akun
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Nama, email, wilayah, lembaga..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Peran
              </label>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 outline-none focus:ring-1 focus:ring-blue-600"
              >
                <option value="all">Semua Peran</option>
                <option value="admin_dinas">Admin Dinas</option>
                <option value="admin_kecamatan">Admin Kecamatan</option>
                <option value="operator_sekolah">Operator Sekolah</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Status Sandi
              </label>
              <select
                value={passwordFilter}
                onChange={(e) => setPasswordFilter(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 outline-none focus:ring-1 focus:ring-blue-600"
              >
                <option value="all">Semua Status</option>
                <option value="default">Default ({DEFAULT_PASSWORD})</option>
                <option value="changed">Sudah Diganti</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabel Akun */}
      <Card className="print:border-none print:shadow-none">
        <TableRowLimitBar
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filteredUsers.length}
          itemsPerPage={itemsPerPage}
          onItemsPerPageChange={(next) => {
            setItemsPerPage(next);
            setCurrentPage(1);
          }}
          itemLabel="akun"
        />
        <CardContent className="p-0 overflow-x-auto print:overflow-visible">
          <h2 className="hidden print:block text-xs font-bold uppercase tracking-tight text-slate-900 mb-2">
            {usersExportTitle}
          </h2>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-4">Nama &amp; Email</th>
                <th className="py-3 px-4">Peran</th>
                <th className="py-3 px-4">Wilayah / Lembaga</th>
                <th className="py-3 px-4">Sandi</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Dibuat</th>
                <th className="py-3 px-4 text-center no-print">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Tidak ada data akun.
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((u) => {
                  const uRole = normalizeRole(u.role);
                  const isDefaultPass = (u.password_status || 'default') === 'default';
                  const linkedLem = u.lembaga_id ? lembagaById.get(String(u.lembaga_id)) : undefined;
                  const resolvedLemNama = u.lembaga_nama || linkedLem?.nama || null;
                  const resolvedKecNama = u.kecamatan_nama || linkedLem?.kecamatan_nama || null;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50 print:hidden">
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900">{u.nama}</p>
                        <p className="text-[11px] text-slate-500 font-mono">{u.email}</p>
                      </td>
                      <td className="py-3 px-4">
                        {uRole === 'admin_dinas' && (
                          <Badge variant="danger">Admin Dinas</Badge>
                        )}
                        {uRole === 'admin_kecamatan' && (
                          <Badge variant="warning">Admin Kecamatan</Badge>
                        )}
                        {uRole === 'operator_sekolah' && (
                          <Badge variant="success">Operator Sekolah</Badge>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {resolvedLemNama && (
                          <p className="font-semibold text-slate-800">
                            {resolvedLemNama}
                            {linkedLem?.jenjang ? (
                              <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                {linkedLem.jenjang}
                              </span>
                            ) : null}
                          </p>
                        )}
                        {uRole === 'operator_sekolah' && !resolvedLemNama && (
                          <p className="text-[11px] text-amber-700 font-medium">
                            Belum terhubung lembaga
                          </p>
                        )}
                        {resolvedKecNama && (
                          <p className="text-[11px] text-slate-500">
                            Kec. {resolvedKecNama}
                          </p>
                        )}
                        {uRole === 'admin_kecamatan' && (() => {
                          const kecScope = normalizeAdminKecamatanScope(u.jenjang_scope);
                          const scopeLabel = getAdminKecamatanScopeLabel(kecScope);
                          return scopeLabel ? (
                            <span
                              className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                kecScope === 'tk'
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : 'bg-purple-50 text-purple-700 border-purple-200'
                              }`}
                            >
                              Naungan: {scopeLabel}
                            </span>
                          ) : (
                            <span className="inline-block mt-1 text-[10px] text-slate-400">
                              Naungan: Semua (Akun Lama)
                            </span>
                          );
                        })()}
                        {!resolvedLemNama && !resolvedKecNama && (
                          <span className="text-slate-400">Dinas</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {isDefaultPass ? (
                          <Badge variant="warning">{DEFAULT_PASSWORD}</Badge>
                        ) : (
                          <Badge variant="info">Sudah Diganti</Badge>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {u.aktif === false ? (
                          <Badge variant="danger">Nonaktif</Badge>
                        ) : (
                          <Badge variant="success">Aktif</Badge>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {formatDateIndo(u.created_at)}
                      </td>
                      <td className="py-3 px-4 no-print">
                        <div className="flex items-center justify-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-[11px] py-1"
                            onClick={() => void handleOpenEditModal(u)}
                            leftIcon={<Pencil className="w-3.5 h-3.5" />}
                          >
                            Edit
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            className="text-[11px] py-1"
                            onClick={() => handleCopyCredentials(u)}
                            leftIcon={
                              copiedId === u.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )
                            }
                          >
                            {copiedId === u.id ? 'Tersalin' : 'Salin'}
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            className="text-[11px] py-1"
                            onClick={() => {
                              setResetError('');
                              setResetMode('default');
                              setResetCustomPassword('');
                              setShowResetCustomPassword(false);
                              setResetTargetUser(u);
                            }}
                            leftIcon={<KeyRound className="w-3.5 h-3.5" />}
                          >
                            Reset / Ubah Sandi
                          </Button>

                          {uRole !== 'admin_dinas' && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError('');
                                setDeleteTargetUser(u);
                              }}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                              title="Hapus Akun"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
              {filteredUsers.map((u) => {
                const uRole = normalizeRole(u.role);
                const isDefaultPass = (u.password_status || 'default') === 'default';
                const linkedLem = u.lembaga_id
                  ? lembagaById.get(String(u.lembaga_id))
                  : undefined;
                const resolvedLemNama = u.lembaga_nama || linkedLem?.nama || null;
                const resolvedKecNama =
                  u.kecamatan_nama || linkedLem?.kecamatan_nama || null;
                return (
                  <tr key={`print-${u.id}`} className="hidden print:table-row">
                    <td className="py-1.5 px-2">
                      <span className="font-bold">{u.nama || '-'}</span> (
                      {u.email || '-'})
                    </td>
                    <td className="py-1.5 px-2">
                      {uRole === 'admin_dinas'
                        ? 'Admin Dinas'
                        : uRole === 'admin_kecamatan'
                          ? `Admin Kecamatan${
                              getAdminKecamatanScopeLabel(u.jenjang_scope)
                                ? ` (${getAdminKecamatanScopeLabel(u.jenjang_scope)})`
                                : ''
                            }`
                          : 'Operator Sekolah'}
                    </td>
                    <td className="py-1.5 px-2">
                      {resolvedLemNama ||
                        (resolvedKecNama ? `Kec. ${resolvedKecNama}` : 'Dinas')}
                    </td>
                    <td className="py-1.5 px-2">
                      {isDefaultPass ? DEFAULT_PASSWORD : 'Sudah Diganti'}
                    </td>
                    <td className="py-1.5 px-2">
                      {u.aktif === false ? 'Nonaktif' : 'Aktif'}
                    </td>
                    <td className="py-1.5 px-2">
                      {formatDateIndo(u.created_at) || '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>

        <TablePaginationControls
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filteredUsers.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(next) => {
            setItemsPerPage(next);
            setCurrentPage(1);
          }}
          itemLabel="akun"
        />
      </Card>

      {/* Modal Buat Akun */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => !isSubmitting && setIsAddModalOpen(false)}
        title="Buat Akun Baru"
      >
        <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Nama Akun *
            </label>
            <input
              type="text"
              required
              value={formNama}
              onChange={(e) => setFormNama(e.target.value)}
              placeholder="Contoh: Operator SPS Melati"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Email *
            </label>
            <input
              type="email"
              required
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              placeholder="contoh: sps.melati@boyolali.go.id"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600 font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Peran *
            </label>
            <select
              value={formRole}
              onChange={(e) => {
                const nextRole = e.target.value as CreatableRole;
                setFormRole(nextRole);
                if (nextRole === 'operator_sekolah' && formLembagaId && formLembagaId !== '__manual__') {
                  const chosen = lembagaList.find((l) => String(l.id) === String(formLembagaId));
                  if (chosen?.kecamatan_id) {
                    setFormKecamatanId(String(chosen.kecamatan_id));
                  }
                }
              }}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
            >
              <option value="operator_sekolah">Operator Sekolah</option>
              <option value="admin_kecamatan">Admin Kecamatan</option>
            </select>
          </div>

          {formRole === 'operator_sekolah' ? (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Pilih Lembaga Terdaftar (TK / PAUD / Posyandu) *
                </label>
                <select
                  value={formLembagaId}
                  onChange={(e) => handleSelectLembagaOption(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
                >
                  {sortedLembagaOptions.map((l) => {
                    const hasAccount = operatorLembagaIds.has(String(l.id));
                    return (
                      <option key={l.id} value={l.id}>
                        {l.nama} ({l.jenjang} • Kec. {l.kecamatan_nama || '-'}) —{' '}
                        {hasAccount ? 'Sudah Ada Akun' : 'Belum Ada Akun'}
                      </option>
                    );
                  })}
                  <option value="__manual__">
                    + Tambah / Ketik Lembaga Baru Secara Manual...
                  </option>
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Lembaga yang belum memiliki akun operator ditampilkan paling atas.
                </p>
              </div>

              {formLembagaId === '__manual__' ? (
                <div className="space-y-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Nama Lembaga Baru *
                    </label>
                    <input
                      type="text"
                      required
                      value={formLembagaNama}
                      onChange={(e) => setFormLembagaNama(e.target.value)}
                      placeholder="Contoh: PAUD Permata Hati / Posyandu Melati"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Jenjang *
                      </label>
                      <select
                        value={formLembagaJenjang}
                        onChange={(e) => setFormLembagaJenjang(e.target.value as Jenjang)}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
                      >
                        <option value="TK">TK</option>
                        <option value="PAUD">PAUD</option>
                        <option value="Posyandu">Posyandu</option>
                        <option value="KB">KB</option>
                        <option value="SPS">SPS</option>
                        <option value="TPA">TPA</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Kecamatan *
                      </label>
                      <select
                        value={formKecamatanId}
                        onChange={(e) => setFormKecamatanId(e.target.value)}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
                      >
                        {kecamatanList.map((k) => (
                          <option key={k.id} value={k.id}>
                            Kec. {k.nama}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Kecamatan (Otomatis Mengikuti Lembaga) *
                  </label>
                  <select
                    value={formKecamatanId}
                    disabled
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-slate-100 text-slate-700 outline-none cursor-not-allowed"
                  >
                    {kecamatanList.map((k) => (
                      <option key={k.id} value={k.id}>
                        Kec. {k.nama}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Kecamatan *
                </label>
                <select
                  value={formKecamatanId}
                  onChange={(e) => setFormKecamatanId(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
                >
                  {kecamatanList.map((k) => (
                    <option key={k.id} value={k.id}>
                      Kec. {k.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Kelompok Naungan / Jenjang *
                </label>
                <select
                  value={formKecamatanScope}
                  onChange={(e) =>
                    setFormKecamatanScope(e.target.value as AdminKecamatanJenjangScope)
                  }
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
                >
                  <option value="tk">TK Saja (Khusus Jenjang TK)</option>
                  <option value="kb_sps_tpa">Gabungan KB, SPS, dan TPA</option>
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Setiap kecamatan dibagi menjadi 2 kelompok admin: khusus <strong>TK</strong> atau gabungan <strong>KB, SPS, TPA</strong>.
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Kata Sandi (Password) *
            </label>
            <div className="relative">
              <input
                type={showFormPassword ? 'text' : 'password'}
                required
                value={formPassword}
                onChange={(e) => setFormPassword(e.target.value)}
                placeholder="Default: 123456"
                className="w-full border border-slate-300 rounded-lg pl-3 pr-9 py-2 outline-none focus:ring-1 focus:ring-blue-600 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowFormPassword(!showFormPassword)}
                aria-label={showFormPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 focus:outline-none"
                tabIndex={-1}
              >
                {showFormPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={() => setIsAddModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Menyimpan...' : 'Simpan Akun'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Edit Akun */}
      <Modal
        isOpen={Boolean(editTargetUser)}
        onClose={() => !isEditing && setEditTargetUser(null)}
        title="Edit Data Akun"
      >
        <form onSubmit={handleSaveEditUser} className="space-y-4 text-xs">
          {editError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
              {editError}
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Nama Lengkap *
            </label>
            <input
              type="text"
              required
              value={editNama}
              onChange={(e) => setEditNama(e.target.value)}
              placeholder="Nama lengkap akun"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Email *
            </label>
            <input
              type="email"
              required
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              placeholder="contoh: operator@boyolali.go.id"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600 font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Peran *
              </label>
              <select
                value={editRole}
                disabled={editTargetUser?.id === currentUser.id}
                onChange={(e) => {
                  const nextRole = e.target.value as
                    | 'admin_dinas'
                    | 'admin_kecamatan'
                    | 'operator_sekolah';
                  setEditRole(nextRole);
                  if (
                    nextRole === 'operator_sekolah' &&
                    editLembagaId &&
                    editLembagaId !== '__manual__'
                  ) {
                    const chosen = lembagaList.find(
                      (l) => String(l.id) === String(editLembagaId)
                    );
                    if (chosen?.kecamatan_id) {
                      setEditKecamatanId(String(chosen.kecamatan_id));
                    }
                  } else if (nextRole === 'admin_kecamatan') {
                    if (!editKecamatanId && kecamatanList[0]) {
                      setEditKecamatanId(String(kecamatanList[0].id));
                    }
                    if (!editKecamatanScope) {
                      setEditKecamatanScope('tk');
                    }
                  }
                }}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
              >
                <option value="admin_dinas">Admin Dinas</option>
                <option value="admin_kecamatan">Admin Kecamatan</option>
                <option value="operator_sekolah">Operator Sekolah</option>
              </select>
              {editTargetUser?.id === currentUser.id && (
                <p className="text-[10px] text-slate-400 mt-1">
                  Peran akun aktif saat ini tidak dapat diubah.
                </p>
              )}
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Status Akun *
              </label>
              <select
                value={editAktif ? 'aktif' : 'nonaktif'}
                disabled={editTargetUser?.id === currentUser.id}
                onChange={(e) => setEditAktif(e.target.value === 'aktif')}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>

          {editRole === 'admin_dinas' ? (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
              Akun <strong>Admin Dinas</strong> memiliki akses seluruh Kabupaten Boyolali
              tanpa terikat kecamatan atau lembaga tertentu.
            </div>
          ) : editRole === 'operator_sekolah' ? (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Lembaga / Sekolah *
                </label>
                <select
                  value={editLembagaId}
                  onChange={(e) => handleSelectEditLembagaOption(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
                >
                  {sortedLembagaOptions.map((l) => {
                    const hasOtherAccount = usersList.some(
                      (u) =>
                        u.id !== editTargetUser?.id &&
                        normalizeRole(u.role) === 'operator_sekolah' &&
                        String(u.lembaga_id || '') === String(l.id)
                    );
                    return (
                      <option key={l.id} value={l.id}>
                        {l.nama} ({l.jenjang} • Kec. {l.kecamatan_nama || '-'})
                        {hasOtherAccount ? ' — Sudah Ada Akun' : ''}
                      </option>
                    );
                  })}
                  <option value="__manual__">
                    + Tambah / Ketik Lembaga Baru Secara Manual...
                  </option>
                </select>
              </div>

              {editLembagaId === '__manual__' ? (
                <div className="space-y-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Nama Lembaga Baru *
                    </label>
                    <input
                      type="text"
                      required
                      value={editLembagaNama}
                      onChange={(e) => setEditLembagaNama(e.target.value)}
                      placeholder="Contoh: PAUD Permata Hati"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Jenjang *
                      </label>
                      <select
                        value={editLembagaJenjang}
                        onChange={(e) => setEditLembagaJenjang(e.target.value as Jenjang)}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
                      >
                        <option value="TK">TK</option>
                        <option value="PAUD">PAUD</option>
                        <option value="Posyandu">Posyandu</option>
                        <option value="KB">KB</option>
                        <option value="SPS">SPS</option>
                        <option value="TPA">TPA</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Kecamatan *
                      </label>
                      <select
                        value={editKecamatanId}
                        onChange={(e) => setEditKecamatanId(e.target.value)}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
                      >
                        {kecamatanList.map((k) => (
                          <option key={k.id} value={k.id}>
                            Kec. {k.nama}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Kecamatan (Mengikuti Lembaga)
                  </label>
                  <select
                    value={editKecamatanId}
                    disabled
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-slate-100 text-slate-700 outline-none cursor-not-allowed"
                  >
                    {kecamatanList.map((k) => (
                      <option key={k.id} value={k.id}>
                        Kec. {k.nama}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Kecamatan *
                </label>
                <select
                  value={editKecamatanId}
                  onChange={(e) => setEditKecamatanId(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
                >
                  {kecamatanList.map((k) => (
                    <option key={k.id} value={k.id}>
                      Kec. {k.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Kelompok Naungan / Jenjang
                </label>
                <select
                  value={editKecamatanScope}
                  onChange={(e) =>
                    setEditKecamatanScope(
                      e.target.value as AdminKecamatanJenjangScope | ''
                    )
                  }
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
                >
                  <option value="tk">TK Saja (Khusus Jenjang TK)</option>
                  <option value="kb_sps_tpa">Gabungan KB, SPS, dan TPA</option>
                  <option value="">Semua Jenjang (Akun Lama / Fallback)</option>
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Menentukan apakah akun admin kecamatan ini hanya menampilkan data <strong>TK</strong> atau gabungan <strong>KB, SPS, TPA</strong>.
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Kata Sandi Baru (Opsional)
            </label>
            <div className="relative">
              <input
                type={showEditPassword ? 'text' : 'password'}
                value={editNewPassword}
                onChange={(e) => setEditNewPassword(e.target.value)}
                placeholder="Kosongkan jika tidak ingin mengubah kata sandi"
                className="w-full border border-slate-300 rounded-lg pl-3 pr-9 py-2 outline-none focus:ring-1 focus:ring-blue-600 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowEditPassword(!showEditPassword)}
                aria-label={
                  showEditPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'
                }
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 focus:outline-none"
                tabIndex={-1}
              >
                {showEditPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              Minimal 6 karakter bila diisi. Kata sandi baru akan ditampilkan sekali setelah disimpan.
            </p>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isEditing}
              onClick={() => {
                setEditNewPassword('');
                setShowEditPassword(false);
                setEditTargetUser(null);
              }}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isEditing}>
              {isEditing ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Reset / Ubah Sandi */}
      <Modal
        isOpen={Boolean(resetTargetUser)}
        onClose={() => {
          if (!isResetting) {
            setResetCustomPassword('');
            setShowResetCustomPassword(false);
            setResetTargetUser(null);
          }
        }}
        title="Reset / Ubah Kata Sandi"
      >
        <div className="space-y-4 text-xs">
          {resetError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
              {resetError}
            </div>
          )}

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
            <p className="font-bold text-slate-900">{resetTargetUser?.nama}</p>
            <p className="font-mono text-[11px] text-slate-500 mt-0.5">
              {resetTargetUser?.email}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setResetMode('default');
                setResetError('');
              }}
              className={`p-2.5 rounded-lg border text-left transition ${
                resetMode === 'default'
                  ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Reset ke Default ({DEFAULT_PASSWORD})
            </button>
            <button
              type="button"
              onClick={() => {
                setResetMode('custom');
                setResetError('');
              }}
              className={`p-2.5 rounded-lg border text-left transition ${
                resetMode === 'custom'
                  ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Atur Sandi Baru Manual
            </button>
          </div>

          {resetMode === 'default' ? (
            <p className="text-slate-600">
              Kata sandi akun akan direset ke sandi awal{' '}
              <strong className="font-mono text-slate-900">{DEFAULT_PASSWORD}</strong> dan
              langsung ditampilkan setelah berhasil.
            </p>
          ) : (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Kata Sandi Baru *
              </label>
              <div className="relative">
                <input
                  type={showResetCustomPassword ? 'text' : 'password'}
                  value={resetCustomPassword}
                  onChange={(e) => setResetCustomPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full border border-slate-300 rounded-lg pl-3 pr-9 py-2 outline-none focus:ring-1 focus:ring-blue-600 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowResetCustomPassword(!showResetCustomPassword)}
                  aria-label={
                    showResetCustomPassword
                      ? 'Sembunyikan kata sandi'
                      : 'Lihat kata sandi'
                  }
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 focus:outline-none"
                  tabIndex={-1}
                >
                  {showResetCustomPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isResetting}
              onClick={() => {
                setResetCustomPassword('');
                setShowResetCustomPassword(false);
                setResetTargetUser(null);
              }}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={isResetting}
              onClick={handleConfirmResetDefault}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              {isResetting
                ? 'Menyimpan...'
                : resetMode === 'default'
                  ? 'Reset Sandi'
                  : 'Simpan Sandi Baru'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Hasil Password Baru (Sementara & Tidak Disimpan ke Log/Storage) */}
      <Modal
        isOpen={Boolean(passwordResult)}
        onClose={handleClosePasswordResult}
        title="Kata Sandi Baru Diterapkan"
      >
        {passwordResult && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">{passwordResult.actionLabel}</p>
                <p className="text-[11px] text-emerald-800 mt-0.5">
                  Akun: <strong>{passwordResult.nama}</strong> ({passwordResult.email})
                </p>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">
                Kata Sandi Baru:
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type={showResultPassword ? 'text' : 'password'}
                    readOnly
                    value={passwordResult.password}
                    aria-label="Kata sandi baru"
                    className="w-full border border-slate-300 rounded-lg pl-3 pr-9 py-2 bg-slate-50 font-mono font-bold text-slate-900 outline-none select-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResultPassword(!showResultPassword)}
                    aria-label={
                      showResultPassword
                        ? 'Sembunyikan kata sandi'
                        : 'Tampilkan kata sandi'
                    }
                    className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-700 focus:outline-none"
                  >
                    {showResultPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleCopyResultPassword()}
                  leftIcon={
                    copiedResultPassword ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )
                  }
                >
                  {copiedResultPassword ? 'Tersalin' : 'Salin'}
                </Button>
              </div>
              <p className="text-[11px] text-amber-700 mt-1.5">
                Segera salin kata sandi ini sekarang. Kata sandi tidak disimpan dalam log aktivitas atau penyimpanan lokal setelah jendela ini ditutup.
              </p>
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleClosePasswordResult}
              >
                Tutup
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Konfirmasi Hapus Akun */}
      <Modal
        isOpen={Boolean(deleteTargetUser)}
        onClose={() => !isDeleting && setDeleteTargetUser(null)}
        title="Konfirmasi Hapus Akun"
      >
        <div className="space-y-4 text-xs">
          {deleteError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
              {deleteError}
            </div>
          )}
          <p className="text-slate-600 leading-relaxed">
            Apakah Anda yakin menghapus akun ini?
          </p>
          {deleteTargetUser && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-800">
              <p className="font-bold">{deleteTargetUser.nama}</p>
              <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                {deleteTargetUser.email}
              </p>
            </div>
          )}
          <div className="pt-2 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeleting}
              onClick={() => setDeleteTargetUser(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={isDeleting}
              onClick={handleConfirmDeleteUser}
              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
            >
              {isDeleting ? 'Menghapus...' : 'Ya, Hapus Akun'}
            </Button>
          </div>
        </div>
      </Modal>

      <UserImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        kecamatanList={kecamatanList}
        lembagaList={lembagaList}
        existingUsers={usersList}
        currentUser={currentUser}
        onImported={async (
          res: BulkImportResult,
          createdUsers: ImportedUserRecord[]
        ) => {
          if (createdUsers.length > 0) {
            clearDeletedKeys(
              createdUsers.flatMap((u) => [u.email || '', u.id || ''])
            );
            persistUsers([...createdUsers, ...usersList]);
          }
          await loadData();
          setImportResult(res);
          setIsImportResultOpen(true);
          if (res.insertedCount > 0) {
            showToast(
              `${res.insertedCount} akun baru berhasil diimpor ke sistem.`
            );
          }
        }}
      />

      <ImportResultModal
        isOpen={isImportResultOpen}
        onClose={() => setIsImportResultOpen(false)}
        title="Hasil Import Akun Pengguna"
        entityLabel="akun"
        result={importResult}
      />
    </AppLayout>
  );
}