'use client';

import React, { useState, useRef, useMemo } from 'react';
import {
  UploadCloud,
  Download,
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { AppDataStore } from '@/lib/store';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import {
  generateUserImportTemplate,
  generateUserImportCsvTemplate,
  parseAndValidateUsersImport,
  generateUserImportErrorReport,
} from '@/lib/excel';
import {
  Kecamatan,
  Lembaga,
  UserProfile,
  ParsedUserImportRow,
  BulkImportResult,
  getAdminKecamatanScopeLabel,
} from '@/lib/types';

export interface ImportedUserRecord extends UserProfile {
  password_status?: 'default' | 'changed';
}

interface UserImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  kecamatanList: Kecamatan[];
  lembagaList: Lembaga[];
  existingUsers: UserProfile[];
  currentUser: UserProfile;
  onImported: (
    result: BulkImportResult,
    createdUsers: ImportedUserRecord[]
  ) => Promise<void> | void;
}

export const UserImportModal: React.FC<UserImportModalProps> = ({
  isOpen,
  onClose,
  kecamatanList,
  lembagaList,
  existingUsers,
  currentUser,
  onImported,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadFileName, setUploadFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedUserImportRow[]>([]);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [importProgress, setImportProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [uploadFeedback, setUploadFeedback] = useState('');

  const handleClose = () => {
    if (isImporting) return;
    setParsedRows([]);
    setUploadFileName('');
    setUploadFeedback('');
    setImportProgress(null);
    setIsDragging(false);
    onClose();
  };

  const handleDownloadXlsxTemplate = () => {
    const bytes = generateUserImportTemplate();
    const blob = new Blob([bytes as unknown as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Template_Import_Akun_SIM_PAUDNI_Boyolali.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsvTemplate = () => {
    const csv = generateUserImportCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Template_Import_Akun_SIM_PAUDNI_Boyolali.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const processFile = async (file: File) => {
    const lowerName = file.name.toLowerCase();
    if (
      !lowerName.endsWith('.xlsx') &&
      !lowerName.endsWith('.xls') &&
      !lowerName.endsWith('.csv')
    ) {
      setUploadFeedback(
        'Format file tidak didukung. Gunakan file .xlsx, .xls, atau .csv.'
      );
      return;
    }

    setUploadFileName(file.name);
    setUploadFeedback('');
    setIsParsingFile(true);
    try {
      const buffer = await file.arrayBuffer();
      const { rows } = parseAndValidateUsersImport(buffer, file.name, {
        kecamatanList,
      });
      if (rows.length === 0) {
        setUploadFeedback(
          'File tidak memiliki baris data. Pastikan baris pertama berisi header kolom template.'
        );
      }
      setParsedRows(rows);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal membaca file Excel / CSV akun.';
      setUploadFeedback(msg);
      setParsedRows([]);
    } finally {
      setIsParsingFile(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processFile(file);
    if (e.target) e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const handleDownloadErrors = () => {
    const failed = parsedRows.filter((r) => !r.isValid);
    const bytes = generateUserImportErrorReport(failed);
    const blob = new Blob([bytes as unknown as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Laporan_Error_Import_Akun_${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const existingEmailSet = useMemo(
    () =>
      new Set(
        existingUsers
          .map((u) => String(u.email || '').trim().toLowerCase())
          .filter(Boolean)
      ),
    [existingUsers]
  );

  const rowClassification = useMemo(() => {
    const seenInFile = new Set<string>();
    const map = new Map<
      number,
      { status: 'error' | 'existing' | 'duplicate' | 'new'; note: string }
    >();

    for (const r of parsedRows) {
      if (!r.isValid) {
        map.set(r.rowNumber, {
          status: 'error',
          note: r.errors.join('; '),
        });
        continue;
      }

      const emailKey = r.email.trim().toLowerCase();
      if (existingEmailSet.has(emailKey)) {
        map.set(r.rowNumber, {
          status: 'existing',
          note: 'Email sudah terdaftar di sistem — otomatis dilewati',
        });
        continue;
      }

      if (seenInFile.has(emailKey)) {
        map.set(r.rowNumber, {
          status: 'duplicate',
          note: r.warnings.join('; ') || 'Duplikat email dalam file — dilewati',
        });
        continue;
      }

      seenInFile.add(emailKey);
      map.set(r.rowNumber, {
        status: 'new',
        note: r.warnings.length > 0 ? r.warnings.join('; ') : 'Siap diimpor',
      });
    }
    return map;
  }, [parsedRows, existingEmailSet]);

  const validCount = parsedRows.filter((r) => r.isValid).length;
  const invalidCount = parsedRows.filter((r) => !r.isValid).length;
  const newEstimatedCount = parsedRows.filter(
    (r) => rowClassification.get(r.rowNumber)?.status === 'new'
  ).length;
  const existingMatchCount = parsedRows.filter((r) => {
    const st = rowClassification.get(r.rowNumber)?.status;
    return st === 'existing' || st === 'duplicate';
  }).length;

  const handleImport = async () => {
    setUploadFeedback('');
    const validRows = parsedRows.filter((r) => r.isValid);
    if (validRows.length === 0) {
      setUploadFeedback('Tidak ada baris akun valid untuk diproses.');
      return;
    }

    setIsImporting(true);
    const usingSupabase = isSupabaseConfigured();
    const seenEmails = new Set<string>();
    const createdUsers: ImportedUserRecord[] = [];
    const existingDetails: string[] = [];
    let insertedCount = 0;
    let skippedExistingCount = 0;
    let serverErrorCount = 0;

    const toProcess = validRows.filter((r) => {
      const emailKey = r.email.trim().toLowerCase();
      if (existingEmailSet.has(emailKey)) {
        skippedExistingCount += 1;
        existingDetails.push(
          `Baris ${r.rowNumber} (${r.email}): sudah terdaftar di sistem (dilewati)`
        );
        return false;
      }
      if (seenEmails.has(emailKey)) {
        skippedExistingCount += 1;
        existingDetails.push(
          `Baris ${r.rowNumber} (${r.email}): duplikat email dalam file (dilewati)`
        );
        return false;
      }
      seenEmails.add(emailKey);
      return true;
    });

    setImportProgress({ done: 0, total: toProcess.length });

    const lembagaListSnapshot = [...lembagaList];
    const kecamatanById = new Map(
      kecamatanList.map((k) => [String(k.id), k])
    );

    try {
      for (let i = 0; i < toProcess.length; i++) {
        const row = toProcess[i];
        const kecObj = row.kecamatan_id
          ? kecamatanById.get(String(row.kecamatan_id))
          : undefined;
        const resolvedKecId =
          row.role === 'admin_dinas' ? null : row.kecamatan_id || null;
        const resolvedKecNama =
          row.role === 'admin_dinas'
            ? null
            : kecObj?.nama || row.kecamatan_nama || null;

        let matchedLembaga: Lembaga | undefined;
        if (row.role === 'operator_sekolah') {
          matchedLembaga = lembagaListSnapshot.find(
            (l) =>
              l.nama.trim().toLowerCase() ===
                row.lembaga_nama.trim().toLowerCase() &&
              (!resolvedKecId ||
                String(l.kecamatan_id || '') === String(resolvedKecId))
          );
        }

        if (usingSupabase) {
          let resolvedLembagaId = matchedLembaga?.id
            ? String(matchedLembaga.id)
            : null;
          if (
            row.role === 'operator_sekolah' &&
            !resolvedLembagaId &&
            row.lembaga_nama
          ) {
            try {
              const createdLem = await AppDataStore.addLembaga({
                nama: row.lembaga_nama,
                jenjang: row.jenjang_lembaga,
                kecamatan_id: resolvedKecId,
                kecamatan_nama: resolvedKecNama,
              });
              if (createdLem?.id) {
                resolvedLembagaId = String(createdLem.id);
                lembagaListSnapshot.push(createdLem);
              }
            } catch {
              // Tetap lanjutkan agar API /api/pengguna menangani fallback pembuatan lembaga
            }
          }

          try {
            const res = await fetch('/api/pengguna', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                nama: row.nama,
                email: row.email,
                password: row.password,
                role: row.role,
                kecamatan_id: resolvedKecId,
                kecamatan_nama: resolvedKecNama,
                lembaga_id:
                  row.role === 'operator_sekolah' ? resolvedLembagaId : null,
                lembaga_nama:
                  row.role === 'operator_sekolah' ? row.lembaga_nama : null,
                jenjang: matchedLembaga?.jenjang || row.jenjang_lembaga,
                jenjang_scope:
                  row.role === 'admin_kecamatan' ? row.naungan : null,
              }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              const errMsg = String(data.error || 'Gagal membuat akun');
              const lowerErr = errMsg.toLowerCase();
              if (
                lowerErr.includes('already') ||
                lowerErr.includes('registered') ||
                lowerErr.includes('exists') ||
                lowerErr.includes('terdaftar')
              ) {
                skippedExistingCount += 1;
                existingDetails.push(
                  `Baris ${row.rowNumber} (${row.email}): sudah terdaftar di Supabase Auth (dilewati)`
                );
              } else {
                serverErrorCount += 1;
                existingDetails.push(
                  `Baris ${row.rowNumber} (${row.email}): gagal — ${errMsg}`
                );
              }
            } else {
              insertedCount += 1;
              createdUsers.push({
                id: data.id || `usr-${Date.now()}-${i}`,
                nama: row.nama,
                email: row.email,
                role: row.role,
                kecamatan_id: data.kecamatan_id ?? resolvedKecId,
                kecamatan_nama: data.kecamatan_nama ?? resolvedKecNama,
                lembaga_id: data.lembaga_id ?? resolvedLembagaId,
                lembaga_nama:
                  data.lembaga_nama ??
                  (row.role === 'operator_sekolah' ? row.lembaga_nama : null),
                jenjang_scope:
                  row.role === 'admin_kecamatan'
                    ? (data.jenjang_scope ?? row.naungan ?? null)
                    : null,
                password_status: row.isDefaultPassword ? 'default' : 'changed',
                aktif: true,
                created_at: new Date().toISOString(),
              });
            }
          } catch (err: unknown) {
            serverErrorCount += 1;
            const msg =
              err instanceof Error ? err.message : 'Kesalahan jaringan';
            existingDetails.push(
              `Baris ${row.rowNumber} (${row.email}): gagal — ${msg}`
            );
          }
        } else {
          let localLembagaId = matchedLembaga?.id
            ? String(matchedLembaga.id)
            : null;
          if (
            row.role === 'operator_sekolah' &&
            !localLembagaId &&
            row.lembaga_nama
          ) {
            const createdLem = await AppDataStore.addLembaga({
              nama: row.lembaga_nama,
              jenjang: row.jenjang_lembaga,
              kecamatan_id: resolvedKecId,
              kecamatan_nama: resolvedKecNama,
            });
            localLembagaId = createdLem?.id ? String(createdLem.id) : null;
            if (createdLem) lembagaListSnapshot.push(createdLem);
          }

          insertedCount += 1;
          createdUsers.push({
            id: `usr-${Date.now()}-${i}`,
            nama: row.nama,
            email: row.email,
            role: row.role,
            kecamatan_id: resolvedKecId,
            kecamatan_nama: resolvedKecNama,
            lembaga_id: localLembagaId,
            lembaga_nama:
              row.role === 'operator_sekolah' ? row.lembaga_nama : null,
            jenjang_scope:
              row.role === 'admin_kecamatan' ? row.naungan : null,
            password_status: row.isDefaultPassword ? 'default' : 'changed',
            aktif: true,
            created_at: new Date().toISOString(),
          });
        }

        setImportProgress({ done: i + 1, total: toProcess.length });
      }

      if (insertedCount > 0) {
        await AppDataStore.addActivityLog(
          'IMPOR_AKUN',
          `Mengimpor ${insertedCount} akun baru dari file ${
            uploadFileName || 'template'
          }${
            skippedExistingCount > 0
              ? ` (${skippedExistingCount} dilewati)`
              : ''
          }`,
          currentUser
        );
      }

      await AppDataStore.syncFromSupabase(true);

      const finalResult: BulkImportResult = {
        successCount: insertedCount + skippedExistingCount,
        insertedCount,
        updatedCount: 0,
        skippedExistingCount,
        invalidCount: invalidCount + serverErrorCount,
        existingDetails,
      };

      setParsedRows([]);
      setUploadFileName('');
      setUploadFeedback('');
      setImportProgress(null);
      onClose();
      await onImported(finalResult, createdUsers);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Import Akun Pengguna"
      description="Unggah file Excel (.xlsx / .xls) atau CSV untuk membuat banyak akun sekaligus (Admin Kecamatan TK / KB-SPS-TPA & Operator Sekolah)."
      maxWidth="4xl"
    >
      <div className="space-y-4 text-xs">
        {uploadFeedback && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{uploadFeedback}</span>
          </div>
        )}

        {/* Bar Download Template & Petunjuk Singkat */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-slate-800">
                  Unduh Template Import Akun
                </p>
                <p className="text-[11px] text-slate-600">
                  Template sudah berisi contoh <strong>Admin Kecamatan (TK)</strong>,{' '}
                  <strong>Admin Kecamatan (KB, SPS, TPA)</strong>, dan{' '}
                  <strong>Operator Sekolah</strong> beserta petunjuk pengisiannya.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadXlsxTemplate}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                Download Template (.xlsx)
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadCsvTemplate}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                Template (.csv)
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 pt-2 border-t border-slate-200/80 text-[11px] text-slate-600">
            <p>
              • <strong>Nama Lengkap</strong>: Nama lembaga/instansi atau wilayah kecamatan
            </p>
            <p>
              • <strong>Role valid</strong>: <code>operator_sekolah</code>,{' '}
              <code>admin_kecamatan</code>, <code>admin_dinas</code>
            </p>
            <p>
              • <strong>Naungan Admin Kec.</strong>: <code>TK</code> atau{' '}
              <code>KB, SPS, TPA</code>
            </p>
            <p>
              • <strong>Jenjang Lembaga</strong>: <code>TK</code>, <code>PAUD</code>,{' '}
              <code>Posyandu</code>, <code>KB</code>, <code>SPS</code>, <code>TPA</code>
            </p>
            <p>
              • <strong>Password</strong>: Opsional (kosong = <code>123456</code>, isi min. 6 karakter)
            </p>
            <p>
              • <strong>Lembaga (Operator)</strong>: Wajib diisi; otomatis dibuat jika belum ada
            </p>
          </div>
        </div>

        {/* Dropzone Pilih / Seret File */}
        <div
          onClick={() => !isImporting && fileInputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={(e) => void handleDrop(e)}
          className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
            isDragging
              ? 'border-blue-600 bg-blue-50/70'
              : 'border-slate-300 hover:border-blue-600 bg-slate-50/60'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => void handleFileSelect(e)}
            className="hidden"
          />
          <UploadCloud
            className={`w-8 h-8 mx-auto mb-1.5 ${
              isDragging ? 'text-blue-700' : 'text-blue-600'
            }`}
          />
          <p className="font-bold text-slate-800">
            {isParsingFile
              ? 'Memeriksa isi file...'
              : uploadFileName ||
                'Klik untuk memilih atau seret file (.xlsx, .xls, .csv) ke sini'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Email yang sudah terdaftar di sistem atau duplikat dalam file akan otomatis dilewati.
          </p>
        </div>

        {/* Tabel Pratinjau & Validasi */}
        {parsedRows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">{newEstimatedCount} Akun Baru</Badge>
                {existingMatchCount > 0 && (
                  <Badge variant="info">
                    {existingMatchCount} Sudah Ada / Duplikat (Dilewati)
                  </Badge>
                )}
                {invalidCount > 0 && (
                  <Badge variant="danger">{invalidCount} Error Format</Badge>
                )}
              </div>
              {invalidCount > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadErrors}
                  leftIcon={<Download className="w-3.5 h-3.5" />}
                >
                  Unduh Laporan Error
                </Button>
              )}
            </div>

            <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-slate-100 sticky top-0 z-10 border-b border-slate-200 text-slate-700 font-semibold">
                  <tr>
                    <th className="py-2 px-2.5 w-12 text-center">Baris</th>
                    <th className="py-2 px-2.5">Status</th>
                    <th className="py-2 px-2.5">Nama &amp; Email</th>
                    <th className="py-2 px-2.5">Role &amp; Naungan</th>
                    <th className="py-2 px-2.5">Kecamatan / Lembaga</th>
                    <th className="py-2 px-2.5">Password</th>
                    <th className="py-2 px-2.5">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {parsedRows.map((r) => {
                    const cls = rowClassification.get(r.rowNumber) || {
                      status: 'error',
                      note: '',
                    };
                    const naunganLabel =
                      r.role === 'admin_kecamatan'
                        ? getAdminKecamatanScopeLabel(r.naungan)
                        : null;
                    return (
                      <tr
                        key={r.rowNumber}
                        className={
                          cls.status === 'error'
                            ? 'bg-rose-50/60'
                            : cls.status === 'existing' ||
                                cls.status === 'duplicate'
                              ? 'bg-blue-50/40'
                              : r.warnings.length > 0
                                ? 'bg-amber-50/40'
                                : ''
                        }
                      >
                        <td className="py-2 px-2.5 text-center font-mono text-slate-500">
                          {r.rowNumber}
                        </td>
                        <td className="py-2 px-2.5 whitespace-nowrap">
                          {cls.status === 'error' ? (
                            <span className="text-rose-700 font-semibold">
                              Error
                            </span>
                          ) : cls.status === 'existing' ? (
                            <span className="text-blue-700 font-semibold">
                              Sudah Ada
                            </span>
                          ) : cls.status === 'duplicate' ? (
                            <span className="text-blue-700 font-semibold">
                              Duplikat
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Baru
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2.5">
                          <div className="font-semibold text-slate-800">
                            {r.nama || '-'}
                          </div>
                          <div className="font-mono text-[10px] text-slate-500">
                            {r.email || '-'}
                          </div>
                        </td>
                        <td className="py-2 px-2.5">
                          <div className="font-medium text-slate-700">
                            {r.role === 'admin_dinas'
                              ? 'Admin Dinas'
                              : r.role === 'admin_kecamatan'
                                ? 'Admin Kecamatan'
                                : 'Operator Sekolah'}
                          </div>
                          {r.role === 'admin_kecamatan' && (
                            <span
                              className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                r.naungan === 'tk'
                                  ? 'bg-blue-50 text-blue-700'
                                  : r.naungan === 'kb_sps_tpa'
                                    ? 'bg-purple-50 text-purple-700'
                                    : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {naunganLabel || 'Semua (Fallback)'}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2.5 text-slate-600">
                          {r.role === 'admin_dinas' ? (
                            <span className="text-slate-400">Dinas</span>
                          ) : (
                            <>
                              {r.lembaga_nama && (
                                <div className="font-medium text-slate-800">
                                  {r.lembaga_nama} ({r.jenjang_lembaga})
                                </div>
                              )}
                              <div>
                                {r.kecamatan_nama
                                  ? `Kec. ${r.kecamatan_nama}`
                                  : '-'}
                              </div>
                            </>
                          )}
                        </td>
                        <td className="py-2 px-2.5 whitespace-nowrap text-slate-600">
                          {r.isDefaultPassword ? (
                            <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 font-mono text-[10px]">
                              Default (123456)
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px]">
                              Custom ({r.password.length} kar.)
                            </span>
                          )}
                        </td>
                        <td
                          className={`py-2 px-2.5 ${
                            cls.status === 'error'
                              ? 'text-rose-700'
                              : cls.status === 'existing' ||
                                  cls.status === 'duplicate'
                                ? 'text-blue-700'
                                : r.warnings.length > 0
                                  ? 'text-amber-700'
                                  : 'text-slate-500'
                          }`}
                        >
                          {cls.note}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {isImporting && importProgress && (
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 flex items-center justify-between">
            <span className="font-semibold">
              Membuat akun secara aman melalui autentikasi sistem...
            </span>
            <span className="font-mono font-bold">
              {importProgress.done} / {importProgress.total}
            </span>
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isImporting}
            onClick={handleClose}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={validCount === 0 || isParsingFile || isImporting}
            isLoading={isImporting}
            onClick={() => void handleImport()}
          >
            {isImporting
              ? `Mengimpor ${importProgress?.done ?? 0}/${importProgress?.total ?? 0}...`
              : `Proses ${validCount} Baris Valid`}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
