'use client';

import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  Download,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { AppDataStore } from '@/lib/store';
import {
  generateLembagaTemplate,
  parseAndValidateLembagaExcel,
  generateLembagaErrorReport,
} from '@/lib/excel';
import {
  Lembaga,
  UserProfile,
  ParsedLembagaExcelRow,
  BulkImportResult,
} from '@/lib/types';

interface LembagaImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingLembagaList: Lembaga[];
  currentUser: UserProfile;
  onImported: (result: BulkImportResult) => Promise<void> | void;
}

export const LembagaImportModal: React.FC<LembagaImportModalProps> = ({
  isOpen,
  onClose,
  existingLembagaList,
  currentUser,
  onImported,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadMode, setUploadMode] = useState<'lewati' | 'perbarui'>('lewati');
  const [parsedRows, setParsedRows] = useState<ParsedLembagaExcelRow[]>([]);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isSavingUpload, setIsSavingUpload] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState('');

  const handleClose = () => {
    if (isSavingUpload) return;
    setParsedRows([]);
    setUploadFileName('');
    setUploadFeedback('');
    onClose();
  };

  const handleDownloadTemplate = () => {
    const bytes = generateLembagaTemplate();
    const blob = new Blob([bytes as unknown as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Template_Data_Lembaga_PAUDNI_Boyolali.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFileName(file.name);
    setUploadFeedback('');
    setIsParsingFile(true);
    try {
      const buffer = await file.arrayBuffer();
      const { rows } = parseAndValidateLembagaExcel(buffer);
      setParsedRows(rows);
    } catch (err: any) {
      setUploadFeedback(err?.message || 'Gagal membaca file Excel lembaga.');
    } finally {
      setIsParsingFile(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleDownloadErrors = () => {
    const bytes = generateLembagaErrorReport(parsedRows);
    const blob = new Blob([bytes as unknown as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Laporan_Error_Lembaga_${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isRowExisting = (row: ParsedLembagaExcelRow) => {
    if (!row.isValid) return false;
    const cleanNpsn = String(row.npsn || '').trim().toLowerCase();
    const cleanNama = String(row.nama || '').trim().toLowerCase();
    const cleanKec = String(row.kecamatan_nama || '')
      .replace(/^kec\.?\s+/i, '')
      .replace(/^kecamatan\s+/i, '')
      .trim()
      .toLowerCase();

    return existingLembagaList.some((l) => {
      if (cleanNpsn && String(l.npsn || '').trim().toLowerCase() === cleanNpsn) {
        return true;
      }
      const lemNama = String(l.nama || '').trim().toLowerCase();
      const lemKec = String(l.kecamatan_nama || '').trim().toLowerCase();
      return lemNama === cleanNama && (!cleanKec || lemKec === cleanKec);
    });
  };

  const validCount = parsedRows.filter((r) => r.isValid).length;
  const invalidCount = parsedRows.filter((r) => !r.isValid).length;
  const existingMatchCount = parsedRows.filter((r) => isRowExisting(r)).length;
  const newEstimatedCount = Math.max(0, validCount - existingMatchCount);

  const handleSave = async () => {
    setUploadFeedback('');
    const validRows = parsedRows.filter((r) => r.isValid);
    if (validRows.length === 0) {
      setUploadFeedback('Tidak ada baris lembaga valid untuk disimpan.');
      return;
    }

    setIsSavingUpload(true);
    try {
      const res = await AppDataStore.bulkUpsertLembaga(
        validRows,
        invalidCount,
        uploadFileName || 'Data_Lembaga_PAUDNI_Boyolali.xlsx',
        currentUser,
        uploadMode
      );
      setParsedRows([]);
      setUploadFileName('');
      setUploadFeedback('');
      onClose();
      await onImported(res);
    } catch (err: any) {
      setUploadFeedback(err?.message || 'Gagal mengimpor data lembaga ke Supabase.');
    } finally {
      setIsSavingUpload(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Unggah Data Lembaga via Excel"
      description="Lembaga yang sudah terdaftar di web/Supabase akan otomatis dilewati atau disesuaikan tanpa memblokir unggahan."
      maxWidth="2xl"
    >
      <div className="space-y-4 text-xs">
        {uploadFeedback && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{uploadFeedback}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-slate-600">
            Gunakan kolom: <strong>Nama Lembaga, NPSN, Jenjang, Kecamatan, Desa, Alamat, Status, Kontak</strong>.
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadTemplate}
            leftIcon={<Download className="w-3.5 h-3.5" />}
          >
            Unduh Template Lembaga
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label
            className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition ${
              uploadMode === 'lewati'
                ? 'border-blue-600 bg-blue-50/50 text-blue-900 font-semibold'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <input
              type="radio"
              name="lembagaUploadMode"
              value="lewati"
              checked={uploadMode === 'lewati'}
              onChange={() => setUploadMode('lewati')}
              className="text-blue-600"
            />
            <span>Simpan Lembaga Baru &amp; Lewati yang Sudah Ada</span>
          </label>
          <label
            className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition ${
              uploadMode === 'perbarui'
                ? 'border-blue-600 bg-blue-50/50 text-blue-900 font-semibold'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <input
              type="radio"
              name="lembagaUploadMode"
              value="perbarui"
              checked={uploadMode === 'perbarui'}
              onChange={() => setUploadMode('perbarui')}
              className="text-blue-600"
            />
            <span>Simpan Baru &amp; Sesuaikan Profil yang Sudah Ada</span>
          </label>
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
              ? 'Memvalidasi file Excel lembaga...'
              : uploadFileName || 'Klik untuk memilih file Excel / CSV lembaga'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Baris lembaga yang sudah terdaftar tidak akan menggagalkan proses unggah.
          </p>
        </div>

        {parsedRows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">{newEstimatedCount} Baru</Badge>
                {existingMatchCount > 0 && (
                  <Badge variant="info">
                    {existingMatchCount} Sudah Ada (
                    {uploadMode === 'lewati' ? 'Otomatis Dilewati' : 'Otomatis Disesuaikan'})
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
                  Unduh Error
                </Button>
              )}
            </div>

            <div className="max-h-52 overflow-y-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-slate-100 sticky top-0">
                  <tr>
                    <th className="py-2 px-2">Baris</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 px-2">Nama Lembaga</th>
                    <th className="py-2 px-2">Jenjang / Kec.</th>
                    <th className="py-2 px-2">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsedRows.map((r) => {
                    const alreadyExists = isRowExisting(r);
                    const note =
                      r.errors.length > 0
                        ? r.errors.join('; ')
                        : r.warnings.length > 0
                        ? r.warnings.join('; ')
                        : alreadyExists
                        ? uploadMode === 'lewati'
                          ? 'Sudah terdaftar — otomatis dilewati'
                          : 'Sudah terdaftar — profil otomatis disesuaikan'
                        : 'Lembaga baru';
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
                          {r.jenjang} • {r.kecamatan_nama || '-'}
                        </td>
                        <td
                          className={`py-1.5 px-2 ${
                            r.errors.length > 0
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
          <Button type="button" variant="outline" size="sm" onClick={handleClose}>
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={validCount === 0 || isParsingFile || isSavingUpload}
            onClick={handleSave}
          >
            {isSavingUpload ? 'Memproses...' : `Proses ${validCount} Baris Valid`}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
