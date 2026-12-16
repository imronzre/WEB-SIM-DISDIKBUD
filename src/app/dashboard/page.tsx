'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { flushSync } from 'react-dom';
import Link from 'next/link';
import {
  Users,
  School,
  CheckCircle2,
  AlertCircle,
  FileText,
  RotateCcw,
  Search,
  Building2,
  Download,
  ArrowRight,
  Printer,
  Pencil,
  Trash2,
  UploadCloud,
  Copy,
  Check,
  Phone,
  Mail,
  UserCheck,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, JenjangBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { LembagaImportModal } from '@/components/lembaga/LembagaImportModal';
import { ImportResultModal } from '@/components/ui/ImportResultModal';
import {
  TablePaginationControls,
  TableRowLimitBar,
} from '@/components/ui/TablePaginationControls';
import { exportTableToExcel } from '@/lib/excel';
import { AppDataStore } from '@/lib/store';
import {
  Lembaga,
  UserProfile,
  Kecamatan,
  PTK,
  Jenjang,
  StatusLembaga,
  BulkImportResult,
  normalizeRole,
  normalizeAdminKecamatanScope,
  getAdminKecamatanScopeLabel,
  isJenjangAllowedForScope,
} from '@/lib/types';

type JenjangType = 'KB' | 'TK' | 'SPS' | 'TPA';
type JenjangFilter = 'all' | JenjangType;
type LembagaJenjangFilter =
  | 'all'
  | 'TK'
  | 'PAUD'
  | 'Posyandu'
  | 'KB'
  | 'SPS'
  | 'TPA';
type BelumUnggahJenjangFilter =
  | 'all'
  | 'KB_PAUD'
  | 'SPS_POSYANDU'
  | 'TK'
  | 'PAUD'
  | 'Posyandu'
  | 'KB'
  | 'SPS'
  | 'TPA';

function normalizeRecapJenjang(raw?: string | null): JenjangType {
  const upper = String(raw || '').trim().toUpperCase();
  if (upper === 'PAUD' || upper === 'KB') return 'KB';
  if (upper === 'POSYANDU' || upper === 'SPS') return 'SPS';
  if (upper === 'TPA') return 'TPA';
  return 'TK';
}

function matchesBelumUnggahJenjang(
  lemJenjang: string | null | undefined,
  filter: BelumUnggahJenjangFilter
): boolean {
  if (filter === 'all') return true;
  if (filter === 'KB_PAUD') return normalizeRecapJenjang(lemJenjang) === 'KB';
  if (filter === 'SPS_POSYANDU') return normalizeRecapJenjang(lemJenjang) === 'SPS';
  if (filter === 'TK' || filter === 'TPA') {
    return normalizeRecapJenjang(lemJenjang) === filter;
  }
  return (
    String(lemJenjang || '').trim().toLowerCase() === filter.toLowerCase()
  );
}

function toWhatsAppUrl(phone?: string | null): string | null {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 8) return null;
  if (digits.startsWith('0')) return `https://wa.me/62${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Lanjutkan ke fallback textarea di bawah
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

interface KecamatanRecapRow {
  kecamatanId: string;
  kecamatanNama: string;
  jumlahLembaga: number;
  siswaKB: number;
  siswaTK: number;
  siswaSPS: number;
  siswaTPA: number;
  totalSiswa: number;
}

async function resolveOperatorSchool(
  user: UserProfile
): Promise<{ user: UserProfile; school: Lembaga | undefined }> {
  const syncedUser = await AppDataStore.ensureOperatorLembaga(user);
  const allLembaga = AppDataStore.getLembagaList();

  let school: Lembaga | undefined;
  if (syncedUser.lembaga_id) {
    school = allLembaga.find(
      (item) => String(item.id) === String(syncedUser.lembaga_id)
    );
  }
  if (!school && !syncedUser.lembaga_id && syncedUser.lembaga_nama) {
    const targetName = syncedUser.lembaga_nama.trim().toLowerCase();
    const targetKecId = syncedUser.kecamatan_id
      ? String(syncedUser.kecamatan_id)
      : '';
    school = allLembaga.find(
      (item) =>
        (item.nama ?? '').trim().toLowerCase() === targetName &&
        (!targetKecId || String(item.kecamatan_id) === targetKecId)
    );
  }

  return { user: syncedUser, school };
}

export default function DashboardPage() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [scopedLembaga, setScopedLembaga] = useState<Lembaga[]>([]);
  const [scopedKecamatan, setScopedKecamatan] = useState<Kecamatan[]>([]);

  const [focusedKec, setFocusedKec] = useState<string>('all');
  const [selectedJenjang, setSelectedJenjang] = useState<JenjangFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [lembagaSearch, setLembagaSearch] = useState<string>('');
  const [lembagaJenjang, setLembagaJenjang] =
    useState<LembagaJenjangFilter>('all');
  const [lembagaPage, setLembagaPage] = useState<number>(1);
  const [lembagaItemsPerPage, setLembagaItemsPerPage] = useState<number>(10);
  const [rekapPage, setRekapPage] = useState<number>(1);
  const [rekapItemsPerPage, setRekapItemsPerPage] = useState<number>(22);
  const [printSection, setPrintSection] = useState<'rekap' | 'lembaga' | 'distribusi'>('rekap');

  const handlePrintSection = (section: 'rekap' | 'lembaga' | 'distribusi') => {
    flushSync(() => {
      setPrintSection(section);
    });
    window.print();
  };

  // Modal Tambah / Edit / Hapus Lembaga langsung di Dashboard
  const [isLembagaModalOpen, setIsLembagaModalOpen] = useState(false);
  const [isLembagaImportOpen, setIsLembagaImportOpen] = useState(false);
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);
  const [isImportResultOpen, setIsImportResultOpen] = useState(false);
  const [editingLembaga, setEditingLembaga] = useState<Lembaga | null>(null);
  const [deleteLembagaTarget, setDeleteLembagaTarget] = useState<Lembaga | null>(null);
  const [isDeletingLembaga, setIsDeletingLembaga] = useState(false);
  const [deleteLembagaError, setDeleteLembagaError] = useState('');
  const [isSavingLembaga, setIsSavingLembaga] = useState(false);
  const [formNama, setFormNama] = useState('');
  const [formNpsn, setFormNpsn] = useState('');
  const [formJenjang, setFormJenjang] = useState<Jenjang>('TK');
  const [formKecamatanId, setFormKecamatanId] = useState('');
  const [formDesa, setFormDesa] = useState('');
  const [formAlamat, setFormAlamat] = useState('');
  const [formStatus, setFormStatus] = useState<StatusLembaga>('Swasta');
  const [formKontak, setFormKontak] = useState('');
  const [formAktif, setFormAktif] = useState(true);
  const [formError, setFormError] = useState('');

  const lembagaSectionRef = useRef<HTMLDivElement | null>(null);

  // Modal Daftar Lembaga Belum Unggah Data (untuk tindak lanjut / penagihan)
  const [isBelumUnggahModalOpen, setIsBelumUnggahModalOpen] = useState(false);
  const [belumUnggahSearch, setBelumUnggahSearch] = useState('');
  const [belumUnggahKecFilter, setBelumUnggahKecFilter] = useState('all');
  const [belumUnggahJenjangFilter, setBelumUnggahJenjangFilter] =
    useState<BelumUnggahJenjangFilter>('all');
  const [copiedBelumUnggahList, setCopiedBelumUnggahList] = useState(false);
  const [operatorUsers, setOperatorUsers] = useState<UserProfile[]>([]);
  const [isLoadingOperators, setIsLoadingOperators] = useState(false);
  const [ptkList, setPtkList] = useState<PTK[]>([]);

  const loadOperatorUsers = async (activeUser: UserProfile) => {
    const activeRole = normalizeRole(activeUser.role);
    if (activeRole === 'operator_sekolah') {
      setOperatorUsers([activeUser]);
      return;
    }

    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem('boyolali_users_list');
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) {
            setOperatorUsers(
              parsed.filter(
                (u: UserProfile) => normalizeRole(u.role) === 'operator_sekolah'
              )
            );
          }
        } catch {
          // Abaikan cache yang korup
        }
      }
    }

    setIsLoadingOperators(true);
    try {
      const res = await fetch('/api/pengguna', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.users)) {
        const operators = (data.users as UserProfile[]).filter(
          (u) => normalizeRole(u.role) === 'operator_sekolah'
        );
        setOperatorUsers(operators);
      }
    } catch {
      // Tetap gunakan cache lokal bila endpoint gagal diakses
    } finally {
      setIsLoadingOperators(false);
    }
  };

  const applyScopedDashboardData = async () => {
    let user = AppDataStore.getCurrentUser();
    const role = normalizeRole(user.role);

    if (role === 'admin_kecamatan') {
      user = await AppDataStore.ensureOperatorLembaga(user);
    }

    const allKec = AppDataStore.getKecamatan();
    const allLembaga = AppDataStore.getLembagaList();
    setPtkList(AppDataStore.getPTKList());

    if (role === 'operator_sekolah') {
      const { user: ensuredUser, school: resolvedSchool } = await resolveOperatorSchool(user);
      user = ensuredUser;
      setCurrentUser(user);

      const refreshedLembaga = AppDataStore.getLembagaList();
      const ownSchools = resolvedSchool
        ? refreshedLembaga.filter(
          (item) => String(item.id) === String(resolvedSchool.id)
        )
        : [];

      const kecIds = new Set<string>();
      for (const sch of ownSchools) {
        if (sch.kecamatan_id) kecIds.add(String(sch.kecamatan_id));
      }
      if (kecIds.size === 0 && user.kecamatan_id) {
        kecIds.add(String(user.kecamatan_id));
      }

      setScopedLembaga(ownSchools);
      setScopedKecamatan(allKec.filter((k) => kecIds.has(String(k.id))));
      setFocusedKec('all');
    } else if (role === 'admin_kecamatan') {
      setCurrentUser(user);
      const targetKecId = user.kecamatan_id ? String(user.kecamatan_id) : '';
      const targetKecName = (user.kecamatan_nama ?? '').trim().toLowerCase();
      const adminScope = normalizeAdminKecamatanScope(user.jenjang_scope);
      const kecSchools = allLembaga.filter(
        (item) =>
          ((targetKecId && String(item.kecamatan_id) === targetKecId) ||
            (targetKecName &&
              (item.kecamatan_nama ?? '').trim().toLowerCase() === targetKecName)) &&
          isJenjangAllowedForScope(item.jenjang, adminScope)
      );

      setScopedLembaga(kecSchools);
      setScopedKecamatan(
        allKec.filter(
          (k) =>
            (targetKecId && String(k.id) === targetKecId) ||
            (targetKecName &&
              (k.nama ?? '').trim().toLowerCase() === targetKecName)
        )
      );
      setFocusedKec(targetKecId || 'all');
    } else {
      setCurrentUser(user);
      setScopedLembaga(allLembaga);
      setScopedKecamatan(allKec);
      setFocusedKec('all');
    }
  };

  useEffect(() => {
    const init = async () => {
      await applyScopedDashboardData();
      await AppDataStore.syncFromSupabase();
      await applyScopedDashboardData();
    };
    void init();
  }, []);

  const role = currentUser ? normalizeRole(currentUser.role) : 'admin_dinas';
  const isAdminDinas = role === 'admin_dinas';

  const stats = useMemo(() => {
    let totalSiswa = 0;
    let siswaKB = 0;
    let siswaTK = 0;
    let siswaSPS = 0;
    let siswaTPA = 0;
    let lembagaSudahUnggah = 0;

    for (const lem of scopedLembaga) {
      const count = Number(lem.total_siswa ?? 0);
      totalSiswa += count;

      const j = normalizeRecapJenjang(lem.jenjang);
      if (j === 'KB') siswaKB += count;
      else if (j === 'TK') siswaTK += count;
      else if (j === 'SPS') siswaSPS += count;
      else if (j === 'TPA') siswaTPA += count;

      if (lem.last_upload || count > 0) {
        lembagaSudahUnggah += 1;
      }
    }

    const totalLembaga = scopedLembaga.length;
    const lembagaBelumUnggah = Math.max(0, totalLembaga - lembagaSudahUnggah);
    const persenSudahUnggah =
      totalLembaga > 0
        ? Math.round((lembagaSudahUnggah / totalLembaga) * 100)
        : 0;

    return {
      totalLembaga,
      totalSiswa,
      siswaTK,
      siswaKB,
      siswaSPS,
      siswaTPA,
      lembagaSudahUnggah,
      lembagaBelumUnggah,
      persenSudahUnggah,
    };
  }, [scopedLembaga]);

  const recapScopedLembaga = useMemo(() => {
    return scopedLembaga.filter((item) => {
      if (
        isAdminDinas &&
        focusedKec !== 'all' &&
        String(item.kecamatan_id) !== focusedKec
      ) {
        return false;
      }
      if (
        selectedJenjang !== 'all' &&
        normalizeRecapJenjang(item.jenjang) !== selectedJenjang
      ) {
        return false;
      }
      return true;
    });
  }, [scopedLembaga, isAdminDinas, focusedKec, selectedJenjang]);

  const filteredLembaga = useMemo(() => {
    const q = lembagaSearch.trim().toLowerCase();
    return scopedLembaga.filter((item) => {
      if (
        isAdminDinas &&
        focusedKec !== 'all' &&
        String(item.kecamatan_id) !== focusedKec
      ) {
        return false;
      }
      if (
        lembagaJenjang !== 'all' &&
        String(item.jenjang || '').trim().toLowerCase() !==
          lembagaJenjang.toLowerCase()
      ) {
        return false;
      }
      if (q) {
        const namaMatch = (item.nama ?? '').toLowerCase().includes(q);
        const npsnMatch = (item.npsn ?? '').toLowerCase().includes(q);
        const desaMatch = (item.desa ?? '').toLowerCase().includes(q);
        if (!namaMatch && !npsnMatch && !desaMatch) {
          return false;
        }
      }
      return true;
    });
  }, [scopedLembaga, isAdminDinas, focusedKec, lembagaJenjang, lembagaSearch]);

  const lembagaTotalPages = Math.ceil(filteredLembaga.length / lembagaItemsPerPage) || 1;
  const safeLembagaPage = Math.min(lembagaPage, lembagaTotalPages);
  const paginatedLembaga = filteredLembaga.slice(
    (safeLembagaPage - 1) * lembagaItemsPerPage,
    safeLembagaPage * lembagaItemsPerPage
  );

  const kecamatanRecapRows: KecamatanRecapRow[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const targetKecamatan = scopedKecamatan.filter((k) => {
      if (
        isAdminDinas &&
        focusedKec !== 'all' &&
        String(k.id) !== focusedKec
      ) {
        return false;
      }
      if (q && !(k.nama ?? '').toLowerCase().includes(q)) return false;
      return true;
    });

    return targetKecamatan.map((kec) => {
      const lembagaInKec = recapScopedLembaga.filter(
        (l) => String(l.kecamatan_id) === String(kec.id)
      );

      let sKB = 0;
      let sTK = 0;
      let sSPS = 0;
      let sTPA = 0;

      for (const lem of lembagaInKec) {
        const count = Number(lem.total_siswa ?? 0);
        const j = normalizeRecapJenjang(lem.jenjang);
        if (j === 'KB') sKB += count;
        else if (j === 'TK') sTK += count;
        else if (j === 'SPS') sSPS += count;
        else if (j === 'TPA') sTPA += count;
      }

      const totalSiswa = sKB + sTK + sSPS + sTPA;

      return {
        kecamatanId: String(kec.id),
        kecamatanNama: kec.nama,
        jumlahLembaga: lembagaInKec.length,
        siswaKB: sKB,
        siswaTK: sTK,
        siswaSPS: sSPS,
        siswaTPA: sTPA,
        totalSiswa,
      };
    });
  }, [scopedKecamatan, recapScopedLembaga, isAdminDinas, focusedKec, searchQuery]);

  const recapTotals = useMemo(() => {
    return kecamatanRecapRows.reduce(
      (acc, row) => ({
        jumlahLembaga: acc.jumlahLembaga + row.jumlahLembaga,
        siswaKB: acc.siswaKB + row.siswaKB,
        siswaTK: acc.siswaTK + row.siswaTK,
        siswaSPS: acc.siswaSPS + row.siswaSPS,
        siswaTPA: acc.siswaTPA + row.siswaTPA,
        totalSiswa: acc.totalSiswa + row.totalSiswa,
      }),
      {
        jumlahLembaga: 0,
        siswaKB: 0,
        siswaTK: 0,
        siswaSPS: 0,
        siswaTPA: 0,
        totalSiswa: 0,
      }
    );
  }, [kecamatanRecapRows]);

  const rekapTotalPages = Math.max(
    1,
    Math.ceil(kecamatanRecapRows.length / Math.max(1, rekapItemsPerPage))
  );
  const safeRekapPage = Math.min(rekapPage, rekapTotalPages);
  const paginatedRekapRows = kecamatanRecapRows.slice(
    (safeRekapPage - 1) * rekapItemsPerPage,
    safeRekapPage * rekapItemsPerPage
  );

  useEffect(() => {
    setRekapPage(1);
  }, [searchQuery, selectedJenjang, focusedKec]);

  useEffect(() => {
    setLembagaPage(1);
  }, [lembagaSearch, lembagaJenjang, focusedKec]);

  const belumUnggahLembaga = useMemo(
    () =>
      scopedLembaga.filter(
        (lem) => !lem.last_upload && Number(lem.total_siswa ?? 0) === 0
      ),
    [scopedLembaga]
  );

  const ptkContactByLembagaId = useMemo(() => {
    const map = new Map<
      string,
      { nama: string; jabatan: string; no_whatsapp: string }
    >();
    for (const p of ptkList) {
      const lid = p.lembaga_id ? String(p.lembaga_id) : '';
      const wa = String(p.no_whatsapp || '').trim();
      if (!lid || !wa || wa === '-') continue;
      const existing = map.get(lid);
      const isKepsek =
        String(p.jabatan || '').trim().toLowerCase() === 'kepala sekolah';
      if (!existing || (isKepsek && existing.jabatan.toLowerCase() !== 'kepala sekolah')) {
        map.set(lid, {
          nama: String(p.nama || '').trim(),
          jabatan: String(p.jabatan || 'PTK').trim(),
          no_whatsapp: wa,
        });
      }
    }
    return map;
  }, [ptkList]);

  const enrichedBelumUnggahList = useMemo(() => {
    const byId = new Map<string, UserProfile[]>();
    const byNameKec = new Map<string, UserProfile[]>();
    const byName = new Map<string, UserProfile[]>();

    for (const u of operatorUsers) {
      if (u.lembaga_id) {
        const idKey = String(u.lembaga_id);
        const list = byId.get(idKey) || [];
        list.push(u);
        byId.set(idKey, list);
      }
      const lemName = (u.lembaga_nama || '').trim().toLowerCase();
      if (lemName) {
        const kecKey = `${lemName}__${String(u.kecamatan_id || '')}`;
        const nkList = byNameKec.get(kecKey) || [];
        nkList.push(u);
        byNameKec.set(kecKey, nkList);

        const nList = byName.get(lemName) || [];
        nList.push(u);
        byName.set(lemName, nList);
      }
    }

    return belumUnggahLembaga.map((lem) => {
      const lemId = String(lem.id);
      const lemName = (lem.nama || '').trim().toLowerCase();
      const kecKey = `${lemName}__${String(lem.kecamatan_id || '')}`;
      const rawMatches = [
        ...(byId.get(lemId) || []),
        ...(byNameKec.get(kecKey) || []),
        ...(!lem.kecamatan_id ? byName.get(lemName) || [] : []),
      ];

      const seenUserKeys = new Set<string>();
      const operators: UserProfile[] = [];
      for (const op of rawMatches) {
        const dedupeKey = String(op.id || op.email || '').toLowerCase();
        if (!dedupeKey || seenUserKeys.has(dedupeKey)) continue;
        seenUserKeys.add(dedupeKey);
        operators.push(op);
      }

      const ptkContact = ptkContactByLembagaId.get(lemId);
      const kontakLembaga = String(lem.kontak || '').trim();
      const kontakPtk = ptkContact?.no_whatsapp || '';

      return {
        lembaga: lem,
        operators,
        ptkContact,
        primaryContact:
          kontakLembaga && kontakLembaga !== '-'
            ? kontakLembaga
            : kontakPtk,
      };
    });
  }, [belumUnggahLembaga, operatorUsers, ptkContactByLembagaId]);

  const filteredBelumUnggahList = useMemo(() => {
    const q = belumUnggahSearch.trim().toLowerCase();
    return enrichedBelumUnggahList.filter(({ lembaga: lem, operators, ptkContact }) => {
      if (
        isAdminDinas &&
        belumUnggahKecFilter !== 'all' &&
        String(lem.kecamatan_id) !== belumUnggahKecFilter
      ) {
        return false;
      }
      if (!matchesBelumUnggahJenjang(lem.jenjang, belumUnggahJenjangFilter)) {
        return false;
      }
      if (q) {
        const lemMatch =
          (lem.nama || '').toLowerCase().includes(q) ||
          (lem.npsn || '').toLowerCase().includes(q) ||
          (lem.desa || '').toLowerCase().includes(q) ||
          (lem.kecamatan_nama || '').toLowerCase().includes(q) ||
          (lem.kontak || '').toLowerCase().includes(q);
        const opMatch = operators.some(
          (op) =>
            (op.nama || '').toLowerCase().includes(q) ||
            (op.email || '').toLowerCase().includes(q)
        );
        const ptkMatch =
          (ptkContact?.nama || '').toLowerCase().includes(q) ||
          (ptkContact?.no_whatsapp || '').toLowerCase().includes(q);
        if (!lemMatch && !opMatch && !ptkMatch) {
          return false;
        }
      }
      return true;
    });
  }, [
    enrichedBelumUnggahList,
    isAdminDinas,
    belumUnggahKecFilter,
    belumUnggahJenjangFilter,
    belumUnggahSearch,
  ]);

  if (!currentUser) return null;

  const ownSchool = role === 'operator_sekolah' ? scopedLembaga[0] : undefined;
  const adminKecScope =
    role === 'admin_kecamatan'
      ? normalizeAdminKecamatanScope(currentUser.jenjang_scope)
      : null;
  const adminKecScopeLabel = getAdminKecamatanScopeLabel(adminKecScope);

  const focusedKecObj = scopedKecamatan.find(
    (k) => String(k.id) === String(focusedKec)
  );
  const activeScopeLabel =
    role === 'operator_sekolah'
      ? ownSchool?.nama || currentUser.lembaga_nama || currentUser.nama || 'Lembaga'
      : role === 'admin_kecamatan'
        ? `Kecamatan ${currentUser.kecamatan_nama || scopedKecamatan[0]?.nama || '-'}${
            adminKecScopeLabel ? ` (${adminKecScopeLabel})` : ''
          }`
        : focusedKec !== 'all' && focusedKecObj
          ? `Kecamatan ${focusedKecObj.nama}`
          : 'Kabupaten Boyolali';
  const rekapExportTitle = `REKAPITULASI DATA LEMBAGA & SISWA PER KECAMATAN — ${activeScopeLabel}${
    selectedJenjang !== 'all' ? ` (JENJANG ${selectedJenjang})` : ''
  }`;
  const lembagaExportTitle = `RINCIAN DATA LEMBAGA / SEKOLAH PAUDNI — ${activeScopeLabel}${
    lembagaJenjang !== 'all' ? ` (JENJANG ${lembagaJenjang})` : ''
  }`;
  const distribusiPrintTitle = `DISTRIBUSI PESERTA DIDIK PER JENJANG PENDIDIKAN — ${activeScopeLabel}`;

  const handleResetFilters = () => {
    if (isAdminDinas) {
      setFocusedKec('all');
    }
    setSelectedJenjang('all');
    setSearchQuery('');
  };

  const handleOpenBelumUnggahModal = () => {
    const initialKec =
      isAdminDinas && focusedKec !== 'all' ? focusedKec : 'all';
    let initialJenjang: BelumUnggahJenjangFilter = 'all';
    if (lembagaJenjang !== 'all') {
      initialJenjang = lembagaJenjang;
    } else if (selectedJenjang === 'KB') {
      initialJenjang = 'KB_PAUD';
    } else if (selectedJenjang === 'SPS') {
      initialJenjang = 'SPS_POSYANDU';
    } else if (selectedJenjang === 'TK' || selectedJenjang === 'TPA') {
      initialJenjang = selectedJenjang;
    }

    setBelumUnggahKecFilter(initialKec);
    setBelumUnggahJenjangFilter(initialJenjang);
    setBelumUnggahSearch('');
    setCopiedBelumUnggahList(false);
    setPtkList(AppDataStore.getPTKList());
    setIsBelumUnggahModalOpen(true);
    void loadOperatorUsers(currentUser);
  };

  const handleResetBelumUnggahFilters = () => {
    if (isAdminDinas) {
      setBelumUnggahKecFilter('all');
    }
    setBelumUnggahJenjangFilter('all');
    setBelumUnggahSearch('');
  };

  const hasBelumUnggahModalFilter =
    (isAdminDinas && belumUnggahKecFilter !== 'all') ||
    belumUnggahJenjangFilter !== 'all' ||
    belumUnggahSearch.trim().length > 0;

  const belumUnggahModalKecName =
    isAdminDinas && belumUnggahKecFilter !== 'all'
      ? `Kec. ${
          scopedKecamatan.find((k) => String(k.id) === belumUnggahKecFilter)
            ?.nama || '-'
        }`
      : role === 'admin_kecamatan'
        ? `Kec. ${currentUser.kecamatan_nama || scopedKecamatan[0]?.nama || '-'}${
            adminKecScopeLabel ? ` (${adminKecScopeLabel})` : ''
          }`
        : 'Semua Kecamatan';

  const handleCopyBelumUnggahList = async () => {
    if (filteredBelumUnggahList.length === 0) return;

    const lines: string[] = [
      `DAFTAR LEMBAGA BELUM UNGGAH DATA (${filteredBelumUnggahList.length} Lembaga)`,
      `Cakupan: ${belumUnggahModalKecName} | Jenjang: ${
        belumUnggahJenjangFilter === 'all'
          ? 'Semua Jenjang'
          : belumUnggahJenjangFilter === 'KB_PAUD'
            ? 'KB / PAUD'
            : belumUnggahJenjangFilter === 'SPS_POSYANDU'
              ? 'SPS / Posyandu'
              : belumUnggahJenjangFilter
      }`,
      '',
    ];

    filteredBelumUnggahList.forEach(
      ({ lembaga: lem, operators, ptkContact, primaryContact }, idx) => {
        const opText =
          operators.length > 0
            ? operators
                .map((op) =>
                  op.email ? `${op.nama} (${op.email})` : op.nama
                )
                .join(', ')
            : 'Belum ada akun operator';
        const kontakText = primaryContact
          ? primaryContact
          : ptkContact?.no_whatsapp || '-';
        lines.push(
          `${idx + 1}. ${lem.nama} (${lem.jenjang} - ${lem.status}${
            lem.aktif ? '' : ', Nonaktif'
          })`,
          `   Kecamatan: ${lem.kecamatan_nama || '-'} | Desa: ${
            lem.desa || '-'
          } | NPSN: ${lem.npsn || '-'}`,
          `   Operator: ${opText}`,
          `   Kontak: ${kontakText}`
        );
      }
    );

    const ok = await copyTextToClipboard(lines.join('\n'));
    if (ok) {
      setCopiedBelumUnggahList(true);
      setTimeout(() => setCopiedBelumUnggahList(false), 2500);
    }
  };

  const handleExportBelumUnggahExcel = () => {
    const rows: (string | number)[][] = filteredBelumUnggahList.map(
      ({ lembaga: lem, operators, ptkContact, primaryContact }, idx) => [
        idx + 1,
        lem.nama,
        lem.npsn || '-',
        lem.jenjang,
        `${lem.status}${lem.aktif ? '' : ' (Nonaktif)'}`,
        lem.kecamatan_nama || '-',
        lem.desa || '-',
        operators.length > 0
          ? operators.map((op) => op.nama).join(', ')
          : 'Belum ada akun',
        operators.length > 0
          ? operators.map((op) => op.email).filter(Boolean).join(', ') || '-'
          : '-',
        primaryContact || ptkContact?.no_whatsapp || '-',
      ]
    );

    const tanggal = new Date().toISOString().slice(0, 10);
    exportTableToExcel({
      title: `DAFTAR LEMBAGA BELUM UNGGAH DATA — ${belumUnggahModalKecName.toUpperCase()}`,
      sheetName: 'Belum Unggah Data',
      fileName: `Lembaga_Belum_Unggah_Data_${tanggal}.xlsx`,
      headers: [
        'No',
        'Nama Lembaga',
        'NPSN',
        'Jenjang',
        'Status',
        'Kecamatan',
        'Desa',
        'Nama Operator',
        'Email Operator',
        'Kontak (Telp / WA)',
      ],
      rows,
      colWidths: [6, 30, 14, 10, 14, 18, 18, 24, 28, 18],
    });
  };

  const handleResetLembagaFilters = () => {
    if (isAdminDinas) {
      setFocusedKec('all');
    }
    setLembagaJenjang('all');
    setLembagaSearch('');
  };

  const hasLembagaFilter =
    (isAdminDinas && focusedKec !== 'all') ||
    lembagaJenjang !== 'all' ||
    lembagaSearch.trim().length > 0;

  const handleFocusKecamatanLembaga = (kecamatanId: string) => {
    if (!isAdminDinas) return;
    setFocusedKec(kecamatanId);
    lembagaSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const handleOpenEditLembaga = (lem: Lembaga) => {
    setEditingLembaga(lem);
    setFormNama(lem.nama);
    setFormNpsn(lem.npsn || '');
    setFormJenjang(lem.jenjang);
    setFormKecamatanId(lem.kecamatan_id ? String(lem.kecamatan_id) : '');
    setFormDesa(lem.desa || '');
    setFormAlamat(lem.alamat || '');
    setFormStatus(lem.status);
    setFormKontak(lem.kontak || '');
    setFormAktif(lem.aktif);
    setFormError('');
    setIsLembagaModalOpen(true);
  };

  const handleSaveLembaga = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLembaga || isSavingLembaga) return;
    setFormError('');

    if (!formNama.trim()) {
      setFormError('Nama lembaga wajib diisi.');
      return;
    }
    if (!formDesa.trim() || !formAlamat.trim()) {
      setFormError('Desa dan alamat lengkap wajib diisi.');
      return;
    }

    setIsSavingLembaga(true);
    try {
      await AppDataStore.saveLembaga(
        {
          id: editingLembaga ? editingLembaga.id : undefined,
          nama: formNama.trim(),
          npsn: formNpsn.trim() || null,
          jenjang: formJenjang,
          kecamatan_id: formKecamatanId || null,
          desa: formDesa.trim(),
          alamat: formAlamat.trim(),
          status: formStatus,
          kontak: formKontak.trim() || null,
          aktif: formAktif,
        },
        currentUser
      );
      await AppDataStore.syncFromSupabase(true);
      setIsLembagaModalOpen(false);
      await applyScopedDashboardData();
    } catch (err: any) {
      setFormError(err?.message || 'Gagal menyimpan data lembaga.');
    } finally {
      setIsSavingLembaga(false);
    }
  };

  const handleConfirmDeleteLembaga = async () => {
    if (!deleteLembagaTarget || isDeletingLembaga) return;
    setDeleteLembagaError('');
    setIsDeletingLembaga(true);
    try {
      await AppDataStore.deleteLembaga(deleteLembagaTarget.id, currentUser);
      setDeleteLembagaTarget(null);
      await applyScopedDashboardData();
    } catch (err: any) {
      setDeleteLembagaError(err?.message || 'Gagal menghapus data lembaga.');
    } finally {
      setIsDeletingLembaga(false);
    }
  };

  const handleExportRekapKecamatanExcel = () => {
    const rows: (string | number)[][] = kecamatanRecapRows.map((r, idx) => [
      idx + 1,
      r.kecamatanNama,
      r.jumlahLembaga,
      r.siswaKB,
      r.siswaTK,
      r.siswaSPS,
      r.siswaTPA,
      r.totalSiswa,
    ]);

    rows.push([
      recapTotals.jumlahLembaga > 0 || recapTotals.totalSiswa > 0
        ? rows.length + 1
        : 0,
      'Total Keseluruhan',
      recapTotals.jumlahLembaga,
      recapTotals.siswaKB,
      recapTotals.siswaTK,
      recapTotals.siswaSPS,
      recapTotals.siswaTPA,
      recapTotals.totalSiswa,
    ]);

    const jenjangTag = selectedJenjang === 'all' ? 'Semua' : selectedJenjang;
    const tanggal = new Date().toISOString().slice(0, 10);
    exportTableToExcel({
      title: rekapExportTitle,
      sheetName: 'Rekap Kecamatan',
      fileName: `Rekap_Kecamatan_PAUDNI_${jenjangTag}_${tanggal}.xlsx`,
      headers: [
        'No',
        'Kecamatan',
        'Jumlah Lembaga',
        'Siswa KB',
        'Siswa TK',
        'Siswa SPS',
        'Siswa TPA',
        'Total Siswa',
      ],
      rows,
      colWidths: [6, 24, 16, 12, 12, 12, 12, 14],
    });
  };

  const handleExportLembagaExcel = () => {
    const rows: (string | number)[][] = filteredLembaga.map((lem, idx) => [
      idx + 1,
      lem.nama,
      lem.npsn || '-',
      lem.jenjang,
      lem.kecamatan_nama || '-',
      lem.desa || '-',
      Number(lem.total_siswa ?? 0),
    ]);

    const jenjangTag = lembagaJenjang === 'all' ? 'Semua' : lembagaJenjang;
    const tanggal = new Date().toISOString().slice(0, 10);
    exportTableToExcel({
      title: lembagaExportTitle,
      sheetName: 'Rincian Lembaga',
      fileName: `Rincian_Lembaga_PAUDNI_${jenjangTag}_${tanggal}.xlsx`,
      headers: [
        'No',
        'Nama Lembaga',
        'NPSN',
        'Jenjang',
        'Kecamatan',
        'Desa',
        'Jumlah Siswa',
      ],
      rows,
      colWidths: [6, 30, 14, 10, 18, 18, 14],
    });
  };

  const hasActiveFilter =
    (isAdminDinas && focusedKec !== 'all') ||
    selectedJenjang !== 'all' ||
    searchQuery.trim().length > 0;

  return (
    <AppLayout
      title="Dashboard Rekapitulasi Data"
      subtitle={
        role === 'admin_dinas'
          ? 'Ringkasan data peserta didik dan rekapitulasi 22 kecamatan se-Kabupaten Boyolali'
          : role === 'admin_kecamatan'
            ? `Rekapitulasi dan data lembaga${adminKecScopeLabel ? ` naungan ${adminKecScopeLabel}` : ''} di Kecamatan ${currentUser.kecamatan_nama || ''}`
            : `Rekapitulasi & pengelolaan data ${ownSchool?.nama || currentUser.lembaga_nama || currentUser.nama || 'lembaga yang Anda ampu'}`
      }
    >
      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 no-print">
        <Card className="border-blue-100 bg-gradient-to-br from-white to-blue-50/40">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Peserta Didik
              </p>
              <h3 className="text-3xl font-extrabold text-blue-900 mt-1">
                {stats.totalSiswa.toLocaleString('id-ID')}
              </h3>
              <p className="text-[11px] text-blue-700 font-medium mt-1">
                {adminKecScope === 'tk'
                  ? `TK: ${stats.siswaTK} (Naungan TK)`
                  : adminKecScope === 'kb_sps_tpa'
                    ? `KB: ${stats.siswaKB} • SPS: ${stats.siswaSPS} • TPA: ${stats.siswaTPA}`
                    : `KB: ${stats.siswaKB} • TK: ${stats.siswaTK} • SPS: ${stats.siswaSPS} • TPA: ${stats.siswaTPA}`}
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
              <Users className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-indigo-100 bg-gradient-to-br from-white to-indigo-50/40">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Lembaga
              </p>
              <h3 className="text-3xl font-extrabold text-indigo-900 mt-1">
                {stats.totalLembaga}
              </h3>
              <p className="text-[11px] text-indigo-600 mt-1">
                {role === 'operator_sekolah'
                  ? 'Lembaga yang Anda ampu'
                  : adminKecScope === 'tk'
                    ? 'Khusus jenjang TK'
                    : adminKecScope === 'kb_sps_tpa'
                      ? 'Gabungan KB, SPS, dan TPA'
                      : 'KB, TK, SPS, dan TPA'}
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
              <School className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-emerald-100 bg-gradient-to-br from-white to-emerald-50/40">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Sudah Mengunggah
              </p>
              <h3 className="text-3xl font-extrabold text-emerald-800 mt-1">
                {stats.lembagaSudahUnggah}
              </h3>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="text-xs font-bold text-emerald-700">
                  {stats.persenSudahUnggah}%
                </span>
                <span className="text-[11px] text-slate-500">Kepatuhan data</span>
              </div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
              <CheckCircle2 className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card
          role="button"
          tabIndex={0}
          onClick={handleOpenBelumUnggahModal}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleOpenBelumUnggahModal();
            }
          }}
          aria-label={`Lihat daftar ${stats.lembagaBelumUnggah} lembaga yang belum unggah data`}
          className="border-amber-200/80 bg-gradient-to-br from-white to-amber-50/50 cursor-pointer transition-all duration-150 hover:border-amber-400 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 group"
        >
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Belum Unggah Data
              </p>
              <h3 className="text-3xl font-extrabold text-amber-900 mt-1">
                {stats.lembagaBelumUnggah}
              </h3>
              <p className="text-[11px] text-amber-700 mt-1 inline-flex items-center gap-1 font-medium group-hover:text-amber-900 group-hover:underline">
                <span>
                  {stats.lembagaBelumUnggah > 0
                    ? 'Klik untuk daftar penagihan'
                    : 'Klik untuk cek rincian'}
                </span>
                <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20 transition-transform group-hover:scale-105">
              <AlertCircle className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content (Full-Width Compact Layout) */}
      <div className="space-y-6">
          <Card
            className={`overflow-hidden print:border-none print:shadow-none ${
              printSection === 'rekap' ? '' : 'print:hidden'
            }`}
          >
            <div className="p-5 border-b border-slate-100 space-y-3.5 no-print">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    {role === 'operator_sekolah'
                      ? '1. Rekapitulasi Kecamatan Lembaga Anda'
                      : role === 'admin_kecamatan'
                        ? `1. Rekapitulasi Kecamatan ${currentUser.kecamatan_nama || ''}${
                            adminKecScopeLabel ? ` (${adminKecScopeLabel})` : ''
                          }`
                        : '1. Rekapitulasi Data Lembaga & Siswa per Kecamatan'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed no-print">
                    {isAdminDinas
                      ? 'Klik jumlah lembaga untuk daftar sekolah, atau klik jumlah siswa per jenjang untuk rincian siswa'
                      : 'Menampilkan data rekapitulasi khusus sekolah/wilayah yang diampu akun ini'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap no-print">
                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition whitespace-nowrap no-print"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset
                    </button>
                  )}
                  <Badge variant="info" className="whitespace-nowrap">
                    {kecamatanRecapRows.length} Kecamatan
                  </Badge>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExportRekapKecamatanExcel}
                    className="no-print"
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                  >
                    Ekspor Excel
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handlePrintSection('rekap')}
                    className="no-print"
                    leftIcon={<Printer className="w-3.5 h-3.5" />}
                  >
                    Cetak PDF
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 no-print">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama kecamatan..."
                    aria-label="Cari kecamatan"
                    className="w-full text-xs border border-slate-200 rounded-lg pl-8 pr-3 py-2 bg-slate-50/70 focus:bg-white text-slate-700 focus:ring-1 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                  />
                </div>

                <div>
                  <select
                    value={selectedJenjang}
                    onChange={(e) =>
                      setSelectedJenjang(e.target.value as JenjangFilter)
                    }
                    aria-label="Jenjang Pendidikan"
                    className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2 bg-slate-50/70 focus:bg-white text-slate-700 focus:ring-1 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                  >
                    <option value="all">
                      {adminKecScope === 'tk'
                        ? 'Semua (Khusus TK)'
                        : adminKecScope === 'kb_sps_tpa'
                          ? 'Semua (KB, SPS, TPA)'
                          : 'Semua Jenjang'}
                    </option>
                    {adminKecScope !== 'tk' && (
                      <option value="KB">KB (Kelompok Bermain)</option>
                    )}
                    {adminKecScope !== 'kb_sps_tpa' && (
                      <option value="TK">TK (Taman Kanak-Kanak)</option>
                    )}
                    {adminKecScope !== 'tk' && (
                      <>
                        <option value="SPS">SPS (Satuan PAUD Sejenis)</option>
                        <option value="TPA">TPA (Taman Penitipan Anak)</option>
                      </>
                    )}
                  </select>
                </div>
              </div>
            </div>

            <TableRowLimitBar
              currentPage={safeRekapPage}
              totalPages={rekapTotalPages}
              totalItems={kecamatanRecapRows.length}
              itemsPerPage={rekapItemsPerPage}
              onItemsPerPageChange={(next) => {
                setRekapItemsPerPage(next);
                setRekapPage(1);
              }}
              itemLabel="kecamatan"
            />

            <CardContent className="p-0 overflow-x-auto">
              <h2 className="hidden print:block text-xs font-bold uppercase tracking-tight text-slate-900 mb-2">
                {rekapExportTitle}
              </h2>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <th
                      rowSpan={2}
                      className="py-2.5 px-3 border-r border-slate-200 text-center w-11"
                    >
                      No
                    </th>
                    <th
                      rowSpan={2}
                      className="py-2.5 px-4 border-r border-slate-200"
                    >
                      Kecamatan
                    </th>
                    <th
                      rowSpan={2}
                      className="py-2.5 px-3 border-r border-slate-200 text-center"
                    >
                      Jumlah Lembaga
                    </th>
                    <th
                      colSpan={4}
                      className="py-2 px-3 border-b border-r border-slate-200 text-center bg-blue-50/60 text-blue-900"
                    >
                      Jumlah Siswa Per Jenjang
                    </th>
                    <th
                      rowSpan={2}
                      className="py-2.5 px-3 text-center bg-slate-50"
                    >
                      Total Siswa
                    </th>
                  </tr>
                  <tr className="bg-blue-50/30 border-b border-slate-200 text-slate-700 font-semibold">
                    <th className="py-2 px-3 border-r border-slate-200 text-center">
                      KB / PAUD
                    </th>
                    <th className="py-2 px-3 border-r border-slate-200 text-center">
                      TK
                    </th>
                    <th className="py-2 px-3 border-r border-slate-200 text-center">
                      SPS / Posyandu
                    </th>
                    <th className="py-2 px-3 border-r border-slate-200 text-center">
                      TPA
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {kecamatanRecapRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-slate-400"
                      >
                        Tidak ada data kecamatan yang sesuai dengan filter/cakupan akun.
                      </td>
                    </tr>
                  ) : (
                    <>
                      {paginatedRekapRows.map((row, idx) => (
                        <tr
                          key={row.kecamatanId}
                          className="hover:bg-slate-50/90 transition print:hidden"
                        >
                          <td className="py-2.5 px-3 border-r border-slate-100 text-center text-slate-500">
                            {(safeRekapPage - 1) * rekapItemsPerPage + idx + 1}
                          </td>
                          <td className="py-2.5 px-4 border-r border-slate-100 font-semibold text-slate-800">
                            {row.kecamatanNama || '-'}
                          </td>

                          <td className="py-2.5 px-3 border-r border-slate-100 text-center">
                            {row.jumlahLembaga > 0 ? (
                              isAdminDinas ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleFocusKecamatanLembaga(row.kecamatanId)
                                  }
                                  title={`Lihat ${row.jumlahLembaga} lembaga di Kec. ${row.kecamatanNama}`}
                                  className="inline-flex items-center justify-center min-w-[2rem] px-2 py-0.5 rounded-md font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 hover:underline transition"
                                >
                                  {row.jumlahLembaga}
                                </button>
                              ) : (
                                <span className="font-semibold text-slate-700">
                                  {row.jumlahLembaga}
                                </span>
                              )
                            ) : (
                              <span className="text-slate-400">0</span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 border-r border-slate-100 text-center">
                            {row.siswaKB > 0 ? (
                              isAdminDinas ? (
                                <Link
                                  href={`/siswa?kecamatan_id=${row.kecamatanId}&jenjang=KB`}
                                  title={`Lihat data siswa KB di Kec. ${row.kecamatanNama}`}
                                  className="font-semibold text-purple-700 hover:underline"
                                >
                                  {row.siswaKB.toLocaleString('id-ID')}
                                </Link>
                              ) : (
                                <span className="font-semibold text-purple-700">
                                  {row.siswaKB.toLocaleString('id-ID')}
                                </span>
                              )
                            ) : (
                              <span className="text-slate-400">0</span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 border-r border-slate-100 text-center">
                            {row.siswaTK > 0 ? (
                              isAdminDinas ? (
                                <Link
                                  href={`/siswa?kecamatan_id=${row.kecamatanId}&jenjang=TK`}
                                  title={`Lihat data siswa TK di Kec. ${row.kecamatanNama}`}
                                  className="font-semibold text-blue-700 hover:underline"
                                >
                                  {row.siswaTK.toLocaleString('id-ID')}
                                </Link>
                              ) : (
                                <span className="font-semibold text-blue-700">
                                  {row.siswaTK.toLocaleString('id-ID')}
                                </span>
                              )
                            ) : (
                              <span className="text-slate-400">0</span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 border-r border-slate-100 text-center">
                            {row.siswaSPS > 0 ? (
                              isAdminDinas ? (
                                <Link
                                  href={`/siswa?kecamatan_id=${row.kecamatanId}&jenjang=SPS`}
                                  title={`Lihat data siswa SPS di Kec. ${row.kecamatanNama}`}
                                  className="font-semibold text-amber-700 hover:underline"
                                >
                                  {row.siswaSPS.toLocaleString('id-ID')}
                                </Link>
                              ) : (
                                <span className="font-semibold text-amber-700">
                                  {row.siswaSPS.toLocaleString('id-ID')}
                                </span>
                              )
                            ) : (
                              <span className="text-slate-400">0</span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 border-r border-slate-100 text-center">
                            {row.siswaTPA > 0 ? (
                              isAdminDinas ? (
                                <Link
                                  href={`/siswa?kecamatan_id=${row.kecamatanId}&jenjang=TPA`}
                                  title={`Lihat data siswa TPA di Kec. ${row.kecamatanNama}`}
                                  className="font-semibold text-emerald-700 hover:underline"
                                >
                                  {row.siswaTPA.toLocaleString('id-ID')}
                                </Link>
                              ) : (
                                <span className="font-semibold text-emerald-700">
                                  {row.siswaTPA.toLocaleString('id-ID')}
                                </span>
                              )
                            ) : (
                              <span className="text-slate-400">0</span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-center font-bold text-slate-900 bg-slate-50/50">
                            {row.totalSiswa > 0 ? (
                              isAdminDinas ? (
                                <Link
                                  href={`/siswa?kecamatan_id=${row.kecamatanId}`}
                                  className="hover:text-blue-700 hover:underline"
                                >
                                  {row.totalSiswa.toLocaleString('id-ID')}
                                </Link>
                              ) : (
                                <span>{row.totalSiswa.toLocaleString('id-ID')}</span>
                              )
                            ) : (
                              <span className="text-slate-400 font-normal">0</span>
                            )}
                          </td>
                        </tr>
                      ))}

                      {kecamatanRecapRows.map((row, idx) => (
                        <tr key={`print-rekap-${row.kecamatanId}`} className="hidden print:table-row">
                          <td className="py-1.5 px-2 text-center">{idx + 1}</td>
                          <td className="py-1.5 px-3 font-semibold">{row.kecamatanNama || '-'}</td>
                          <td className="py-1.5 px-2 text-center font-bold">
                            {row.jumlahLembaga.toLocaleString('id-ID')}
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            {row.siswaKB.toLocaleString('id-ID')}
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            {row.siswaTK.toLocaleString('id-ID')}
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            {row.siswaSPS.toLocaleString('id-ID')}
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            {row.siswaTPA.toLocaleString('id-ID')}
                          </td>
                          <td className="py-1.5 px-2 text-center font-bold">
                            {row.totalSiswa.toLocaleString('id-ID')}
                          </td>
                        </tr>
                      ))}
                    </>
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-900 text-white font-bold print:bg-slate-200 print:text-slate-900">
                    <td
                      colSpan={2}
                      className="py-3 px-4 border-r border-slate-700 print:border-slate-400"
                    >
                      Total Keseluruhan
                    </td>
                    <td className="py-3 px-3 border-r border-slate-700 print:border-slate-400 text-center">
                      {recapTotals.jumlahLembaga.toLocaleString('id-ID')}
                    </td>
                    <td className="py-3 px-3 border-r border-slate-700 print:border-slate-400 text-center">
                      {recapTotals.siswaKB.toLocaleString('id-ID')}
                    </td>
                    <td className="py-3 px-3 border-r border-slate-700 print:border-slate-400 text-center">
                      {recapTotals.siswaTK.toLocaleString('id-ID')}
                    </td>
                    <td className="py-3 px-3 border-r border-slate-700 print:border-slate-400 text-center">
                      {recapTotals.siswaSPS.toLocaleString('id-ID')}
                    </td>
                    <td className="py-3 px-3 border-r border-slate-700 print:border-slate-400 text-center">
                      {recapTotals.siswaTPA.toLocaleString('id-ID')}
                    </td>
                    <td className="py-3 px-3 text-center bg-blue-900 print:bg-slate-300 print:text-slate-900">
                      {recapTotals.totalSiswa.toLocaleString('id-ID')}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </CardContent>

            <TablePaginationControls
              currentPage={safeRekapPage}
              totalPages={rekapTotalPages}
              totalItems={kecamatanRecapRows.length}
              itemsPerPage={rekapItemsPerPage}
              onPageChange={setRekapPage}
              onItemsPerPageChange={(next) => {
                setRekapItemsPerPage(next);
                setRekapPage(1);
              }}
              itemLabel="kecamatan"
              showRowLimitInput={false}
              showRangeInfo={false}
            />
          </Card>

          <div
            ref={lembagaSectionRef}
            className={printSection === 'lembaga' ? '' : 'print:hidden'}
          >
            <Card className="overflow-hidden print:border-none print:shadow-none">
              <div className="p-5 border-b border-slate-100 space-y-3.5 no-print">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5 no-print">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {role === 'operator_sekolah'
                          ? '2. Data Lembaga yang Anda Ampu'
                          : '2. Rincian Lembaga / Sekolah'}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 no-print">
                        {role === 'operator_sekolah'
                          ? 'Hanya menampilkan lembaga yang diampu akun Anda untuk dikelola datanya'
                          : 'Cari atau filter lembaga lalu klik jumlah siswa / "Lihat Siswa" untuk membuka data peserta didik'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap no-print">
                    {role !== 'operator_sekolah' && hasLembagaFilter && (
                      <button
                        type="button"
                        onClick={handleResetLembagaFilters}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition whitespace-nowrap no-print"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset Filter
                      </button>
                    )}
                    <Badge variant="default" className="shrink-0 whitespace-nowrap">
                      {filteredLembaga.length} dari {scopedLembaga.length} Lembaga
                    </Badge>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleExportLembagaExcel}
                      className="no-print"
                      leftIcon={<Download className="w-3.5 h-3.5" />}
                    >
                      Ekspor Excel
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handlePrintSection('lembaga')}
                      className="no-print"
                      leftIcon={<Printer className="w-3.5 h-3.5" />}
                    >
                      Cetak PDF
                    </Button>
                    {isAdminDinas && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setIsLembagaImportOpen(true)}
                        className="no-print"
                        leftIcon={<UploadCloud className="w-3.5 h-3.5" />}
                      >
                        Unggah Lembaga
                      </Button>
                    )}
                  </div>
                </div>

                {role !== 'operator_sekolah' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 no-print">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                      <input
                        type="text"
                        value={lembagaSearch}
                        onChange={(e) => setLembagaSearch(e.target.value)}
                        placeholder="Cari nama lembaga, NPSN, atau desa..."
                        aria-label="Cari lembaga, NPSN, atau desa"
                        className="w-full text-xs border border-slate-200 rounded-lg pl-8 pr-3 py-2 bg-slate-50/70 focus:bg-white text-slate-700 focus:ring-1 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                      />
                    </div>

                    <div>
                      <select
                        value={isAdminDinas ? focusedKec : (scopedKecamatan[0]?.id ? String(scopedKecamatan[0].id) : focusedKec)}
                        disabled={!isAdminDinas}
                        onChange={(e) => setFocusedKec(e.target.value)}
                        aria-label="Filter Kecamatan Lembaga"
                        className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2 bg-slate-50/70 focus:bg-white text-slate-700 focus:ring-1 focus:ring-blue-600 focus:border-blue-600 outline-none transition disabled:bg-slate-100 disabled:text-slate-600 disabled:cursor-not-allowed"
                      >
                        {isAdminDinas ? (
                          <option value="all">Semua Kecamatan</option>
                        ) : null}
                        {scopedKecamatan.map((k) => (
                          <option key={k.id} value={String(k.id)}>
                            Kec. {k.nama}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <select
                        value={lembagaJenjang}
                        onChange={(e) =>
                          setLembagaJenjang(e.target.value as LembagaJenjangFilter)
                        }
                        aria-label="Filter Jenjang Lembaga"
                        className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2 bg-slate-50/70 focus:bg-white text-slate-700 focus:ring-1 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                      >
                        <option value="all">
                          {adminKecScope === 'tk'
                            ? 'Semua (Khusus TK)'
                            : adminKecScope === 'kb_sps_tpa'
                              ? 'Semua (KB, SPS, TPA)'
                              : 'Semua Jenjang'}
                        </option>
                        {adminKecScope !== 'kb_sps_tpa' && (
                          <option value="TK">TK</option>
                        )}
                        {adminKecScope !== 'tk' && (
                          <>
                            <option value="PAUD">PAUD</option>
                            <option value="Posyandu">Posyandu</option>
                            <option value="KB">KB</option>
                            <option value="SPS">SPS</option>
                            <option value="TPA">TPA</option>
                          </>
                        )}
                      </select>
                    </div>
                  </div>
                )}

                {role !== 'operator_sekolah' && (
                  <div className="flex items-center justify-between text-[11px] text-slate-500 no-print">
                    <span>
                      Menampilkan <strong className="text-slate-700">{filteredLembaga.length}</strong> dari{' '}
                      <strong className="text-slate-700">{scopedLembaga.length}</strong> lembaga
                      {hasLembagaFilter ? ' (filter aktif)' : ''}
                    </span>
                    {!isAdminDinas && currentUser.kecamatan_nama && (
                      <span className="text-indigo-700 font-medium">
                        Terkunci: Kec. {currentUser.kecamatan_nama}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <TableRowLimitBar
                currentPage={safeLembagaPage}
                totalPages={lembagaTotalPages}
                totalItems={filteredLembaga.length}
                itemsPerPage={lembagaItemsPerPage}
                onItemsPerPageChange={(next) => {
                  setLembagaItemsPerPage(next);
                  setLembagaPage(1);
                }}
                itemLabel="lembaga"
              />

              <CardContent className="p-0 overflow-x-auto">
                <h2 className="hidden print:block text-xs font-bold uppercase tracking-tight text-slate-900 mb-2">
                  {lembagaExportTitle}
                </h2>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <th className="py-3 px-3 w-11 text-center hidden print:table-cell">No</th>
                      <th className="py-3 px-4 print:hidden">Nama Lembaga (NPSN &amp; Desa)</th>
                      <th className="py-2 px-2 hidden print:table-cell">Nama Lembaga</th>
                      <th className="py-2 px-2 hidden print:table-cell">NPSN</th>
                      <th className="py-2 px-2 hidden print:table-cell">Desa</th>
                      <th className="py-3 px-4">Jenjang</th>
                      <th className="py-3 px-4">Kecamatan</th>
                      <th className="py-3 px-4 text-center">Jml Siswa</th>
                      <th className="py-3 px-4 text-right no-print">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLembaga.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="text-center py-8 text-slate-400"
                        >
                          <p>
                            {hasLembagaFilter
                              ? 'Tidak ada lembaga yang sesuai dengan kata kunci atau filter yang dipilih.'
                              : 'Tidak ada data lembaga dalam cakupan akun Anda.'}
                          </p>
                          {hasLembagaFilter && role !== 'operator_sekolah' && (
                            <button
                              type="button"
                              onClick={handleResetLembagaFilters}
                              className="mt-2 inline-flex items-center gap-1 text-blue-700 hover:underline font-semibold"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Reset Filter Lembaga
                            </button>
                          )}
                        </td>
                      </tr>
                    ) : (
                      <>
                        {paginatedLembaga.map((lem) => (
                          <tr
                            key={lem.id}
                            className="hover:bg-slate-50/80 transition print:hidden"
                          >
                            <td className="py-3 px-4">
                              <Link
                                href={`/siswa?lembaga_id=${lem.id}`}
                                className="font-semibold text-slate-900 hover:text-blue-700 hover:underline"
                              >
                                {lem.nama}
                              </Link>
                              <p className="text-[11px] text-slate-500">
                                NPSN: {lem.npsn || '-'} • Desa {lem.desa || '-'}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <JenjangBadge jenjang={lem.jenjang} />
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              {lem.kecamatan_nama || '-'}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <Link
                                href={`/siswa?lembaga_id=${lem.id}`}
                                title={`Buka data siswa ${lem.nama}`}
                                className="inline-flex items-center justify-center min-w-[2rem] px-2 py-0.5 rounded-md font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 hover:underline transition"
                              >
                                {Number(lem.total_siswa ?? 0)}
                              </Link>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                              <div className="inline-flex items-center gap-3">
                                {(isAdminDinas ||
                                  (role === 'operator_sekolah' &&
                                    String(currentUser.lembaga_id || '') === String(lem.id))) && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditLembaga(lem)}
                                    className="inline-flex items-center gap-1 text-slate-600 hover:text-blue-700 font-semibold text-xs hover:underline no-print"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    {role === 'operator_sekolah' ? 'Profil Lembaga' : 'Edit'}
                                  </button>
                                )}
                                {isAdminDinas && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDeleteLembagaError('');
                                      setDeleteLembagaTarget(lem);
                                    }}
                                    className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-800 font-semibold text-xs hover:underline no-print"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    Hapus
                                  </button>
                                )}
                                <Link
                                  href={`/siswa?lembaga_id=${lem.id}`}
                                  className="text-blue-700 hover:text-blue-900 font-semibold text-xs hover:underline"
                                >
                                  {role === 'operator_sekolah'
                                    ? 'Kelola Siswa →'
                                    : 'Lihat Siswa →'}
                                </Link>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {filteredLembaga.map((lem, idx) => (
                          <tr key={`print-lem-${lem.id}`} className="hidden print:table-row">
                            <td className="py-1.5 px-2 text-center">{idx + 1}</td>
                            <td className="py-1.5 px-2 font-semibold">{lem.nama || '-'}</td>
                            <td className="py-1.5 px-2 font-mono">{lem.npsn || '-'}</td>
                            <td className="py-1.5 px-2">{lem.desa || '-'}</td>
                            <td className="py-1.5 px-2">{lem.jenjang || '-'}</td>
                            <td className="py-1.5 px-2">{lem.kecamatan_nama || '-'}</td>
                            <td className="py-1.5 px-2 text-center font-bold">
                              {Number(lem.total_siswa ?? 0).toLocaleString('id-ID')}
                            </td>
                          </tr>
                        ))}
                      </>
                    )}
                  </tbody>
                  {filteredLembaga.length > 0 && (
                    <tfoot className="hidden print:table-footer-group">
                      <tr className="bg-slate-200 font-bold text-slate-900">
                        <td colSpan={6} className="py-1.5 px-2">
                          Total Lembaga Tersaring: {filteredLembaga.length} Lembaga
                        </td>
                        <td className="py-1.5 px-2 text-center">
                          {filteredLembaga
                            .reduce((sum, l) => sum + Number(l.total_siswa ?? 0), 0)
                            .toLocaleString('id-ID')}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </CardContent>

              <TablePaginationControls
                currentPage={safeLembagaPage}
                totalPages={lembagaTotalPages}
                totalItems={filteredLembaga.length}
                itemsPerPage={lembagaItemsPerPage}
                onPageChange={setLembagaPage}
                onItemsPerPageChange={(next) => {
                  setLembagaItemsPerPage(next);
                  setLembagaPage(1);
                }}
                itemLabel="lembaga"
                showRowLimitInput={false}
                showRangeInfo={false}
              />
            </Card>
          </div>

          {/* Distribusi Jenjang (Compact Bottom Row) */}
          <Card
            className={`overflow-hidden print:border-none print:shadow-none ${
              printSection === 'distribusi' ? '' : 'print:hidden'
            }`}
          >
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 no-print">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Distribusi Jenjang Peserta Didik
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Proporsi siswa per jenjang pendidikan dalam cakupan akun Anda
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap no-print">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handlePrintSection('distribusi')}
                  className="no-print"
                  leftIcon={<Printer className="w-3.5 h-3.5" />}
                >
                  Cetak PDF
                </Button>
                <Link href="/laporan" className="no-print">
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<FileText className="w-3.5 h-3.5" />}
                    rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                  >
                    Halaman Laporan &amp; Cetak
                  </Button>
                </Link>
              </div>
            </div>
            <CardContent className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
              {adminKecScope !== 'tk' && (
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>KB / PAUD</span>
                    <span>{stats.siswaKB} Siswa</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2.5">
                    <div
                      className="bg-purple-600 h-2.5 rounded-full"
                      style={{
                        width: `${stats.totalSiswa > 0
                          ? (stats.siswaKB / stats.totalSiswa) * 100
                          : 0
                          }%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {adminKecScope !== 'kb_sps_tpa' && (
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>TK</span>
                    <span>{stats.siswaTK} Siswa</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2.5">
                    <div
                      className="bg-blue-600 h-2.5 rounded-full"
                      style={{
                        width: `${stats.totalSiswa > 0
                          ? (stats.siswaTK / stats.totalSiswa) * 100
                          : 0
                          }%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {adminKecScope !== 'tk' && (
                <>
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                      <span>SPS / Posyandu</span>
                      <span>{stats.siswaSPS} Siswa</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2.5">
                      <div
                        className="bg-amber-500 h-2.5 rounded-full"
                        style={{
                          width: `${stats.totalSiswa > 0
                            ? (stats.siswaSPS / stats.totalSiswa) * 100
                            : 0
                            }%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                      <span>TPA</span>
                      <span>{stats.siswaTPA} Siswa</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2.5">
                      <div
                        className="bg-emerald-600 h-2.5 rounded-full"
                        style={{
                          width: `${stats.totalSiswa > 0
                            ? (stats.siswaTPA / stats.totalSiswa) * 100
                            : 0
                            }%`,
                        }}
                      />
                    </div>
                  </div>
                </>
              )}
            </CardContent>

            {/* Tabel Khusus Cetak PDF Distribusi Jenjang (Terpisah & Tanpa Header Pengantar) */}
            <div className="hidden print:block">
              <h2 className="text-xs font-bold uppercase tracking-tight text-slate-900 mb-2">
                {distribusiPrintTitle}
              </h2>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 font-bold">
                    <th className="py-1.5 px-2 text-center w-10">No</th>
                    <th className="py-1.5 px-3">Jenjang Pendidikan</th>
                    <th className="py-1.5 px-3 text-center">Jumlah Siswa</th>
                    <th className="py-1.5 px-3 text-center">Persentase</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ...(adminKecScope !== 'tk'
                      ? [{ label: 'KB / PAUD', count: stats.siswaKB }]
                      : []),
                    ...(adminKecScope !== 'kb_sps_tpa'
                      ? [{ label: 'TK', count: stats.siswaTK }]
                      : []),
                    ...(adminKecScope !== 'tk'
                      ? [
                          { label: 'SPS / Posyandu', count: stats.siswaSPS },
                          { label: 'TPA', count: stats.siswaTPA },
                        ]
                      : []),
                  ].map((item, idx) => {
                    const pct =
                      stats.totalSiswa > 0
                        ? ((item.count / stats.totalSiswa) * 100).toFixed(1)
                        : '0.0';
                    return (
                      <tr key={item.label}>
                        <td className="py-1.5 px-2 text-center">{idx + 1}</td>
                        <td className="py-1.5 px-3 font-semibold">{item.label}</td>
                        <td className="py-1.5 px-3 text-center font-bold">
                          {Number(item.count ?? 0).toLocaleString('id-ID')}
                        </td>
                        <td className="py-1.5 px-3 text-center">{pct}%</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-200 font-bold">
                    <td colSpan={2} className="py-1.5 px-3">
                      Total Keseluruhan Peserta Didik
                    </td>
                    <td className="py-1.5 px-3 text-center">
                      {Number(stats.totalSiswa ?? 0).toLocaleString('id-ID')}
                    </td>
                    <td className="py-1.5 px-3 text-center">
                      {stats.totalSiswa > 0 ? '100.0%' : '0.0%'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
      </div>

      {/* Modal Ubah Profil Lembaga langsung dari Dashboard */}
      <Modal
        isOpen={isLembagaModalOpen}
        onClose={() => !isSavingLembaga && setIsLembagaModalOpen(false)}
        title="Ubah Profil Lembaga Pendidikan"
        description="Perubahan profil lembaga langsung tersimpan ke database Supabase."
      >
        <form onSubmit={handleSaveLembaga} className="space-y-4 text-xs">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Nama Lembaga *
            </label>
            <input
              type="text"
              required
              value={formNama}
              onChange={(e) => setFormNama(e.target.value)}
              placeholder="Contoh: TK Negeri Pembina Boyolali"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                NPSN (Opsional)
              </label>
              <input
                type="text"
                value={formNpsn}
                onChange={(e) => setFormNpsn(e.target.value)}
                placeholder="Nomor Pokok Sekolah"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Jenjang *
              </label>
              <select
                disabled={!isAdminDinas}
                value={formJenjang}
                onChange={(e) => setFormJenjang(e.target.value as Jenjang)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600 disabled:bg-slate-100"
              >
                <option value="TK">TK (Taman Kanak-Kanak)</option>
                <option value="PAUD">PAUD</option>
                <option value="Posyandu">Posyandu</option>
                <option value="KB">KB (Kelompok Bermain)</option>
                <option value="SPS">SPS (Satuan PAUD Sejenis)</option>
                <option value="TPA">TPA (Taman Penitipan Anak)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Status *
              </label>
              <select
                disabled={!isAdminDinas}
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as StatusLembaga)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600 disabled:bg-slate-100"
              >
                <option value="Swasta">Swasta</option>
                <option value="Negeri">Negeri</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Kecamatan *
              </label>
              <select
                disabled={!isAdminDinas}
                value={formKecamatanId}
                onChange={(e) => setFormKecamatanId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600 disabled:bg-slate-100"
              >
                {scopedKecamatan.map((k) => (
                  <option key={k.id} value={String(k.id)}>
                    Kec. {k.nama}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Desa / Kelurahan *
              </label>
              <input
                type="text"
                required
                value={formDesa}
                onChange={(e) => setFormDesa(e.target.value)}
                placeholder="Nama Desa/Kelurahan"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Alamat Lengkap *
            </label>
            <textarea
              required
              rows={2}
              value={formAlamat}
              onChange={(e) => setFormAlamat(e.target.value)}
              placeholder="Jalan, Dusun, RT/RW"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Nomor Telepon / WhatsApp
            </label>
            <input
              type="text"
              value={formKontak}
              onChange={(e) => setFormKontak(e.target.value)}
              placeholder="Contoh: 081234567890"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSavingLembaga}
              onClick={() => setIsLembagaModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isSavingLembaga}>
              Simpan Perubahan
            </Button>
          </div>
        </form>
      </Modal>

      <LembagaImportModal
        isOpen={isLembagaImportOpen}
        onClose={() => setIsLembagaImportOpen(false)}
        existingLembagaList={scopedLembaga}
        currentUser={currentUser}
        onImported={async (res) => {
          await applyScopedDashboardData();
          setImportResult(res);
          setIsImportResultOpen(true);
        }}
      />

      <ImportResultModal
        isOpen={isImportResultOpen}
        onClose={() => setIsImportResultOpen(false)}
        title="Hasil Impor Data Lembaga"
        entityLabel="lembaga"
        result={importResult}
      />

      {/* Modal Konfirmasi Hapus Lembaga (Khusus Admin Dinas) */}
      <Modal
        isOpen={Boolean(deleteLembagaTarget)}
        onClose={() => !isDeletingLembaga && setDeleteLembagaTarget(null)}
        title="Konfirmasi Hapus Lembaga"
        description="Tindakan ini permanen dan menghapus seluruh data terkait lembaga di Supabase."
      >
        <div className="space-y-4 text-xs">
          {deleteLembagaError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
              {deleteLembagaError}
            </div>
          )}

          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-900">
            <p className="font-semibold">
              Anda yakin ingin menghapus lembaga{' '}
              <strong className="underline">{deleteLembagaTarget?.nama}</strong>
              {deleteLembagaTarget?.jenjang ? ` (${deleteLembagaTarget.jenjang})` : ''}
              {deleteLembagaTarget?.kecamatan_nama
                ? ` - Kec. ${deleteLembagaTarget.kecamatan_nama}`
                : ''}
              ?
            </p>
            <p className="mt-1.5 text-[11px] text-rose-800">
              Peringatan: Seluruh data siswa ({deleteLembagaTarget?.total_siswa ?? 0} siswa),
              data PTK, riwayat unggah, serta akun operator yang terhubung dengan lembaga ini di
              Manajemen Akun akan ikut terhapus secara permanen.
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeletingLembaga}
              onClick={() => setDeleteLembagaTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              isLoading={isDeletingLembaga}
              onClick={handleConfirmDeleteLembaga}
            >
              Ya, Hapus Lembaga
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Daftar Lembaga Belum Unggah Data (Tindak Lanjut & Penagihan) */}
      <Modal
        isOpen={isBelumUnggahModalOpen}
        onClose={() => setIsBelumUnggahModalOpen(false)}
        maxWidth="4xl"
        title="Daftar Lembaga Belum Unggah Data"
        description="Rincian lembaga yang belum memiliki data siswa maupun riwayat unggah, lengkap dengan informasi operator dan kontak untuk keperluan penagihan."
      >
        <div className="space-y-4 text-xs">
          {/* Bar Info & Tombol Aksi */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-amber-50/80 border border-amber-200/80 rounded-xl p-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="warning">
                {filteredBelumUnggahList.length} dari {belumUnggahLembaga.length} Lembaga
              </Badge>
              <span className="text-slate-700 font-medium">
                Cakupan: {belumUnggahModalKecName}
              </span>
              {hasBelumUnggahModalFilter && (
                <button
                  type="button"
                  onClick={handleResetBelumUnggahFilters}
                  className="inline-flex items-center gap-1 text-amber-800 hover:text-amber-950 font-semibold underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  Tampilkan Semua
                </button>
              )}
              {isLoadingOperators && (
                <span className="text-[11px] text-slate-500 italic">
                  Memuat info operator...
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={filteredBelumUnggahList.length === 0}
                onClick={handleCopyBelumUnggahList}
                leftIcon={
                  copiedBelumUnggahList ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )
                }
              >
                {copiedBelumUnggahList ? 'Tersalin!' : 'Salin Daftar'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={filteredBelumUnggahList.length === 0}
                onClick={handleExportBelumUnggahExcel}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                Ekspor Excel
              </Button>
            </div>
          </div>

          {/* Filter & Pencarian Modal */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={belumUnggahSearch}
                onChange={(e) => setBelumUnggahSearch(e.target.value)}
                placeholder="Cari lembaga, NPSN, operator, kontak..."
                aria-label="Cari lembaga belum unggah"
                className="w-full text-xs border border-slate-200 rounded-lg pl-8 pr-3 py-2 bg-slate-50/70 focus:bg-white text-slate-700 focus:ring-1 focus:ring-amber-500 focus:border-amber-500 outline-none transition"
              />
            </div>

            <div>
              <select
                value={
                  isAdminDinas
                    ? belumUnggahKecFilter
                    : scopedKecamatan[0]?.id
                      ? String(scopedKecamatan[0].id)
                      : 'all'
                }
                disabled={!isAdminDinas}
                onChange={(e) => setBelumUnggahKecFilter(e.target.value)}
                aria-label="Filter Kecamatan Belum Unggah"
                className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2 bg-slate-50/70 focus:bg-white text-slate-700 focus:ring-1 focus:ring-amber-500 focus:border-amber-500 outline-none transition disabled:bg-slate-100 disabled:text-slate-600 disabled:cursor-not-allowed"
              >
                {isAdminDinas ? (
                  <option value="all">Semua Kecamatan</option>
                ) : null}
                {scopedKecamatan.map((k) => (
                  <option key={k.id} value={String(k.id)}>
                    Kec. {k.nama}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <select
                value={belumUnggahJenjangFilter}
                onChange={(e) =>
                  setBelumUnggahJenjangFilter(
                    e.target.value as BelumUnggahJenjangFilter
                  )
                }
                aria-label="Filter Jenjang Belum Unggah"
                className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2 bg-slate-50/70 focus:bg-white text-slate-700 focus:ring-1 focus:ring-amber-500 focus:border-amber-500 outline-none transition"
              >
                <option value="all">
                  {adminKecScope === 'tk'
                    ? 'Semua (Khusus TK)'
                    : adminKecScope === 'kb_sps_tpa'
                      ? 'Semua (KB, SPS, TPA)'
                      : 'Semua Jenjang'}
                </option>
                {adminKecScope !== 'tk' && (
                  <option value="KB_PAUD">KB / PAUD</option>
                )}
                {adminKecScope !== 'kb_sps_tpa' && (
                  <option value="TK">TK</option>
                )}
                {adminKecScope !== 'tk' && (
                  <>
                    <option value="SPS_POSYANDU">SPS / Posyandu</option>
                    <option value="TPA">TPA</option>
                    <option value="PAUD">PAUD (Khusus)</option>
                    <option value="KB">KB (Khusus)</option>
                    <option value="SPS">SPS (Khusus)</option>
                    <option value="Posyandu">Posyandu (Khusus)</option>
                  </>
                )}
              </select>
            </div>
          </div>

          {/* Tabel Daftar Lembaga Belum Unggah */}
          {filteredBelumUnggahList.length === 0 ? (
            <div className="py-10 px-4 text-center rounded-xl border border-slate-200 bg-slate-50/60">
              {belumUnggahLembaga.length === 0 ? (
                <div className="space-y-1.5 text-emerald-700">
                  <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600" />
                  <p className="font-semibold text-sm">
                    Semua lembaga sudah mengunggah data!
                  </p>
                  <p className="text-slate-500 text-xs">
                    Tidak ada lembaga yang menunggu penagihan data dalam cakupan Anda.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 text-slate-500">
                  <p>
                    Tidak ada lembaga belum unggah yang sesuai dengan filter atau kata kunci pencarian.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetBelumUnggahFilters}
                    className="inline-flex items-center gap-1 text-amber-700 hover:underline font-semibold"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset Filter Modal
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto max-h-[48vh]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-700 font-semibold">
                    <tr>
                      <th className="py-2.5 px-3 text-center w-10">No</th>
                      <th className="py-2.5 px-3">Nama Lembaga</th>
                      <th className="py-2.5 px-3">Jenjang</th>
                      <th className="py-2.5 px-3">Kecamatan</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Operator / Email</th>
                      <th className="py-2.5 px-3">Kontak (Telp / WA)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredBelumUnggahList.map(
                      ({ lembaga: lem, operators, ptkContact }, idx) => {
                        const lemKontak = String(lem.kontak || '').trim();
                        const hasLemKontak = Boolean(lemKontak && lemKontak !== '-');
                        const waLemUrl = hasLemKontak
                          ? toWhatsAppUrl(lemKontak)
                          : null;
                        const hasPtkKontak =
                          Boolean(ptkContact?.no_whatsapp) &&
                          ptkContact?.no_whatsapp !== lemKontak;
                        const waPtkUrl = hasPtkKontak
                          ? toWhatsAppUrl(ptkContact?.no_whatsapp)
                          : null;

                        return (
                          <tr
                            key={lem.id}
                            className="hover:bg-amber-50/40 transition-colors align-top"
                          >
                            <td className="py-2.5 px-3 text-center text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-900">
                                {lem.nama}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {lem.status} • NPSN: {lem.npsn || '-'} • Desa{' '}
                                {lem.desa || '-'}
                              </div>
                              {!lem.aktif && (
                                <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-semibold">
                                  Lembaga Nonaktif
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <JenjangBadge jenjang={lem.jenjang} />
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">
                              {lem.kecamatan_nama || '-'}
                            </td>
                            <td className="py-2.5 px-3">
                              <Badge variant="warning">Belum Unggah</Badge>
                            </td>
                            <td className="py-2.5 px-3">
                              {operators.length > 0 ? (
                                <div className="space-y-1">
                                  {operators.map((op, opIdx) => (
                                    <div
                                      key={op.id || op.email || opIdx}
                                      className="leading-tight"
                                    >
                                      <div className="font-medium text-slate-800 inline-flex items-center gap-1">
                                        <UserCheck className="w-3 h-3 text-slate-400 shrink-0" />
                                        <span>{op.nama || 'Operator'}</span>
                                        {op.aktif === false && (
                                          <span className="text-[10px] text-rose-600 font-semibold">
                                            (Nonaktif)
                                          </span>
                                        )}
                                      </div>
                                      {op.email && (
                                        <div>
                                          <a
                                            href={`mailto:${op.email}`}
                                            className="text-[11px] text-blue-700 hover:underline inline-flex items-center gap-1 break-all"
                                          >
                                            <Mail className="w-3 h-3 shrink-0" />
                                            <span>{op.email}</span>
                                          </a>
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="text-[11px] text-slate-400">
                                  <p>Belum ada akun operator</p>
                                  {isAdminDinas && (
                                    <Link
                                      href="/pengguna"
                                      className="text-blue-700 hover:underline font-semibold"
                                    >
                                      Kelola Akun →
                                    </Link>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="space-y-1">
                                {hasLemKontak ? (
                                  <div className="inline-flex items-center gap-1 text-slate-800 font-medium">
                                    <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                                    {waLemUrl ? (
                                      <a
                                        href={waLemUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title="Hubungi via WhatsApp"
                                        className="text-emerald-700 hover:underline font-semibold"
                                      >
                                        {lemKontak}
                                      </a>
                                    ) : (
                                      <span>{lemKontak}</span>
                                    )}
                                  </div>
                                ) : null}

                                {hasPtkKontak && ptkContact && (
                                  <div className="text-[11px] text-slate-600">
                                    <span className="text-slate-500">
                                      {ptkContact.jabatan}:{' '}
                                    </span>
                                    {waPtkUrl ? (
                                      <a
                                        href={waPtkUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title={`Hubungi ${ptkContact.nama} via WhatsApp`}
                                        className="text-emerald-700 hover:underline font-medium"
                                      >
                                        {ptkContact.no_whatsapp}
                                      </a>
                                    ) : (
                                      <span>{ptkContact.no_whatsapp}</span>
                                    )}
                                  </div>
                                )}

                                {!hasLemKontak && !hasPtkKontak && (
                                  <span className="text-slate-400">-</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Footer Modal */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-[11px] text-slate-500">
              Total ditampilkan:{' '}
              <strong className="text-slate-800">
                {filteredBelumUnggahList.length}
              </strong>{' '}
              lembaga belum unggah data.
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={filteredBelumUnggahList.length === 0}
                onClick={handleCopyBelumUnggahList}
                leftIcon={
                  copiedBelumUnggahList ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )
                }
              >
                {copiedBelumUnggahList ? 'Daftar Tersalin' : 'Salin Daftar'}
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setIsBelumUnggahModalOpen(false)}
              >
                Tutup
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}