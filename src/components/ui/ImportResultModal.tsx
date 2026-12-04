import React from 'react';
import { Modal } from './Modal';
import { BulkImportResult } from '@/lib/types';
import { CheckCircle2, Info, AlertTriangle } from 'lucide-react';

interface ImportResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  entityLabel: string;
  result: BulkImportResult | null;
  subtitle?: string;
}

export const ImportResultModal: React.FC<ImportResultModalProps> = ({
  isOpen,
  onClose,
  title = 'Hasil Impor Data ke Supabase',
  entityLabel,
  result,
  subtitle,
}) => {
  if (!result) return null;

  const existingHandledCount = result.updatedCount + result.skippedExistingCount;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={subtitle || `Ringkasan otomatis proses impor ${entityLabel}`}
      maxWidth="lg"
    >
      <div className="space-y-4">
        {/* Ringkasan Angka */}
        <div
          className={`grid gap-3 ${
            result.invalidCount > 0 ? 'grid-cols-3' : 'grid-cols-2'
          }`}
        >
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-center">
            <div className="flex items-center justify-center gap-1.5 text-emerald-700 mb-1">
              <CheckCircle2 className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-wider">
                Baru Disimpan
              </span>
            </div>
            <p className="text-2xl font-bold text-emerald-800">
              {result.insertedCount}
            </p>
            <p className="text-[11px] text-emerald-700 mt-0.5">
              {entityLabel} baru ditambahkan
            </p>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-center">
            <div className="flex items-center justify-center gap-1.5 text-blue-700 mb-1">
              <Info className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-wider">
                Sudah Ada
              </span>
            </div>
            <p className="text-2xl font-bold text-blue-800">
              {existingHandledCount}
            </p>
            <p className="text-[11px] text-blue-700 mt-0.5">
              {result.updatedCount > 0 && result.skippedExistingCount > 0
                ? `${result.updatedCount} disesuaikan, ${result.skippedExistingCount} dilewati`
                : result.updatedCount > 0
                ? 'Otomatis disesuaikan / diperbarui'
                : 'Otomatis dilewati tanpa duplikasi'}
            </p>
          </div>

          {result.invalidCount > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-amber-700 mb-1">
                <AlertTriangle className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Format Salah
                </span>
              </div>
              <p className="text-2xl font-bold text-amber-800">
                {result.invalidCount}
              </p>
              <p className="text-[11px] text-amber-700 mt-0.5">
                Baris dilewati karena error format
              </p>
            </div>
          )}
        </div>

        {/* Pesan Penjelasan Ramah */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 leading-relaxed">
          {result.insertedCount > 0 && existingHandledCount > 0 ? (
            <p>
              <strong>{result.insertedCount}</strong> data {entityLabel} baru berhasil
              disimpan ke Supabase, sedangkan <strong>{existingHandledCount}</strong>{' '}
              baris lainnya terdeteksi sudah ada di web/sistem sehingga otomatis{' '}
              {result.updatedCount > 0 ? 'disesuaikan / dilewati' : 'dilewati'} agar tidak
              terjadi data ganda.
            </p>
          ) : result.insertedCount > 0 ? (
            <p>
              Seluruh <strong>{result.insertedCount}</strong> data {entityLabel} baru
              berhasil disimpan ke Supabase dan langsung tersinkron ke seluruh role terkait.
            </p>
          ) : existingHandledCount > 0 ? (
            <p>
              Proses upload selesai tanpa error: seluruh{' '}
              <strong>{existingHandledCount}</strong> baris yang diunggah sudah ada di
              web/sistem sehingga otomatis{' '}
              {result.updatedCount > 0 ? 'disesuaikan / dilewati' : 'dilewati'} tanpa
              memblokir unggahan.
            </p>
          ) : (
            <p>
              Proses pemeriksaan selesai. Tidak ada data {entityLabel} baru yang perlu
              disimpan.
            </p>
          )}
        </div>

        {/* Rincian Data yang Sudah Ada / Duplikat dalam File */}
        {result.existingDetails.length > 0 && (
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="bg-slate-100/80 px-4 py-2 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Rincian Data yang Terdeteksi Sudah Ada ({result.existingDetails.length})
              </span>
              <span className="text-[11px] text-slate-500">
                Otomatis ditangani sistem
              </span>
            </div>
            <ul className="max-h-52 overflow-y-auto divide-y divide-slate-100 bg-white px-4 py-1">
              {result.existingDetails.map((detail, idx) => (
                <li
                  key={idx}
                  className="py-2 text-xs text-slate-600 flex items-start gap-2"
                >
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-50 text-blue-600 text-[10px] font-bold shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            Tutup &amp; Muat Ulang Data
          </button>
        </div>
      </div>
    </Modal>
  );
};
