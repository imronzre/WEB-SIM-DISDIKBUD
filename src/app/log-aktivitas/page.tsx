'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  History,
  Search,
  Clock,
  UploadCloud,
  Database,
  ShieldCheck,
  Eye,
  Download,
  Printer,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import {
  TablePaginationControls,
  TableRowLimitBar,
} from '@/components/ui/TablePaginationControls';
import { exportTableToExcel } from '@/lib/excel';
import { AppDataStore } from '@/lib/store';
import {
  ActivityLog,
  Kecamatan,
  Lembaga,
  UserProfile,
  normalizeRole,
  normalizeAdminKecamatanScope,
  isJenjangAllowedForScope,
} from '@/lib/types';
import { formatDateTimeIndo } from '@/lib/utils';

interface EnrichedActivityLog extends ActivityLog {
  user_email?: string | null;
  kecamatan_id?: string | null;
  kecamatan_nama?: string | null;
  lembaga_id?: string | null;
  lembaga_nama?: string | null;
}

const AKSI_LABELS: Record<string, string> = {
  LOGIN: 'Masuk (LOGIN)',
  UNGGAH_DATA: 'Unggah Excel Siswa',
  UNGGAH_PTK: 'Unggah Excel PTK',
  TAMBAH_SISWA: 'Tambah Siswa',
  UBAH_SISWA: 'Ubah Siswa',
  HAPUS_SISWA: 'Hapus Siswa',
  TAMBAH_PTK: 'Tambah PTK',
  UBAH_PTK: 'Ubah PTK',
  HAPUS_PTK: 'Hapus PTK',
  TAMBAH_LEMBAGA: 'Tambah Lembaga',
  UBAH_LEMBAGA: 'Ubah Lembaga',
  BUAT_AKUN: 'Buat Akun',
  RESET_PASSWORD: 'Reset Sandi',
  RESET_PASSWORD_DEFAULT: 'Reset Sandi Default',
  GANTI_PASSWORD: 'Ganti Sandi Mandiri',
  HAPUS_AKUN: 'Hapus Akun',
};

function enrichOfflineLogs(
  rawLogs: ActivityLog[],
  lembagaList: Lembaga[],
  kecamatanList: Kecamatan[]
): EnrichedActivityLog[] {
  const lemSorted = [...lembagaList].sort(
    (a, b) => b.nama.length - a.nama.length
  );
  const kecMap = new Map(kecamatanList.map((k) => [String(k.id), k.nama]));

  return rawLogs.map((log) => {
    const detail = String(log.detail || '');
    const detailLower = detail.toLowerCase();
    const matchedLem = lemSorted.find(
      (l) => l.nama && detailLower.includes(l.nama.toLowerCase())
    );
    const matchedKec = !matchedLem
      ? kecamatanList.find(
          (k) =>
            detailLower.includes(`kec. ${k.nama.toLowerCase()}`) ||
            detailLower.includes(`kecamatan ${k.nama.toLowerCase()}`)
        )
      : undefined;

    const kecId = matchedLem?.kecamatan_id
      ? String(matchedLem.kecamatan_id)
      : matchedKec?.id
        ? String(matchedKec.id)
        : null;

    return {
      ...log,
      lembaga_id: matchedLem?.id ? String(matchedLem.id) : null,
      lembaga_nama: matchedLem?.nama || null,
      kecamatan_id: kecId,
      kecamatan_nama: kecId
        ? matchedLem?.kecamatan_nama || kecMap.get(kecId) || null
        : null,
    };
  });
}

export default function LogAktivitasPage() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [allLogs, setAllLogs] = useState<EnrichedActivityLog[]>([]);
  const [kecamatanList, setKecamatanList] = useState<Kecamatan[]>([]);
  const [lembagaList, setLembagaList] = useState<Lembaga[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAksi, setSelectedAksi] = useState('all');
  const [selectedKecamatan, setSelectedKecamatan] = useState('all');
  const [selectedLembaga, setSelectedLembaga] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  // Detail modal
  const [detailLog, setDetailLog] = useState<EnrichedActivityLog | null>(null);

  const loadData = async (forceSync = false) => {
    setIsLoading(true);
    try {
      await AppDataStore.syncFromSupabase(forceSync);

      let user = AppDataStore.getCurrentUser();
      const role = normalizeRole(user.role);
      if (role === 'operator_sekolah' || role === 'admin_kecamatan') {
        user = await AppDataStore.ensureOperatorLembaga(user);
      }
      setCurrentUser(user);

      const kec = AppDataStore.getKecamatan();
      const lem = AppDataStore.getLembagaList();
      setKecamatanList(kec);
      setLembagaList(lem);

      if (role === 'admin_kecamatan' && user.kecamatan_id) {
        setSelectedKecamatan(String(user.kecamatan_id));
      } else if (role === 'operator_sekolah' && user.lembaga_id) {
        setSelectedLembaga(String(user.lembaga_id));
        if (user.kecamatan_id) {
          setSelectedKecamatan(String(user.kecamatan_id));
        }
      }

      let loadedLogs: EnrichedActivityLog[] = [];
      try {
        const res = await fetch('/api/log-aktivitas', { cache: 'no-store' });
        const json = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(json.logs)) {
          loadedLogs = json.logs as EnrichedActivityLog[];
        }
      } catch {
        loadedLogs = [];
      }

      if (loadedLogs.length === 0) {
        loadedLogs = enrichOfflineLogs(AppDataStore.getActivityLogs(), lem, kec);
      }

      setAllLogs(loadedLogs);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData(false);
  }, []);

  const role = currentUser ? normalizeRole(currentUser.role) : 'operator_sekolah';

  // Scope per role:
  // - admin_dinas: seluruh kabupaten
  // - admin_kecamatan: seluruh aktivitas dalam kecamatannya (serta naungan TK / KB, SPS, TPA)
  // - operator_sekolah: riwayat milik akun atau lembaganya
  const scopedLogs = useMemo(() => {
    if (!currentUser) return [];
    if (role === 'admin_dinas') return allLogs;

    if (role === 'admin_kecamatan') {
      const ownKecId = currentUser.kecamatan_id
        ? String(currentUser.kecamatan_id)
        : '';
      const ownKecName = (currentUser.kecamatan_nama || '').trim().toLowerCase();
      const adminScope = normalizeAdminKecamatanScope(currentUser.jenjang_scope);
      const lembagaById = new Map(lembagaList.map((l) => [String(l.id), l]));
      const allowedLembagaIds = new Set(
        lembagaList
          .filter(
            (l) =>
              ((ownKecId && String(l.kecamatan_id) === ownKecId) ||
                (ownKecName &&
                  (l.kecamatan_nama || '').trim().toLowerCase() === ownKecName)) &&
              isJenjangAllowedForScope(l.jenjang, adminScope)
          )
          .map((l) => String(l.id))
      );

      return allLogs.filter((l) => {
        if (String(l.user_id || '') === String(currentUser.id)) return true;
        const matchKec =
          (ownKecId && String(l.kecamatan_id || '') === ownKecId) ||
          (ownKecName &&
            ((l.kecamatan_nama || '').trim().toLowerCase() === ownKecName ||
              (l.detail || '').toLowerCase().includes(`kec. ${ownKecName}`) ||
              (l.detail || '').toLowerCase().includes(`kecamatan ${ownKecName}`)));
        if (!matchKec) return false;
        if (adminScope && l.lembaga_id) {
          const lem = lembagaById.get(String(l.lembaga_id));
          if (lem) {
            return isJenjangAllowedForScope(lem.jenjang, adminScope);
          }
          return allowedLembagaIds.has(String(l.lembaga_id));
        }
        return true;
      });
    }

    // operator_sekolah
    const ownLemId = currentUser.lembaga_id ? String(currentUser.lembaga_id) : '';
    const ownLemName = (currentUser.lembaga_nama || '').trim().toLowerCase();
    return allLogs.filter((l) => {
      if (String(l.user_id || '') === String(currentUser.id)) return true;
      if (ownLemId && String(l.lembaga_id || '') === ownLemId) return true;
      if (
        ownLemName &&
        ((l.lembaga_nama || '').trim().toLowerCase() === ownLemName ||
          (l.detail || '').toLowerCase().includes(ownLemName))
      ) {
        return true;
      }
      return false;
    });
  }, [allLogs, currentUser, role]);

  const scopedKecamatan = useMemo(() => {
    if (!currentUser) return [];
    if (role === 'admin_dinas') return kecamatanList;
    const ownKecId = currentUser.kecamatan_id
      ? String(currentUser.kecamatan_id)
      : '';
    return kecamatanList.filter((k) => String(k.id) === ownKecId);
  }, [kecamatanList, currentUser, role]);

  const scopedLembaga = useMemo(() => {
    if (!currentUser) return [];
    if (role === 'admin_dinas') {
      if (selectedKecamatan !== 'all') {
        return lembagaList.filter(
          (l) => String(l.kecamatan_id) === String(selectedKecamatan)
        );
      }
      return lembagaList;
    }
    if (role === 'admin_kecamatan') {
      const ownKecId = currentUser.kecamatan_id
        ? String(currentUser.kecamatan_id)
        : '';
      const adminScope = normalizeAdminKecamatanScope(currentUser.jenjang_scope);
      return lembagaList.filter(
        (l) =>
          String(l.kecamatan_id) === ownKecId &&
          isJenjangAllowedForScope(l.jenjang, adminScope)
      );
    }
    const ownLemId = currentUser.lembaga_id ? String(currentUser.lembaga_id) : '';
    return lembagaList.filter((l) => String(l.id) === ownLemId);
  }, [lembagaList, currentUser, role, selectedKecamatan]);

  const availableAksiTypes = useMemo(() => {
    const set = new Set<string>(Object.keys(AKSI_LABELS));
    for (const l of scopedLogs) {
      if (l.aksi) set.add(l.aksi);
    }
    return Array.from(set);
  }, [scopedLogs]);

  const filteredLogs = useMemo(() => {
    return scopedLogs.filter((l) => {
      if (selectedAksi !== 'all' && l.aksi !== selectedAksi) return false;

      if (
        role === 'admin_dinas' &&
        selectedKecamatan !== 'all' &&
        String(l.kecamatan_id || '') !== String(selectedKecamatan)
      ) {
        return false;
      }

      if (
        role !== 'operator_sekolah' &&
        selectedLembaga !== 'all' &&
        String(l.lembaga_id || '') !== String(selectedLembaga)
      ) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchUser = (l.user_nama || '').toLowerCase().includes(q);
        const matchDetail = (l.detail || '').toLowerCase().includes(q);
        const matchAksi = (l.aksi || '').toLowerCase().includes(q);
        const matchLem = (l.lembaga_nama || '').toLowerCase().includes(q);
        const matchKec = (l.kecamatan_nama || '').toLowerCase().includes(q);
        return matchUser || matchDetail || matchAksi || matchLem || matchKec;
      }

      return true;
    });
  }, [
    scopedLogs,
    selectedAksi,
    role,
    selectedKecamatan,
    selectedLembaga,
    searchQuery,
  ]);

  const summary = useMemo(() => {
    const total = filteredLogs.length;
    const uploads = filteredLogs.filter(
      (l) => l.aksi === 'UNGGAH_DATA' || l.aksi === 'UNGGAH_PTK'
    ).length;
    const dataChanges = filteredLogs.filter((l) =>
      [
        'TAMBAH_SISWA',
        'UBAH_SISWA',
        'HAPUS_SISWA',
        'TAMBAH_PTK',
        'UBAH_PTK',
        'HAPUS_PTK',
        'TAMBAH_LEMBAGA',
        'UBAH_LEMBAGA',
      ].includes(l.aksi)
    ).length;
    const authActions = filteredLogs.filter((l) =>
      [
        'LOGIN',
        'BUAT_AKUN',
        'RESET_PASSWORD',
        'RESET_PASSWORD_DEFAULT',
        'GANTI_PASSWORD',
        'HAPUS_AKUN',
      ].includes(l.aksi)
    ).length;

    return { total, uploads, dataChanges, authActions };
  }, [filteredLogs]);

  if (!currentUser) return null;

  const totalPages = Math.ceil(filteredLogs.length / itemsPerPage) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const paginatedLogs = filteredLogs.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    selectedAksi !== 'all' ||
    (role === 'admin_dinas' && selectedKecamatan !== 'all') ||
    (role !== 'operator_sekolah' && selectedLembaga !== 'all');

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedAksi('all');
    if (role === 'admin_dinas') {
      setSelectedKecamatan('all');
    }
    if (role !== 'operator_sekolah') {
      setSelectedLembaga('all');
    }
    setCurrentPage(1);
  };

  const logScopeLabel =
    role === 'operator_sekolah'
      ? scopedLembaga[0]?.nama || currentUser.lembaga_nama || 'Lembaga'
      : role === 'admin_kecamatan'
        ? `Kecamatan ${currentUser.kecamatan_nama || scopedKecamatan[0]?.nama || '-'}`
        : selectedLembaga !== 'all'
          ? scopedLembaga.find((l) => String(l.id) === String(selectedLembaga))
              ?.nama || 'Lembaga Terpilih'
          : selectedKecamatan !== 'all'
            ? `Kecamatan ${
                scopedKecamatan.find(
                  (k) => String(k.id) === String(selectedKecamatan)
                )?.nama || '-'
              }`
            : 'Kabupaten Boyolali';
  const logExportTitle = `LOG AKTIVITAS SISTEM SIM-PAUDNI — ${logScopeLabel}`;

  const handleExportExcel = () => {
    const rows: (string | number)[][] = filteredLogs.map((log, idx) => [
      idx + 1,
      formatDateTimeIndo(log.created_at),
      log.user_nama,
      log.user_role,
      log.aksi,
      log.kecamatan_nama || '-',
      log.lembaga_nama || '-',
      log.detail || '-',
    ]);

    exportTableToExcel({
      title: logExportTitle,
      sheetName: 'Log Aktivitas',
      fileName: `Log_Aktivitas_SIM_PAUDNI_${new Date().toISOString().slice(0, 10)}.xlsx`,
      headers: [
        'No',
        'Waktu',
        'Nama Pengguna',
        'Peran',
        'Aksi',
        'Kecamatan',
        'Lembaga',
        'Detail',
      ],
      rows,
      colWidths: [6, 22, 28, 18, 22, 18, 30, 55],
    });
  };

  const handlePrint = () => {
    window.print();
  };

  const getAksiBadge = (aksi: string) => {
    switch (aksi) {
      case 'LOGIN':
        return <Badge variant="info">LOGIN</Badge>;
      case 'UNGGAH_DATA':
      case 'UNGGAH_PTK':
        return <Badge variant="success">{aksi.replace('_', ' ')}</Badge>;
      case 'TAMBAH_SISWA':
      case 'TAMBAH_PTK':
      case 'TAMBAH_LEMBAGA':
      case 'BUAT_AKUN':
        return <Badge variant="purple">{aksi}</Badge>;
      case 'UBAH_SISWA':
      case 'UBAH_PTK':
      case 'UBAH_LEMBAGA':
      case 'RESET_PASSWORD':
      case 'RESET_PASSWORD_DEFAULT':
      case 'GANTI_PASSWORD':
        return <Badge variant="warning">{aksi}</Badge>;
      case 'HAPUS_SISWA':
      case 'HAPUS_PTK':
      case 'HAPUS_AKUN':
        return <Badge variant="danger">{aksi}</Badge>;
      default:
        return <Badge variant="default">{aksi}</Badge>;
    }
  };

  return (
    <AppLayout
      title="Log Aktivitas & Audit Trail"
      subtitle={
        role === 'operator_sekolah'
          ? `Riwayat aktivitas masuk, perubahan data, dan pengunggahan milik ${currentUser.lembaga_nama || 'lembaga Anda'}`
          : role === 'admin_kecamatan'
            ? `Catatan aktivitas lembaga dan operator di Kecamatan ${currentUser.kecamatan_nama || ''}`
            : 'Catatan riwayat seluruh aktivitas sistem se-Kabupaten Boyolali'
      }
      breadcrumbs={[{ label: 'Log Aktivitas' }]}
    >
      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 no-print">
        <div className="text-xs text-slate-500 font-medium">
          Menampilkan <strong className="text-blue-700">{filteredLogs.length}</strong> dari{' '}
          <strong className="text-slate-800">{scopedLogs.length}</strong> catatan aktivitas
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadData(true)}
            disabled={isLoading}
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />}
          >
            Muat Ulang
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportExcel}
            disabled={filteredLogs.length === 0}
            leftIcon={<Download className="w-4 h-4" />}
          >
            Ekspor Excel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handlePrint}
            disabled={filteredLogs.length === 0}
            leftIcon={<Printer className="w-4 h-4" />}
          >
            Cetak / PDF
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 no-print">
        <Card className="border-blue-100 bg-gradient-to-br from-white to-blue-50/40">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase">
                Total Aktivitas
              </p>
              <h3 className="text-2xl font-extrabold text-blue-900 mt-0.5">
                {summary.total}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <History className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-emerald-100 bg-gradient-to-br from-white to-emerald-50/40">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase">
                Unggah &amp; Impor
              </p>
              <h3 className="text-2xl font-extrabold text-emerald-800 mt-0.5">
                {summary.uploads}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <UploadCloud className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-indigo-100 bg-gradient-to-br from-white to-indigo-50/40">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase">
                Perubahan Data
              </p>
              <h3 className="text-2xl font-extrabold text-indigo-900 mt-0.5">
                {summary.dataChanges}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-amber-100 bg-gradient-to-br from-white to-amber-50/40">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase">
                Login &amp; Akun
              </p>
              <h3 className="text-2xl font-extrabold text-amber-900 mt-0.5">
                {summary.authActions}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Card */}
      <Card className="mb-6 no-print">
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Pencarian (Pengguna / Lembaga / Detail)
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Ketik kata kunci..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Jenis Aktivitas
              </label>
              <select
                value={selectedAksi}
                onChange={(e) => {
                  setSelectedAksi(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 outline-none focus:ring-1 focus:ring-blue-600"
              >
                <option value="all">Semua Jenis Aktivitas</option>
                {availableAksiTypes.map((aksi) => (
                  <option key={aksi} value={aksi}>
                    {AKSI_LABELS[aksi] || aksi}
                  </option>
                ))}
              </select>
            </div>

            {role !== 'operator_sekolah' && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Kecamatan
                </label>
                <select
                  value={selectedKecamatan}
                  disabled={role !== 'admin_dinas'}
                  onChange={(e) => {
                    setSelectedKecamatan(e.target.value);
                    setSelectedLembaga('all');
                    setCurrentPage(1);
                  }}
                  className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 outline-none focus:ring-1 focus:ring-blue-600 disabled:bg-slate-100 disabled:cursor-not-allowed"
                >
                  {role === 'admin_dinas' && (
                    <option value="all">Semua Kecamatan</option>
                  )}
                  {scopedKecamatan.map((k) => (
                    <option key={k.id} value={k.id}>
                      Kec. {k.nama}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {role !== 'operator_sekolah' && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Lembaga / Sekolah
                </label>
                <select
                  value={selectedLembaga}
                  onChange={(e) => {
                    setSelectedLembaga(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 outline-none focus:ring-1 focus:ring-blue-600 truncate"
                >
                  <option value="all">Semua Lembaga</option>
                  {scopedLembaga.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.nama}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {hasActiveFilter && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filter
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Logs Table */}
      <Card className="print:border-none print:shadow-none">
        <TableRowLimitBar
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filteredLogs.length}
          itemsPerPage={itemsPerPage}
          onItemsPerPageChange={(next) => {
            setItemsPerPage(next);
            setCurrentPage(1);
          }}
          itemLabel="log"
        />
        <CardContent className="p-0 overflow-x-auto print:overflow-visible">
          <h2 className="hidden print:block text-xs font-bold uppercase tracking-tight text-slate-900 mb-2">
            {logExportTitle}
          </h2>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-4 w-44">Waktu Kejadian</th>
                <th className="py-3 px-4 w-48">Pengguna &amp; Peran</th>
                <th className="py-3 px-4 w-40">Wilayah / Lembaga</th>
                <th className="py-3 px-4 w-36">Jenis Aksi</th>
                <th className="py-3 px-4">Rincian Aktivitas</th>
                <th className="py-3 px-4 w-20 text-center no-print">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading && filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Memuat catatan log aktivitas dari Supabase...
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Tidak ada catatan aktivitas yang cocok dengan filter/cakupan akun Anda.
                  </td>
                </tr>
              ) : (
                <>
                  {/* Tampilan layar berpaginasi */}
                  {paginatedLogs.map((log) => (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50 cursor-pointer print:hidden"
                      onClick={() => setDetailLog(log)}
                    >
                      <td className="py-2.5 px-4 text-slate-600 font-mono whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{formatDateTimeIndo(log.created_at)}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="font-semibold text-slate-900">{log.user_nama}</p>
                        <span className="text-[10px] text-slate-400 uppercase font-mono">
                          {log.user_role}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="text-slate-800 font-medium truncate max-w-[160px]">
                          {log.lembaga_nama || '-'}
                        </p>
                        <span className="text-[10px] text-slate-500">
                          {log.kecamatan_nama ? `Kec. ${log.kecamatan_nama}` : '-'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">{getAksiBadge(log.aksi)}</td>
                      <td className="py-2.5 px-4 text-slate-700 max-w-md truncate">
                        {log.detail || '-'}
                      </td>
                      <td
                        className="py-2.5 px-4 text-center no-print"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDetailLog(log);
                        }}
                      >
                        <button
                          type="button"
                          className="p-1.5 text-blue-700 hover:bg-blue-50 rounded-lg transition"
                          title="Lihat Detail Log"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {/* Tampilan cetak: seluruh hasil filter */}
                  {filteredLogs.map((log) => (
                    <tr key={`print-${log.id}`} className="hidden print:table-row">
                      <td className="py-2 px-3 font-mono">
                        {formatDateTimeIndo(log.created_at)}
                      </td>
                      <td className="py-2 px-3">
                        {log.user_nama} ({log.user_role})
                      </td>
                      <td className="py-2 px-3">
                        {log.lembaga_nama || '-'}{' '}
                        {log.kecamatan_nama ? `(Kec. ${log.kecamatan_nama})` : ''}
                      </td>
                      <td className="py-2 px-3 font-semibold">{log.aksi}</td>
                      <td className="py-2 px-3">{log.detail || '-'}</td>
                    </tr>
                  ))}
                </>
              )}
            </tbody>
          </table>

          <TablePaginationControls
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filteredLogs.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={(next) => {
              setItemsPerPage(next);
              setCurrentPage(1);
            }}
            itemLabel="log"
          />
        </CardContent>
      </Card>

      {/* Modal Detail Log */}
      <Modal
        isOpen={Boolean(detailLog)}
        onClose={() => setDetailLog(null)}
        title="Detail Catatan Aktivitas"
      >
        {detailLog && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Waktu Kejadian
                </span>
                <span className="font-mono text-slate-800 font-semibold">
                  {formatDateTimeIndo(detailLog.created_at)}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Jenis Aksi
                </span>
                <div className="mt-0.5">{getAksiBadge(detailLog.aksi)}</div>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Nama Pengguna
                </span>
                <span className="font-semibold text-slate-900">
                  {detailLog.user_nama}
                </span>
                {detailLog.user_email && (
                  <p className="text-[11px] text-slate-500">{detailLog.user_email}</p>
                )}
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Peran
                </span>
                <span className="font-mono uppercase text-slate-700">
                  {detailLog.user_role}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Kecamatan Terkait
                </span>
                <span className="text-slate-800">
                  {detailLog.kecamatan_nama ? `Kec. ${detailLog.kecamatan_nama}` : '-'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Lembaga Terkait
                </span>
                <span className="text-slate-800">
                  {detailLog.lembaga_nama || '-'}
                </span>
              </div>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                Rincian Aktivitas
              </span>
              <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-100 text-slate-800 leading-relaxed">
                {detailLog.detail || '-'}
              </div>
            </div>

            <div className="text-[10px] text-slate-400 font-mono">
              Log ID: {detailLog.id}
            </div>

            <div className="pt-2 flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setDetailLog(null)}>
                Tutup
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
