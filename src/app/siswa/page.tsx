'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Users,
  Search,
  Plus,
  Pencil,
  Trash2,
  Download,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Printer,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, JenjangBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ImportResultModal } from '@/components/ui/ImportResultModal';
import {
  TablePaginationControls,
  TableRowLimitBar,
} from '@/components/ui/TablePaginationControls';
import { AppDataStore } from '@/lib/store';
import {
  Siswa,
  Lembaga,
  Kecamatan,
  UserProfile,
  ParsedExcelRow,
  BulkImportResult,
  normalizeRole,
  normalizeAdminKecamatanScope,
  getAdminKecamatanScopeLabel,
  isJenjangAllowedForScope,
} from '@/lib/types';
import { formatDateIndo, calculateAge } from '@/lib/utils';
import {
  exportSiswaToExcel,
  generateStudentTemplate,
  parseAndValidateExcel,
  generateErrorReport,
  normalizeOptionalText,
} from '@/lib/excel';

const VALID_JENJANG = ['TK', 'PAUD', 'POSYANDU', 'KB', 'SPS', 'TPA'];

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

function SiswaContent() {
  const searchParams = useSearchParams();
  const preselectedLembaga = searchParams?.get('lembaga_id') || 'all';
  const preselectedKecamatan = searchParams?.get('kecamatan_id') || 'all';
  const rawJenjang = (searchParams?.get('jenjang') || '').toUpperCase();
  const preselectedJenjang = VALID_JENJANG.includes(rawJenjang)
    ? rawJenjang
    : 'all';

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [siswaList, setSiswaList] = useState<Siswa[]>([]);
  const [lembagaList, setLembagaList] = useState<Lembaga[]>([]);
  const [kecamatanList, setKecamatanList] = useState<Kecamatan[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKecamatan, setSelectedKecamatan] = useState('all');
  const [selectedLembaga, setSelectedLembaga] = useState('all');
  const [selectedJenjang, setSelectedJenjang] = useState(preselectedJenjang);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(8);

  // Modal Tambah/Edit & Hapus
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSiswa, setEditingSiswa] = useState<Siswa | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Modal Unggah Excel Siswa
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadTargetLembagaId, setUploadTargetLembagaId] = useState('');
  const [uploadMode, setUploadMode] = useState<'perbarui' | 'ganti_semua'>(
    'perbarui'
  );
  const [parsedRows, setParsedRows] = useState<ParsedExcelRow[]>([]);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isSavingUpload, setIsSavingUpload] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState('');
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);
  const [isImportResultOpen, setIsImportResultOpen] = useState(false);

  // Form Fields
  const [formNisn, setFormNisn] = useState('');
  const [formNama, setFormNama] = useState('');
  const [formTanggalLahir, setFormTanggalLahir] = useState('');
  const [formAlamat, setFormAlamat] = useState('');
  const [formNamaAyah, setFormNamaAyah] = useState('');
  const [formNamaIbu, setFormNamaIbu] = useState('');
  const [formLembagaId, setFormLembagaId] = useState('');
  const [formError, setFormError] = useState('');
  const [isSavingForm, setIsSavingForm] = useState(false);

  const loadData = async () => {
    let user = AppDataStore.getCurrentUser();
    const role = normalizeRole(user.role);

    const allLembaga = AppDataStore.getLembagaList();
    const allKecamatan = AppDataStore.getKecamatan();
    const allSiswa = AppDataStore.getSiswaList();

    if (role === 'operator_sekolah') {
      const { user: ensuredUser, school: resolvedSchool } = await resolveOperatorSchool(user);
      user = ensuredUser;
      const ownLembagaId = resolvedSchool
        ? String(resolvedSchool.id)
        : user.lembaga_id
          ? String(user.lembaga_id)
          : '';

      setCurrentUser(user);
      setLembagaList(resolvedSchool ? [resolvedSchool] : []);
      setUploadTargetLembagaId(ownLembagaId);

      setSiswaList(
        ownLembagaId
          ? allSiswa.filter((s) => String(s.lembaga_id) === ownLembagaId)
          : []
      );
      setSelectedKecamatan('all');
      setSelectedLembaga(ownLembagaId || 'none');
    } else if (role === 'admin_kecamatan') {
      user = await AppDataStore.ensureOperatorLembaga(user);
      setCurrentUser(user);
      const ownKecId = user.kecamatan_id ? String(user.kecamatan_id) : '';
      const ownKecName = (user.kecamatan_nama ?? '').trim().toLowerCase();
      const adminScope = normalizeAdminKecamatanScope(user.jenjang_scope);
      const allLembagaById = new Map(allLembaga.map((item) => [String(item.id), item]));
      const kecLembaga = allLembaga.filter(
        (item) =>
          ((ownKecId && String(item.kecamatan_id) === ownKecId) ||
            (ownKecName &&
              (item.kecamatan_nama ?? '').trim().toLowerCase() === ownKecName)) &&
          isJenjangAllowedForScope(item.jenjang, adminScope)
      );
      const allowedLembagaIds = new Set(
        kecLembaga.map((item) => String(item.id))
      );

      setLembagaList(kecLembaga);
      setUploadTargetLembagaId((prev) => prev || String(kecLembaga[0]?.id || ''));
      setKecamatanList(
        ownKecId
          ? allKecamatan.filter((k) => String(k.id) === ownKecId)
          : []
      );
      setSiswaList(
        allSiswa.filter((s) => {
          const matchKec =
            (ownKecId && String(s.kecamatan_id) === ownKecId) ||
            (ownKecName &&
              (s.kecamatan_nama ?? '').trim().toLowerCase() === ownKecName) ||
            allowedLembagaIds.has(String(s.lembaga_id));
          if (!matchKec) return false;
          if (!adminScope) return true;
          const resolvedJenjang =
            s.jenjang || allLembagaById.get(String(s.lembaga_id))?.jenjang;
          return resolvedJenjang
            ? isJenjangAllowedForScope(resolvedJenjang, adminScope)
            : allowedLembagaIds.has(String(s.lembaga_id));
        })
      );
      setSelectedKecamatan(ownKecId || 'none');
      if (
        preselectedLembaga !== 'all' &&
        allowedLembagaIds.has(String(preselectedLembaga))
      ) {
        setSelectedLembaga(String(preselectedLembaga));
      } else {
        setSelectedLembaga('all');
      }
    } else {
      setCurrentUser(user);
      setLembagaList(allLembaga);
      setKecamatanList(allKecamatan);
      setSiswaList(allSiswa);
      if (allLembaga.length > 0) {
        setUploadTargetLembagaId((prev) => prev || String(allLembaga[0].id));
      }

      if (preselectedLembaga !== 'all') {
        const targetLembaga = allLembaga.find(
          (item) => String(item.id) === String(preselectedLembaga)
        );
        if (targetLembaga) {
          setSelectedKecamatan(String(targetLembaga.kecamatan_id));
          setSelectedLembaga(String(targetLembaga.id));
          setUploadTargetLembagaId(String(targetLembaga.id));
        }
      } else {
        setSelectedKecamatan(preselectedKecamatan);
        setSelectedLembaga('all');
      }
    }
  };

  useEffect(() => {
    const init = async () => {
      await loadData();
      await AppDataStore.syncFromSupabase();
      await loadData();
    };
    void init();
  }, [preselectedLembaga, preselectedKecamatan, preselectedJenjang]);

  if (!currentUser) return null;

  const role = normalizeRole(currentUser.role);
  const adminKecScope =
    role === 'admin_kecamatan'
      ? normalizeAdminKecamatanScope(currentUser.jenjang_scope)
      : null;
  const adminKecScopeLabel = getAdminKecamatanScopeLabel(adminKecScope);
  const ownSchool = role === 'operator_sekolah' ? lembagaList[0] : undefined;
  const effectiveOperatorLembagaId =
    ownSchool?.id || currentUser.lembaga_id || '';
  const lembagaJenjangById = new Map(
    lembagaList.map((l) => [String(l.id), l.jenjang])
  );

  const filteredSiswa = siswaList.filter((s) => {
    if (role === 'operator_sekolah') {
      if (
        !effectiveOperatorLembagaId ||
        String(s.lembaga_id) !== String(effectiveOperatorLembagaId)
      ) {
        return false;
      }
    }

    if (role === 'admin_kecamatan') {
      const ownKecId = currentUser.kecamatan_id
        ? String(currentUser.kecamatan_id)
        : '';
      const allowedLembagaIds = new Set(lembagaList.map((l) => String(l.id)));
      const matchKec =
        (ownKecId && String(s.kecamatan_id) === ownKecId) ||
        allowedLembagaIds.has(String(s.lembaga_id));
      if (!matchKec) return false;
      if (adminKecScope) {
        const resolvedJenjang =
          s.jenjang || lembagaJenjangById.get(String(s.lembaga_id));
        const matchScope = resolvedJenjang
          ? isJenjangAllowedForScope(resolvedJenjang, adminKecScope)
          : allowedLembagaIds.has(String(s.lembaga_id));
        if (!matchScope) return false;
      }
    }

    if (
      role === 'admin_dinas' &&
      selectedKecamatan !== 'all' &&
      String(s.kecamatan_id) !== String(selectedKecamatan)
    ) {
      return false;
    }

    if (
      role !== 'operator_sekolah' &&
      selectedLembaga !== 'all' &&
      String(s.lembaga_id) !== String(selectedLembaga)
    ) {
      return false;
    }

    if (selectedJenjang !== 'all') {
      const sj = String(s.jenjang || '').trim().toUpperCase();
      const targetJ = String(selectedJenjang).trim().toUpperCase();
      const matchJenjang =
        sj === targetJ ||
        (targetJ === 'KB' && sj === 'PAUD') ||
        (targetJ === 'SPS' && sj === 'POSYANDU');
      if (!matchJenjang) return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchNama = (s.nama ?? '').toLowerCase().includes(q);
      const matchNisn = s.nisn ? s.nisn.includes(q) : false;
      const matchAlamat = (s.alamat ?? '').toLowerCase().includes(q);
      const matchOrtu =
        (s.nama_ayah ?? '').toLowerCase().includes(q) ||
        (s.nama_ibu ?? '').toLowerCase().includes(q);
      return matchNama || matchNisn || matchAlamat || matchOrtu;
    }
    return true;
  });

  const totalPages = Math.ceil(filteredSiswa.length / itemsPerPage) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const paginatedSiswa = filteredSiswa.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  const handleDownloadTemplate = () => {
    const bytes = generateStudentTemplate();
    const blob = new Blob([bytes as unknown as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Template_Data_Siswa_PAUDNI_Boyolali.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenUploadModal = async () => {
    await loadData();
    setUploadMode('perbarui');
    setUploadFeedback('');
    setParsedRows([]);
    setUploadFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    setUploadTargetLembagaId(
      role === 'operator_sekolah'
        ? String(effectiveOperatorLembagaId || lembagaList[0]?.id || '')
        : String(uploadTargetLembagaId || lembagaList[0]?.id || '')
    );
    setIsUploadModalOpen(true);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFeedback('');
    setUploadFileName(file.name);
    setIsParsingFile(true);

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const buffer = ev.target?.result as ArrayBuffer;
        const res = parseAndValidateExcel(buffer);
        setParsedRows(res.rows);
      } catch (err: any) {
        setUploadFeedback(`Gagal membaca file Excel: ${err.message}`);
      } finally {
        setIsParsingFile(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDownloadUploadErrors = () => {
    const failed = parsedRows.filter((r) => !r.isValid);
    if (failed.length === 0) return;
    const bytes = generateErrorReport(failed);
    const blob = new Blob([bytes as unknown as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Laporan_Error_Siswa_${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveUploadedSiswa = async () => {
    setUploadFeedback('');

    let targetId =
      role === 'operator_sekolah'
        ? String(
          effectiveOperatorLembagaId ||
          lembagaList[0]?.id ||
          uploadTargetLembagaId ||
          ''
        ).trim()
        : String(uploadTargetLembagaId || lembagaList[0]?.id || '').trim();

    if (!targetId && role === 'operator_sekolah') {
      const { school: ensuredSchool } = await resolveOperatorSchool(currentUser);
      if (ensuredSchool) {
        targetId = String(ensuredSchool.id);
      }
    }

    if (!targetId) {
      setUploadFeedback(
        'Lembaga tujuan belum terhubung. Silakan pilih lembaga terlebih dahulu.'
      );
      return;
    }

    const validRows = parsedRows.filter((r) => r.isValid);
    const invalidCount = parsedRows.filter((r) => !r.isValid).length;

    if (validRows.length === 0) {
      setUploadFeedback('Tidak ada baris data valid untuk disimpan.');
      return;
    }

    setIsSavingUpload(true);
    try {
      const res = await AppDataStore.bulkUpsertSiswa(
        validRows,
        invalidCount,
        targetId,
        uploadMode,
        uploadFileName || 'Data_Uji_Siswa_PAUDNI_Boyolali.xlsx',
        currentUser
      );

      setIsUploadModalOpen(false);
      setParsedRows([]);
      setUploadFileName('');
      setUploadFeedback('');
      setCurrentPage(1);
      await loadData();

      setImportResult(res);
      setIsImportResultOpen(true);
    } catch (err: any) {
      setUploadFeedback(err?.message || 'Gagal menyimpan data Excel siswa.');
    } finally {
      setIsSavingUpload(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingSiswa(null);
    setFormNisn('');
    setFormNama('');
    setFormTanggalLahir('');
    setFormAlamat('');
    setFormNamaAyah('');
    setFormNamaIbu('');
    setFormLembagaId(
      role === 'operator_sekolah' && effectiveOperatorLembagaId
        ? String(effectiveOperatorLembagaId)
        : lembagaList[0]?.id || ''
    );
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (s: Siswa) => {
    if (
      role === 'operator_sekolah' &&
      (!effectiveOperatorLembagaId ||
        String(s.lembaga_id) !== String(effectiveOperatorLembagaId))
    ) {
      return;
    }
    setEditingSiswa(s);
    setFormNisn(s.nisn || '');
    setFormNama(s.nama);
    setFormTanggalLahir(s.tanggal_lahir);
    setFormAlamat(s.alamat);
    setFormNamaAyah(s.nama_ayah || '');
    setFormNamaIbu(s.nama_ibu || '');
    setFormLembagaId(
      role === 'operator_sekolah' && effectiveOperatorLembagaId
        ? String(effectiveOperatorLembagaId)
        : s.lembaga_id
    );
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSaveSiswa = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const targetLembagaId =
      role === 'operator_sekolah' && effectiveOperatorLembagaId
        ? String(effectiveOperatorLembagaId)
        : formLembagaId;

    const cleanNamaAyah = normalizeOptionalText(formNamaAyah);
    const cleanNamaIbu = normalizeOptionalText(formNamaIbu);

    if (!targetLembagaId) {
      setFormError('Akun Anda belum terhubung dengan lembaga sekolah.');
      return;
    }
    if (!formNama.trim()) {
      setFormError('Nama peserta didik wajib diisi.');
      return;
    }
    if (!formTanggalLahir) {
      setFormError('Tanggal lahir wajib diisi.');
      return;
    }
    if (!formAlamat.trim()) {
      setFormError('Alamat tempat tinggal wajib diisi.');
      return;
    }
    if (!cleanNamaIbu) {
      setFormError('Nama Ibu wajib diisi.');
      return;
    }
    if (formNisn.trim() && formNisn.trim().length !== 10) {
      setFormError('Jika diisi, NISN harus berupa 10 digit angka.');
      return;
    }

    setIsSavingForm(true);
    try {
      await AppDataStore.saveSiswa(
        {
          id: editingSiswa ? editingSiswa.id : undefined,
          nisn: formNisn.trim() || null,
          nama: formNama.trim(),
          tanggal_lahir: formTanggalLahir,
          alamat: formAlamat.trim(),
          nama_ayah: cleanNamaAyah || null,
          nama_ibu: cleanNamaIbu,
          lembaga_id: targetLembagaId,
        },
        currentUser
      );

      setIsModalOpen(false);
      await loadData();
    } catch (err: any) {
      setFormError(err.message || 'Gagal menyimpan data siswa.');
    } finally {
      setIsSavingForm(false);
    }
  };

  const handleDeleteSiswa = async (id: string) => {
    const targetSiswa = siswaList.find((item) => item.id === id);
    if (
      role === 'operator_sekolah' &&
      (!targetSiswa ||
        !effectiveOperatorLembagaId ||
        String(targetSiswa.lembaga_id) !== String(effectiveOperatorLembagaId))
    ) {
      setDeleteConfirmId(null);
      return;
    }

    try {
      if (await AppDataStore.deleteSiswa(id, currentUser)) {
        setDeleteConfirmId(null);
        await loadData();
      }
    } catch (err: any) {
      alert(err?.message || 'Gagal menghapus data siswa.');
      setDeleteConfirmId(null);
    }
  };

  const siswaScopeLabel = (() => {
    const baseScope =
      role === 'operator_sekolah'
        ? ownSchool?.nama || currentUser.lembaga_nama || 'Lembaga'
        : role === 'admin_kecamatan'
          ? `Kecamatan ${currentUser.kecamatan_nama || '-'}${
              adminKecScopeLabel ? ` (${adminKecScopeLabel})` : ''
            }`
          : selectedLembaga !== 'all'
            ? lembagaList.find((l) => String(l.id) === String(selectedLembaga))?.nama ||
              'Lembaga Terpilih'
            : selectedKecamatan !== 'all'
              ? `Kecamatan ${
                  kecamatanList.find((k) => String(k.id) === String(selectedKecamatan))
                    ?.nama || '-'
                }`
              : 'Kabupaten Boyolali';
    return `${baseScope}${selectedJenjang !== 'all' ? ` (JENJANG ${selectedJenjang})` : ''}`;
  })();
  const siswaExportTitle = `DATA PESERTA DIDIK (SISWA) PAUDNI — ${siswaScopeLabel}`;

  const handleExportExcel = () => {
    const bytes = exportSiswaToExcel(filteredSiswa, { title: siswaExportTitle });
    const blob = new Blob([bytes as unknown as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Data_Siswa_PAUDNI_Boyolali_${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const canModify = role === 'admin_dinas' || role === 'operator_sekolah';
  const validUploadCount = parsedRows.filter((r) => r.isValid).length;
  const invalidUploadCount = parsedRows.filter((r) => !r.isValid).length;
  const effectiveUploadLembagaId =
    role === 'operator_sekolah'
      ? String(effectiveOperatorLembagaId || lembagaList[0]?.id || uploadTargetLembagaId || '')
      : String(uploadTargetLembagaId || lembagaList[0]?.id || '');

  const isUploadRowExisting = (row: ParsedExcelRow) => {
    if (!row.isValid || uploadMode === 'ganti_semua') return false;
    const cleanNisn = String(row.nisn || '').trim().toLowerCase();
    const cleanNama = String(row.nama || '').trim().toLowerCase();
    const cleanTgl = String(row.tanggal_lahir || '').trim();
    return siswaList.some(
      (s) =>
        String(s.lembaga_id) === effectiveUploadLembagaId &&
        (cleanNisn
          ? String(s.nisn || '').trim().toLowerCase() === cleanNisn
          : String(s.nama || '').trim().toLowerCase() === cleanNama &&
          String(s.tanggal_lahir || '').trim() === cleanTgl)
    );
  };
  const existingUploadMatchCount = parsedRows.filter((r) => isUploadRowExisting(r)).length;
  const newUploadEstimatedCount = Math.max(0, validUploadCount - existingUploadMatchCount);

  return (
    <AppLayout
      title="Manajemen Peserta Didik"
      subtitle={
        role === 'operator_sekolah'
          ? `Kelola data peserta didik ${ownSchool?.nama || currentUser.lembaga_nama || currentUser.nama || 'lembaga yang Anda ampu'}`
          : role === 'admin_kecamatan'
            ? `Data peserta didik${adminKecScopeLabel ? ` naungan ${adminKecScopeLabel}` : ''} wilayah Kecamatan ${currentUser.kecamatan_nama || ''}`
            : 'Kelola, cari, dan telusuri data siswa jenjang TK, KB, SPS, dan TPA'
      }
      breadcrumbs={[{ label: 'Data Siswa' }]}
    >

      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 no-print">
        <div>
          <span className="text-xs font-semibold text-slate-500">
            Ditemukan{' '}
            <strong className="text-blue-700">{filteredSiswa.length}</strong>{' '}
            peserta didik
            {role === 'operator_sekolah' &&
              (ownSchool?.nama || currentUser.lembaga_nama || currentUser.nama)
              ? ` di ${ownSchool?.nama || currentUser.lembaga_nama || currentUser.nama}`
              : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportExcel}
            leftIcon={<Download className="w-4 h-4" />}
          >
            Ekspor Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            disabled={filteredSiswa.length === 0}
            leftIcon={<Printer className="w-4 h-4" />}
          >
            Cetak / PDF
          </Button>

          {canModify && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadTemplate}
                leftIcon={<Download className="w-4 h-4" />}
              >
                Unduh Template
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleOpenUploadModal}
                leftIcon={<UploadCloud className="w-4 h-4" />}
              >
                Unggah Excel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleOpenAdd}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Tambah Siswa Manual
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filter Card */}
      <Card className="mb-6 no-print">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div
              className={
                role === 'operator_sekolah'
                  ? 'sm:col-span-2 lg:col-span-3'
                  : ''
              }
            >
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Pencarian (Nama / NISN / Alamat)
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
                  className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 outline-none"
                />
              </div>
            </div>

            {role === 'admin_dinas' && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Kecamatan
                </label>
                <select
                  value={selectedKecamatan}
                  onChange={(e) => {
                    setSelectedKecamatan(e.target.value);
                    setSelectedLembaga('all');
                    setCurrentPage(1);
                  }}
                  className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 focus:ring-1 focus:ring-blue-600 outline-none"
                >
                  <option value="all">Semua Kecamatan</option>
                  {kecamatanList.map((k) => (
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
                  Lembaga
                </label>
                <select
                  value={selectedLembaga}
                  onChange={(e) => {
                    setSelectedLembaga(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 focus:ring-1 focus:ring-blue-600 outline-none truncate"
                >
                  <option value="all">Semua Lembaga</option>
                  {lembagaList
                    .filter(
                      (l) =>
                        selectedKecamatan === 'all' ||
                        String(l.kecamatan_id) === String(selectedKecamatan)
                    )
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.nama} ({l.jenjang})
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Jenjang
              </label>
              <select
                value={selectedJenjang}
                onChange={(e) => {
                  setSelectedJenjang(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 focus:ring-1 focus:ring-blue-600 outline-none"
              >
                <option value="all">
                  {adminKecScope === 'tk'
                    ? 'Semua (Khusus TK)'
                    : adminKecScope === 'kb_sps_tpa'
                      ? 'Semua (KB, SPS, TPA)'
                      : 'Semua Jenjang'}
                </option>
                {adminKecScope !== 'kb_sps_tpa' && (
                  <option value="TK">TK (Taman Kanak-Kanak)</option>
                )}
                {adminKecScope !== 'tk' && (
                  <>
                    <option value="PAUD">PAUD</option>
                    <option value="Posyandu">Posyandu</option>
                    <option value="KB">KB (Kelompok Bermain)</option>
                    <option value="SPS">SPS (Satuan PAUD Sejenis)</option>
                    <option value="TPA">TPA (Taman Penitipan Anak)</option>
                  </>
                )}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Student Data Table */}
      <Card className="print:hidden">
        <TableRowLimitBar
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filteredSiswa.length}
          itemsPerPage={itemsPerPage}
          onItemsPerPageChange={(next) => {
            setItemsPerPage(next);
            setCurrentPage(1);
          }}
          itemLabel="siswa"
        />
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-4 w-12 text-center">No</th>
                <th className="py-3 px-4">Nama Lengkap &amp; NISN</th>
                <th className="py-3 px-4">Tanggal Lahir &amp; Usia</th>
                <th className="py-3 px-4">Alamat Tempat Tinggal</th>
                <th className="py-3 px-4">Orang Tua (Ayah / Ibu)</th>
                <th className="py-3 px-4">Lembaga &amp; Jenjang</th>
                {canModify && (
                  <th className="py-3 px-4 text-center w-24 no-print">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedSiswa.length === 0 ? (
                <tr>
                  <td
                    colSpan={canModify ? 7 : 6}
                    className="py-12 text-center text-slate-400"
                  >
                    <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-600">
                      Tidak ada data peserta didik
                    </p>
                    <p className="text-[11px] mt-0.5">
                      Coba sesuaikan kata kunci pencarian atau filter yang dipilih.
                    </p>
                  </td>
                </tr>
              ) : (
                <>
                  {paginatedSiswa.map((s, idx) => {
                    const age = calculateAge(s.tanggal_lahir);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/80 transition print:hidden">
                        <td className="py-3 px-4 text-center text-slate-400 font-medium">
                          {(safePage - 1) * itemsPerPage + idx + 1}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-900">{s.nama}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            NISN:{' '}
                            {s.nisn ? (
                              <span className="font-mono text-blue-700 font-medium">
                                {s.nisn}
                              </span>
                            ) : (
                              <span className="italic text-slate-400">
                                Belum memiliki NISN
                              </span>
                            )}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-slate-800 font-medium">
                            {formatDateIndo(s.tanggal_lahir)}
                          </p>
                          {age !== null && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                              {age} Tahun
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-700 max-w-xs truncate">
                          {s.alamat}
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-slate-800 font-medium">
                            Ayah: {s.nama_ayah || '-'}
                          </p>
                          <p className="text-slate-500 text-[11px]">
                            Ibu: {s.nama_ibu || '-'}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900 truncate max-w-[180px]">
                            {s.lembaga_nama}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <JenjangBadge jenjang={s.jenjang || 'TK'} />
                            <span className="text-[10px] text-slate-400">
                              Kec. {s.kecamatan_nama}
                            </span>
                          </div>
                        </td>
                        {canModify && (
                          <td className="py-3 px-4 text-center no-print">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => handleOpenEdit(s)}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                                title="Edit Data"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setDeleteConfirmId(s.id)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                title="Hapus Data"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </>
              )}
            </tbody>
          </table>
        </CardContent>

        <TablePaginationControls
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filteredSiswa.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(next) => {
            setItemsPerPage(next);
            setCurrentPage(1);
          }}
          itemLabel="siswa"
          showRowLimitInput={false}
          showRangeInfo={false}
        />
      </Card>

      {/* Tabel Khusus Cetak PDF Data Siswa (Kolom NISN & Nama Terpisah) */}
      <div className="hidden print:block">
        <h2 className="text-xs font-bold uppercase tracking-tight text-slate-900 mb-2">
          {siswaExportTitle}
        </h2>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 font-bold">
              <th className="py-1.5 px-2 text-center w-9">No</th>
              <th className="py-1.5 px-2">NISN</th>
              <th className="py-1.5 px-2">Nama Lengkap</th>
              <th className="py-1.5 px-2">Tgl Lahir</th>
              <th className="py-1.5 px-2 text-center">Usia</th>
              <th className="py-1.5 px-2">Alamat</th>
              <th className="py-1.5 px-2">Orang Tua (Ayah / Ibu)</th>
              <th className="py-1.5 px-2">Lembaga</th>
              <th className="py-1.5 px-2">Jenjang</th>
              <th className="py-1.5 px-2">Kecamatan</th>
            </tr>
          </thead>
          <tbody>
            {filteredSiswa.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-4 text-center">
                  Tidak ada data peserta didik.
                </td>
              </tr>
            ) : (
              filteredSiswa.map((s, idx) => {
                const age = calculateAge(s.tanggal_lahir);
                return (
                  <tr key={`print-${s.id}`}>
                    <td className="py-1 px-2 text-center">{idx + 1}</td>
                    <td className="py-1 px-2 font-mono">{s.nisn || '-'}</td>
                    <td className="py-1 px-2 font-bold">{s.nama || '-'}</td>
                    <td className="py-1 px-2">
                      {formatDateIndo(s.tanggal_lahir) || '-'}
                    </td>
                    <td className="py-1 px-2 text-center">
                      {age !== null ? `${age} th` : '-'}
                    </td>
                    <td className="py-1 px-2">{s.alamat || '-'}</td>
                    <td className="py-1 px-2">
                      {s.nama_ayah || '-'} / {s.nama_ibu || '-'}
                    </td>
                    <td className="py-1 px-2">{s.lembaga_nama || '-'}</td>
                    <td className="py-1 px-2">{s.jenjang || 'TK'}</td>
                    <td className="py-1 px-2">{s.kecamatan_nama || '-'}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Unggah Excel Siswa */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        title="Unggah Data Peserta Didik via Excel"
        description="Gunakan template resmi dengan kolom NISN, Nama, Tanggal Lahir, Alamat, Nama Ayah, dan Nama Ibu."
      >
        <div className="space-y-4 text-xs">
          {uploadFeedback && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadFeedback}</span>
            </div>
          )}

          {role !== 'operator_sekolah' ? (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Lembaga Tujuan *
              </label>
              <select
                value={uploadTargetLembagaId}
                onChange={(e) => setUploadTargetLembagaId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800 outline-none focus:ring-1 focus:ring-blue-600"
              >
                {lembagaList.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nama} ({l.jenjang} - Kec. {l.kecamatan_nama})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="p-2.5 bg-blue-50 rounded-lg text-blue-900 border border-blue-100">
              <span className="font-bold">Lembaga Tujuan: </span>
              {ownSchool?.nama ||
                currentUser.lembaga_nama ||
                currentUser.nama ||
                'Lembaga tidak terdeteksi'}
              {(ownSchool?.kecamatan_nama || currentUser.kecamatan_nama) && (
                <span className="text-blue-700">
                  {' '}
                  (Kec. {ownSchool?.kecamatan_nama || currentUser.kecamatan_nama})
                </span>
              )}
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Mode Pembaruan
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label
                className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer ${uploadMode === 'perbarui'
                  ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold'
                  : 'border-slate-200 text-slate-600'
                  }`}
              >
                <input
                  type="radio"
                  name="siswaUploadMode"
                  checked={uploadMode === 'perbarui'}
                  onChange={() => setUploadMode('perbarui')}
                />
                <span>Perbarui Saja (Upsert)</span>
              </label>
              <label
                className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer ${uploadMode === 'ganti_semua'
                  ? 'border-rose-600 bg-rose-50 text-rose-900 font-semibold'
                  : 'border-slate-200 text-slate-600'
                  }`}
              >
                <input
                  type="radio"
                  name="siswaUploadMode"
                  checked={uploadMode === 'ganti_semua'}
                  onChange={() => setUploadMode('ganti_semua')}
                />
                <span>Ganti Semua Data</span>
              </label>
            </div>
          </div>

          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 hover:border-blue-600 rounded-xl p-5 text-center cursor-pointer bg-slate-50/60"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileSelect}
              className="hidden"
            />
            <UploadCloud className="w-7 h-7 mx-auto text-blue-600 mb-1.5" />
            <p className="font-bold text-slate-800">
              {isParsingFile
                ? 'Memvalidasi file...'
                : uploadFileName || 'Klik untuk memilih file Excel (.xlsx / .csv)'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Belum punya formatnya? Klik tombol <strong>Unduh Template</strong> di toolbar.
            </p>
          </div>

          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="success">{newUploadEstimatedCount} Baru</Badge>
                  {existingUploadMatchCount > 0 && (
                    <Badge variant="info">
                      {existingUploadMatchCount} Sudah Ada (Otomatis Disesuaikan)
                    </Badge>
                  )}
                  {invalidUploadCount > 0 && (
                    <Badge variant="danger">{invalidUploadCount} Error Format</Badge>
                  )}
                </div>
                {invalidUploadCount > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleDownloadUploadErrors}
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                  >
                    Unduh Error
                  </Button>
                )}
              </div>

              <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="bg-slate-100 sticky top-0">
                    <tr>
                      <th className="py-2 px-2">Baris</th>
                      <th className="py-2 px-2">Status</th>
                      <th className="py-2 px-2">Nama</th>
                      <th className="py-2 px-2">Ayah / Ibu</th>
                      <th className="py-2 px-2">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.map((r) => {
                      const alreadyExists = isUploadRowExisting(r);
                      const note =
                        r.errors.length > 0
                          ? r.errors.join('; ')
                          : r.warnings.length > 0
                            ? r.warnings.join('; ')
                            : alreadyExists
                              ? 'Sudah ada di sistem — otomatis disesuaikan'
                              : 'Baru';
                      return (
                        <tr
                          key={r.rowNumber}
                          className={
                            !r.isValid
                              ? 'bg-rose-50/50'
                              : alreadyExists || r.warnings.length > 0
                                ? 'bg-blue-50/40'
                                : ''
                          }
                        >
                          <td className="py-1.5 px-2 font-mono">{r.rowNumber}</td>
                          <td className="py-1.5 px-2">
                            {!r.isValid ? (
                              <span className="text-rose-700 font-semibold">Error</span>
                            ) : alreadyExists ? (
                              <span className="text-blue-700 font-semibold">Sudah Ada</span>
                            ) : (
                              <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Baru
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 px-2 font-medium">{r.nama || '-'}</td>
                          <td className="py-1.5 px-2">
                            {r.nama_ayah || '-'} / {r.nama_ibu || '-'}
                          </td>
                          <td
                            className={`py-1.5 px-2 ${r.errors.length > 0
                              ? 'text-rose-700'
                              : alreadyExists || r.warnings.length > 0
                                ? 'text-blue-700'
                                : 'text-slate-500'
                              }`}
                          >
                            {note}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsUploadModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={validUploadCount === 0 || isParsingFile || isSavingUpload}
              onClick={handleSaveUploadedSiswa}
            >
              {isSavingUpload
                ? 'Menyimpan...'
                : `Simpan ${validUploadCount} Data Valid`}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Form Tambah / Edit Siswa */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          editingSiswa
            ? 'Ubah Data Peserta Didik'
            : 'Tambah Peserta Didik Manual'
        }
        description="Pastikan data identitas anak sesuai dengan Kartu Keluarga / Akta Kelahiran."
      >
        <form onSubmit={handleSaveSiswa} className="space-y-4 text-xs">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
              {formError}
            </div>
          )}

          {role === 'admin_dinas' ? (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Lembaga Naungan *
              </label>
              <select
                value={formLembagaId}
                onChange={(e) => setFormLembagaId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800 outline-none focus:ring-1 focus:ring-blue-600"
              >
                {lembagaList.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nama} ({l.jenjang} - Kec. {l.kecamatan_nama})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="p-2.5 bg-blue-50 rounded-lg text-blue-900 border border-blue-100">
              <span className="font-bold">Lembaga: </span>
              {ownSchool?.nama ||
                currentUser.lembaga_nama ||
                currentUser.nama ||
                'Lembaga tidak terdeteksi'}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nama Lengkap Peserta Didik *
              </label>
              <input
                type="text"
                required
                value={formNama}
                onChange={(e) => setFormNama(e.target.value)}
                placeholder="Contoh: Nurfadilah Putri"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                NISN (10 Digit - Boleh Kosong)
              </label>
              <input
                type="text"
                maxLength={10}
                value={formNisn}
                onChange={(e) =>
                  setFormNisn(e.target.value.replace(/[^0-9]/g, ''))
                }
                placeholder="Kosongkan jika belum memiliki NISN"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Tanggal Lahir *
            </label>
            <input
              type="date"
              required
              max={new Date().toISOString().slice(0, 10)}
              value={formTanggalLahir}
              onChange={(e) => setFormTanggalLahir(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Alamat Tempat Tinggal *
            </label>
            <textarea
              required
              rows={2}
              value={formAlamat}
              onChange={(e) => setFormAlamat(e.target.value)}
              placeholder="Contoh: Dusun Kemiri RT 02/03, Mojosongo"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nama Ayah Kandung (Opsional)
              </label>
              <input
                type="text"
                value={formNamaAyah}
                onChange={(e) => setFormNamaAyah(e.target.value)}
                placeholder="Kosongkan atau '-' jika belum ada"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nama Ibu Kandung *
              </label>
              <input
                type="text"
                required
                value={formNamaIbu}
                onChange={(e) => setFormNamaIbu(e.target.value)}
                placeholder="Nama Ibu"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSavingForm}
            >
              {isSavingForm ? 'Menyimpan...' : 'Simpan Data Siswa'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Hapus */}
      <Modal
        isOpen={Boolean(deleteConfirmId)}
        onClose={() => setDeleteConfirmId(null)}
        title="Konfirmasi Hapus Data Siswa"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600">
            Apakah Anda yakin ingin menghapus data peserta didik ini dari
            sistem? Tindakan ini tidak dapat dibatalkan.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteConfirmId(null)}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() =>
                deleteConfirmId && handleDeleteSiswa(deleteConfirmId)
              }
            >
              Ya, Hapus Data
            </Button>
          </div>
        </div>
      </Modal>

      <ImportResultModal
        isOpen={isImportResultOpen}
        onClose={() => setIsImportResultOpen(false)}
        title="Hasil Impor Data Siswa"
        entityLabel="siswa"
        result={importResult}
      />
    </AppLayout>
  );
}

export default function SiswaPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[400px] text-xs text-slate-500">
          Memuat data peserta didik...
        </div>
      }
    >
      <SiswaContent />
    </Suspense>
  );
}