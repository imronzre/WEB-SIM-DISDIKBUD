'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  MapPin,
  School,
  Users,
  Search,
  ArrowRight,
  ShieldAlert,
  Download,
  Printer,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ImportResultModal } from '@/components/ui/ImportResultModal';
import {
  TablePaginationControls,
  TableRowLimitBar,
} from '@/components/ui/TablePaginationControls';
import { AppDataStore } from '@/lib/store';
import {
  Kecamatan,
  UserProfile,
  ParsedKecamatanExcelRow,
  BulkImportResult,
  normalizeRole,
} from '@/lib/types';
import {
  generateKecamatanTemplate,
  parseAndValidateKecamatanExcel,
  generateKecamatanErrorReport,
  exportTableToExcel,
} from '@/lib/excel';

function normalizeKecamatanNameKey(raw?: string | null): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/^kec\.?\s+/i, '')
    .replace(/^kecamatan\s+/i, '')
    .replace(/[^a-z0-9]/g, '');
}

export default function KecamatanPage() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [kecamatanList, setKecamatanList] = useState<
    (Kecamatan & { total_lembaga: number; total_siswa: number })[]
  >([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(22);

  // Modal Unggah Excel Kecamatan
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadFileName, setUploadFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedKecamatanExcelRow[]>([]);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isSavingUpload, setIsSavingUpload] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState('');
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);
  const [isImportResultOpen, setIsImportResultOpen] = useState(false);

  const buildKecamatanStats = () => {
    const user = AppDataStore.getCurrentUser();
    setCurrentUser(user);

    const kList = AppDataStore.getKecamatan();
    const lList = AppDataStore.getLembagaList();
    const sList = AppDataStore.getSiswaList();

    const enriched = kList.map((k) => {
      const lemCount = lList.filter(
        (l) => String(l.kecamatan_id) === String(k.id)
      ).length;
      const sisCount = sList.filter(
        (s) => String(s.kecamatan_id) === String(k.id)
      ).length;
      return {
        ...k,
        total_lembaga: lemCount,
        total_siswa: sisCount,
      };
    });

    setKecamatanList(enriched);
  };

  useEffect(() => {
    const init = async () => {
      buildKecamatanStats();
      await AppDataStore.syncFromSupabase();
      buildKecamatanStats();
    };
    void init();
  }, []);

  if (!currentUser) return null;

  if (normalizeRole(currentUser.role) !== 'admin_dinas') {
    return (
      <AppLayout title="Akses Dibatasi">
        <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
          <ShieldAlert className="w-12 h-12 mx-auto text-amber-500 mb-3" />
          <h3 className="text-base font-bold text-slate-800">
            Halaman Khusus Administrator Dinas
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Halaman master data kecamatan hanya dapat diakses oleh Administrator Dinas Pendidikan dan Kebudayaan.
          </p>
        </div>
      </AppLayout>
    );
  }

  const filtered = kecamatanList.filter((k) =>
    k.nama.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const paginatedKecamatan = filtered.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  const existingSlugs = new Set(
    kecamatanList.map((k) => normalizeKecamatanNameKey(k.nama))
  );

  const isRowExisting = (row: ParsedKecamatanExcelRow) =>
    row.isValid && existingSlugs.has(normalizeKecamatanNameKey(row.nama));

  const validUploadCount = parsedRows.filter((r) => r.isValid).length;
  const invalidUploadCount = parsedRows.filter((r) => !r.isValid).length;
  const existingMatchCount = parsedRows.filter((r) => isRowExisting(r)).length;
  const newEstimatedCount = Math.max(0, validUploadCount - existingMatchCount);

  const kecamatanExportTitle =
    'REKAPITULASI DATA KECAMATAN PAUDNI — KABUPATEN BOYOLALI';

  const handleExportExcel = () => {
    const rows: (string | number)[][] = filtered.map((k, idx) => [
      idx + 1,
      `Kec. ${k.nama}`,
      k.total_lembaga,
      k.total_siswa,
    ]);

    exportTableToExcel({
      title: kecamatanExportTitle,
      sheetName: 'Rekap Kecamatan',
      fileName: `Data_Kecamatan_PAUDNI_Boyolali_${new Date().toISOString().slice(0, 10)}.xlsx`,
      headers: ['No', 'Kecamatan', 'Jumlah Lembaga', 'Jumlah Siswa'],
      rows,
      colWidths: [6, 24, 18, 16],
    });
  };

  const handleDownloadTemplate = () => {
    const bytes = generateKecamatanTemplate();
    const blob = new Blob([bytes as unknown as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Template_Data_Kecamatan_Boyolali.xlsx';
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
      const { rows } = parseAndValidateKecamatanExcel(buffer);
      setParsedRows(rows);
    } catch (err: any) {
      setUploadFeedback(err?.message || 'Gagal membaca file Excel kecamatan.');
    } finally {
      setIsParsingFile(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleDownloadErrors = () => {
    const bytes = generateKecamatanErrorReport(parsedRows);
    const blob = new Blob([bytes as unknown as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Laporan_Error_Kecamatan_${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveUpload = async () => {
    setUploadFeedback('');
    const validRows = parsedRows.filter((r) => r.isValid);
    if (validRows.length === 0) {
      setUploadFeedback('Tidak ada baris kecamatan valid untuk disimpan.');
      return;
    }

    setIsSavingUpload(true);
    try {
      const res = await AppDataStore.bulkUpsertKecamatan(
        validRows,
        invalidUploadCount,
        uploadFileName || 'Data_Kecamatan_Boyolali.xlsx',
        currentUser
      );
      setIsUploadModalOpen(false);
      setParsedRows([]);
      setUploadFileName('');
      setUploadFeedback('');
      buildKecamatanStats();
      setImportResult(res);
      setIsImportResultOpen(true);
    } catch (err: any) {
      setUploadFeedback(err?.message || 'Gagal mengimpor data kecamatan ke Supabase.');
    } finally {
      setIsSavingUpload(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <AppLayout
      title="Master Data Kecamatan Boyolali"
      subtitle="Daftar wilayah administrasi kecamatan di Kabupaten Boyolali"
      breadcrumbs={[{ label: 'Kecamatan' }]}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 no-print">
        <div>
          <span className="text-xs font-semibold text-slate-500">
            Total <strong className="text-blue-700">{filtered.length}</strong> Kecamatan
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Cari kecamatan..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 outline-none"
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadTemplate}
            leftIcon={<Download className="w-4 h-4" />}
          >
            Template Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setParsedRows([]);
              setUploadFileName('');
              setUploadFeedback('');
              setIsUploadModalOpen(true);
            }}
            leftIcon={<UploadCloud className="w-4 h-4" />}
          >
            Unggah Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportExcel}
            disabled={filtered.length === 0}
            leftIcon={<Download className="w-4 h-4" />}
          >
            Ekspor Excel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handlePrint}
            disabled={filtered.length === 0}
            leftIcon={<Printer className="w-4 h-4" />}
          >
            Cetak / PDF
          </Button>
        </div>
      </div>

      <Card className="mb-4 overflow-hidden no-print">
        <TableRowLimitBar
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filtered.length}
          itemsPerPage={itemsPerPage}
          onItemsPerPageChange={(next) => {
            setItemsPerPage(next);
            setCurrentPage(1);
          }}
          itemLabel="kecamatan"
          className="border-b-0"
        />
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 print:hidden">
        {paginatedKecamatan.map((kec, idx) => (
          <Card key={kec.id} className="hover:border-blue-300 transition-colors">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-bold text-slate-400">
                  #{String((safePage - 1) * itemsPerPage + idx + 1).padStart(2, '0')}
                </span>
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                  <MapPin className="w-4 h-4" />
                </div>
              </div>

              <h3 className="font-bold text-slate-900 text-base">
                Kec. {kec.nama}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Kabupaten Boyolali</p>

              <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px]">Lembaga</span>
                  <span className="font-bold text-slate-800 flex items-center gap-1 mt-0.5">
                    <School className="w-3 h-3 text-slate-400" />
                    {kec.total_lembaga}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Siswa</span>
                  <span className="font-bold text-blue-700 flex items-center gap-1 mt-0.5">
                    <Users className="w-3 h-3 text-blue-400" />
                    {kec.total_siswa}
                  </span>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100">
                <Link href={`/lembaga?kecamatan_id=${kec.id}`}>
                  <button className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-50 transition">
                    <span>Lihat Lembaga</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </Link>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mt-6 overflow-hidden no-print">
        <TablePaginationControls
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filtered.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(next) => {
            setItemsPerPage(next);
            setCurrentPage(1);
          }}
          itemLabel="kecamatan"
        />
      </Card>

      {/* Tabel Khusus Cetak PDF (Menampilkan seluruh data terfilter tanpa kartu/tombol) */}
      <div className="hidden print:block">
        <h2 className="text-xs font-bold uppercase tracking-tight text-slate-900 mb-2">
          {kecamatanExportTitle}
        </h2>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 font-bold">
              <th className="py-2 px-2 text-center w-10">No</th>
              <th className="py-2 px-3">Kecamatan</th>
              <th className="py-2 px-3 text-center">Jumlah Lembaga</th>
              <th className="py-2 px-3 text-center">Jumlah Siswa</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((kec, idx) => (
              <tr key={`print-kec-${kec.id}`}>
                <td className="py-1.5 px-2 text-center">{idx + 1}</td>
                <td className="py-1.5 px-3 font-semibold">Kec. {kec.nama || '-'}</td>
                <td className="py-1.5 px-3 text-center">{Number(kec.total_lembaga ?? 0)}</td>
                <td className="py-1.5 px-3 text-center">{Number(kec.total_siswa ?? 0)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-200 font-bold">
              <td colSpan={2} className="py-2 px-3">
                Total Keseluruhan ({filtered.length} Kecamatan)
              </td>
              <td className="py-2 px-3 text-center">
                {filtered.reduce((sum, k) => sum + Number(k.total_lembaga ?? 0), 0)}
              </td>
              <td className="py-2 px-3 text-center">
                {filtered.reduce((sum, k) => sum + Number(k.total_siswa ?? 0), 0)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Modal Unggah Excel Kecamatan */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => !isSavingUpload && setIsUploadModalOpen(false)}
        title="Unggah Master Data Kecamatan"
        description="Kecamatan yang sudah ada di sistem otomatis dilewati tanpa memblokir proses impor."
        maxWidth="lg"
      >
        <div className="space-y-4 text-xs">
          {uploadFeedback && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadFeedback}</span>
            </div>
          )}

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
                ? 'Memvalidasi file kecamatan...'
                : uploadFileName || 'Klik untuk memilih file Excel Kecamatan (.xlsx / .csv)'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Kolom wajib: <strong>Nama Kecamatan</strong>. Kecamatan eksisting otomatis dilewati.
            </p>
          </div>

          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="success">{newEstimatedCount} Baru</Badge>
                  {existingMatchCount > 0 && (
                    <Badge variant="info">
                      {existingMatchCount} Sudah Ada (Otomatis Dilewati)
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
                    onClick={handleDownloadErrors}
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
                      <th className="py-2 px-2">Nama Kecamatan</th>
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
                          ? 'Sudah terdaftar di sistem — otomatis dilewati'
                          : 'Kecamatan baru';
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
              onClick={handleSaveUpload}
            >
              {isSavingUpload ? 'Memproses...' : `Proses ${validUploadCount} Baris Valid`}
            </Button>
          </div>
        </div>
      </Modal>

      <ImportResultModal
        isOpen={isImportResultOpen}
        onClose={() => setIsImportResultOpen(false)}
        title="Hasil Impor Data Kecamatan"
        entityLabel="kecamatan"
        result={importResult}
      />
    </AppLayout>
  );
}
