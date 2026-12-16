'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  School,
  Search,
  Plus,
  Pencil,
  MapPin,
  Phone,
  Eye,
  Download,
  Printer,
  UploadCloud,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { JenjangBadge } from '@/components/ui/Badge';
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
  Kecamatan,
  UserProfile,
  Jenjang,
  StatusLembaga,
  BulkImportResult,
  normalizeRole,
  normalizeAdminKecamatanScope,
  getAdminKecamatanScopeLabel,
  isJenjangAllowedForScope,
} from '@/lib/types';
import { formatDateIndo } from '@/lib/utils';

export default function LembagaPage() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [lembagaList, setLembagaList] = useState<Lembaga[]>([]);
  const [kecamatanList, setKecamatanList] = useState<Kecamatan[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKec, setSelectedKec] = useState('all');
  const [selectedJenjang, setSelectedJenjang] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(12);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLembaga, setEditingLembaga] = useState<Lembaga | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);
  const [isImportResultOpen, setIsImportResultOpen] = useState(false);

  // Form Fields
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

  const loadData = async () => {
    let user = AppDataStore.getCurrentUser();
    const role = normalizeRole(user.role);

    if (role === 'operator_sekolah' || role === 'admin_kecamatan') {
      user = await AppDataStore.ensureOperatorLembaga(user);
    }
    setCurrentUser(user);

    const k = AppDataStore.getKecamatan();
    let l = AppDataStore.getLembagaList();

    if (role === 'admin_kecamatan') {
      const kecId = user.kecamatan_id ? String(user.kecamatan_id) : '';
      const kecNama = (user.kecamatan_nama ?? '').trim().toLowerCase();
      const adminScope = normalizeAdminKecamatanScope(user.jenjang_scope);
      l = l.filter(
        (item) =>
          ((kecId && String(item.kecamatan_id ?? '') === kecId) ||
            (kecNama &&
              (item.kecamatan_nama ?? '').trim().toLowerCase() === kecNama)) &&
          isJenjangAllowedForScope(item.jenjang, adminScope)
      );
      setSelectedKec(kecId || 'none');
      setKecamatanList(
        k.filter(
          (item) =>
            (kecId && String(item.id) === kecId) ||
            (kecNama && item.nama.trim().toLowerCase() === kecNama)
        )
      );
      setFormKecamatanId(kecId || '');
    } else if (role === 'operator_sekolah') {
      const lemId = user.lembaga_id ? String(user.lembaga_id) : '';
      l = lemId ? l.filter((item) => String(item.id) === lemId) : [];
      setKecamatanList(k);
      setFormKecamatanId((prev) => prev || (k[0]?.id ? String(k[0].id) : ''));
    } else {
      setKecamatanList(k);
      setFormKecamatanId((prev) => prev || (k[0]?.id ? String(k[0].id) : ''));
    }
    setLembagaList(l);
  };

  useEffect(() => {
    const init = async () => {
      await loadData();
      await AppDataStore.syncFromSupabase();
      await loadData();
    };
    void init();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedKec, selectedJenjang]);

  if (!currentUser) return null;

  const role = normalizeRole(currentUser.role);
  const adminKecScope =
    role === 'admin_kecamatan'
      ? normalizeAdminKecamatanScope(currentUser.jenjang_scope)
      : null;
  const adminKecScopeLabel = getAdminKecamatanScopeLabel(adminKecScope);

  // Filtered List
  const filteredList = lembagaList.filter((l) => {
    if (selectedKec !== 'all' && String(l.kecamatan_id ?? '') !== String(selectedKec)) {
      return false;
    }
    if (selectedJenjang !== 'all' && l.jenjang !== selectedJenjang) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      return (
        l.nama.toLowerCase().includes(q) ||
        (l.npsn && l.npsn.includes(q)) ||
        l.desa.toLowerCase().includes(q) ||
        l.alamat.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalPages = Math.max(
    1,
    Math.ceil(filteredList.length / Math.max(1, itemsPerPage))
  );
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedList = filteredList.slice(
    (safeCurrentPage - 1) * itemsPerPage,
    safeCurrentPage * itemsPerPage
  );

  const handleOpenAdd = () => {
    setEditingLembaga(null);
    setFormNama('');
    setFormNpsn('');
    setFormJenjang('TK');
    setFormKecamatanId(kecamatanList[0]?.id ? String(kecamatanList[0].id) : '');
    setFormDesa('');
    setFormAlamat('');
    setFormStatus('Swasta');
    setFormKontak('');
    setFormAktif(true);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (lem: Lembaga) => {
    setEditingLembaga(lem);
    setFormNama(lem.nama);
    setFormNpsn(lem.npsn || '');
    setFormJenjang(lem.jenjang);
    setFormKecamatanId(lem.kecamatan_id ? String(lem.kecamatan_id) : '');
    setFormDesa(lem.desa);
    setFormAlamat(lem.alamat);
    setFormStatus(lem.status);
    setFormKontak(lem.kontak || '');
    setFormAktif(lem.aktif);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSaveLembaga = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setFormError('');

    if (!formNama.trim()) {
      setFormError('Nama lembaga wajib diisi.');
      return;
    }
    if (!formDesa.trim() || !formAlamat.trim()) {
      setFormError('Desa dan alamat lengkap wajib diisi.');
      return;
    }

    const payload = {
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
    };

    setIsSaving(true);
    try {
      await AppDataStore.saveLembaga(payload, currentUser);
      await AppDataStore.syncFromSupabase(true);

      setIsModalOpen(false);
      await loadData();
    } catch (err: any) {
      setFormError(err.message || 'Gagal menyimpan profil lembaga.');
    } finally {
      setIsSaving(false);
    }
  };

  const canAdd = role === 'admin_dinas';
  const canEdit =
    role === 'admin_dinas' ||
    (role === 'operator_sekolah' && Boolean(currentUser.lembaga_id));

  const lembagaScopeLabel = (() => {
    const baseScope =
      role === 'operator_sekolah'
        ? lembagaList[0]?.nama || currentUser.lembaga_nama || 'Lembaga'
        : role === 'admin_kecamatan'
          ? `Kecamatan ${currentUser.kecamatan_nama || kecamatanList[0]?.nama || '-'}${
              adminKecScopeLabel ? ` (${adminKecScopeLabel})` : ''
            }`
          : selectedKec !== 'all'
            ? `Kecamatan ${
                kecamatanList.find((k) => String(k.id) === String(selectedKec))
                  ?.nama || '-'
              }`
            : 'Kabupaten Boyolali';
    return `${baseScope}${selectedJenjang !== 'all' ? ` (JENJANG ${selectedJenjang})` : ''}`;
  })();
  const lembagaExportTitle = `DATA LEMBAGA PENDIDIKAN PAUDNI — ${lembagaScopeLabel}`;

  const handleExportExcel = () => {
    const rows: (string | number)[][] = filteredList.map((lem, idx) => [
      idx + 1,
      lem.nama,
      lem.npsn || '-',
      lem.jenjang,
      lem.status,
      lem.kecamatan_nama || '-',
      lem.desa || '-',
      lem.alamat || '-',
      lem.kontak || '-',
      Number(lem.total_siswa ?? 0),
    ]);

    exportTableToExcel({
      title: lembagaExportTitle,
      sheetName: 'Data Lembaga',
      fileName: `Data_Lembaga_PAUDNI_Boyolali_${new Date().toISOString().slice(0, 10)}.xlsx`,
      headers: [
        'No',
        'Nama Lembaga',
        'NPSN',
        'Jenjang',
        'Status',
        'Kecamatan',
        'Desa / Kelurahan',
        'Alamat',
        'Kontak',
        'Total Siswa',
      ],
      rows,
      colWidths: [6, 30, 14, 12, 10, 18, 18, 30, 16, 12],
    });
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <AppLayout
      title="Daftar Lembaga Pendidikan"
      subtitle={
        role === 'admin_kecamatan'
          ? `Data lembaga${adminKecScopeLabel ? ` naungan ${adminKecScopeLabel}` : ''} di Kecamatan ${currentUser.kecamatan_nama || kecamatanList[0]?.nama || ''}`
          : 'Data lembaga TK, KB, SPS, dan TPA se-Kabupaten Boyolali'
      }
      breadcrumbs={[{ label: 'Lembaga' }]}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 no-print">
        <div>
          <span className="text-xs font-semibold text-slate-500">
            Total <strong className="text-blue-700">{filteredList.length}</strong> lembaga terdaftar
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportExcel}
            disabled={filteredList.length === 0}
            leftIcon={<Download className="w-4 h-4" />}
          >
            Ekspor Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            disabled={filteredList.length === 0}
            leftIcon={<Printer className="w-4 h-4" />}
          >
            Cetak / PDF
          </Button>
          {canAdd && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsImportModalOpen(true)}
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
                Tambah Lembaga Baru
              </Button>
            </>
          )}
        </div>
      </div>

      <Card className="mb-6 no-print">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Pencarian Lembaga / NPSN / Desa
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Ketik nama atau desa..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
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
                  value={selectedKec}
                  onChange={(e) => setSelectedKec(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 focus:ring-1 focus:ring-blue-600 outline-none"
                >
                  <option value="all">Semua Kecamatan ({kecamatanList.length})</option>
                  {kecamatanList.map((k) => (
                    <option key={k.id} value={k.id}>
                      Kec. {k.nama}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Jenjang Pendidikan
              </label>
              <select
                value={selectedJenjang}
                onChange={(e) => setSelectedJenjang(e.target.value)}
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

      <Card className="mb-4 overflow-hidden no-print">
        <TableRowLimitBar
          currentPage={safeCurrentPage}
          totalPages={totalPages}
          totalItems={filteredList.length}
          itemsPerPage={itemsPerPage}
          onItemsPerPageChange={(next) => {
            setItemsPerPage(next);
            setCurrentPage(1);
          }}
          itemLabel="lembaga"
          className="border-b-0"
        />
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 print:hidden">
        {filteredList.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-400 bg-white rounded-xl border border-slate-200">
            <School className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            <p className="font-semibold text-slate-600">Tidak ada data lembaga yang cocok</p>
          </div>
        ) : (
          paginatedList.map((lem) => (
            <Card
              key={lem.id}
              className="hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <JenjangBadge jenjang={lem.jenjang} />
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${lem.status === 'Negeri'
                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                  >
                    {lem.status}
                  </span>
                </div>

                <h3 className="font-bold text-slate-900 text-sm leading-snug line-clamp-2">
                  {lem.nama}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  NPSN: <span className="font-mono text-slate-700">{lem.npsn || 'Belum ada'}</span>
                </p>

                <div className="mt-3 pt-3 border-t border-slate-100 space-y-1 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">
                      Desa {lem.desa}, Kec. {lem.kecamatan_nama}
                    </span>
                  </div>
                  {lem.kontak && (
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{lem.kontak}</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-400">Total Siswa:</span>
                    <strong className="ml-1.5 text-blue-700 font-bold">
                      {lem.total_siswa ?? 0}
                    </strong>
                  </div>
                  <div>
                    {lem.last_upload ? (
                      <span className="text-[10px] text-emerald-600 font-medium">
                        ✓ Terupdate {formatDateIndo(lem.last_upload)}
                      </span>
                    ) : (
                      <span className="text-[10px] text-amber-600 font-medium">
                        Belum ada file
                      </span>
                    )}
                  </div>
                </div>
              </CardContent>

              <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <Link href={`/siswa?lembaga_id=${lem.id}`}>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs py-1"
                    leftIcon={<Eye className="w-3.5 h-3.5" />}
                  >
                    Daftar Siswa
                  </Button>
                </Link>

                {canEdit && (role === 'admin_dinas' || String(currentUser.lembaga_id) === String(lem.id)) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs py-1 text-slate-600 hover:text-blue-700"
                    onClick={() => handleOpenEdit(lem)}
                    leftIcon={<Pencil className="w-3.5 h-3.5" />}
                  >
                    Ubah Profil
                  </Button>
                )}
              </div>
            </Card>
          ))
        )}
      </div>

      {filteredList.length > 0 && (
        <Card className="mt-6 overflow-hidden no-print">
          <TablePaginationControls
            currentPage={safeCurrentPage}
            totalPages={totalPages}
            totalItems={filteredList.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={(next) => {
              setItemsPerPage(next);
              setCurrentPage(1);
            }}
            itemLabel="lembaga"
          />
        </Card>
      )}

      {/* Tabel Khusus Cetak PDF untuk Data Lembaga */}
      <div className="hidden print:block">
        <h2 className="text-xs font-bold uppercase tracking-tight text-slate-900 mb-2">
          {lembagaExportTitle}
        </h2>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 font-bold">
              <th className="py-2 px-2 text-center w-10">No</th>
              <th className="py-2 px-3">Nama Lembaga</th>
              <th className="py-2 px-3">NPSN</th>
              <th className="py-2 px-3">Jenjang</th>
              <th className="py-2 px-3">Status</th>
              <th className="py-2 px-3">Desa / Alamat</th>
              <th className="py-2 px-3">Kecamatan</th>
              <th className="py-2 px-3 text-center">Jml Siswa</th>
            </tr>
          </thead>
          <tbody>
            {filteredList.map((lem, idx) => (
              <tr key={`print-lem-${lem.id}`}>
                <td className="py-1.5 px-2 text-center">{idx + 1}</td>
                <td className="py-1.5 px-3 font-semibold">{lem.nama || '-'}</td>
                <td className="py-1.5 px-3 font-mono">{lem.npsn || '-'}</td>
                <td className="py-1.5 px-3">{lem.jenjang || '-'}</td>
                <td className="py-1.5 px-3">{lem.status || '-'}</td>
                <td className="py-1.5 px-3">
                  {lem.desa || '-'}
                  {lem.alamat && lem.alamat !== '-' ? ` — ${lem.alamat}` : ''}
                </td>
                <td className="py-1.5 px-3">{lem.kecamatan_nama || '-'}</td>
                <td className="py-1.5 px-3 text-center font-bold">
                  {Number(lem.total_siswa ?? 0)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-200 font-bold">
              <td colSpan={7} className="py-2 px-3">
                Total Lembaga: {filteredList.length} Lembaga
              </td>
              <td className="py-2 px-3 text-center">
                {filteredList.reduce((sum, l) => sum + Number(l.total_siswa ?? 0), 0)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingLembaga ? 'Ubah Profil Lembaga' : 'Tambah Lembaga Pendidikan Baru'}
        description="Lembaga terdaftar di bawah naungan Bidang PAUDNI Disdikbud Boyolali."
      >
        <form onSubmit={handleSaveLembaga} className="space-y-4 text-xs">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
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
                NPSN (Jika Ada)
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
                disabled={role === 'operator_sekolah'}
                value={formJenjang}
                onChange={(e) => setFormJenjang(e.target.value as Jenjang)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
              >
                <option value="TK">Taman Kanak-Kanak (TK)</option>
                <option value="PAUD">PAUD</option>
                <option value="Posyandu">Posyandu</option>
                <option value="KB">KB (Kelompok Bermain)</option>
                <option value="SPS">SPS (Satuan PAUD Sejenis)</option>
                <option value="TPA">TPA (Taman Penitipan Anak)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Status Lembaga *
              </label>
              <select
                disabled={role === 'operator_sekolah'}
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as StatusLembaga)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-blue-600"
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
                disabled={role === 'operator_sekolah'}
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
                Desa / Kelurahan *
              </label>
              <input
                type="text"
                required
                value={formDesa}
                onChange={(e) => setFormDesa(e.target.value)}
                placeholder="Contoh: Siswodipuran"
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
              placeholder="Jalan, RT/RW, Dusun"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Kontak / Nomor Telepon
            </label>
            <input
              type="text"
              value={formKontak}
              onChange={(e) => setFormKontak(e.target.value)}
              placeholder="Contoh: 081234567890 / 0276-321456"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
            />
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
            <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
              {isSaving ? 'Menyimpan...' : 'Simpan Profil Lembaga'}
            </Button>
          </div>
        </form>
      </Modal>

      <LembagaImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        existingLembagaList={lembagaList}
        currentUser={currentUser}
        onImported={async (res) => {
          await loadData();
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
    </AppLayout>
  );
}