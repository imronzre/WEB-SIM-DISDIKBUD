'use client';

import React, { useState, useEffect } from 'react';
import {
  Printer,
  Download,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { AppDataStore } from '@/lib/store';
import {
  Siswa,
  Lembaga,
  Kecamatan,
  UserProfile,
  normalizeRole,
  normalizeAdminKecamatanScope,
  getAdminKecamatanScopeLabel,
  isJenjangAllowedForScope,
} from '@/lib/types';
import { formatDateIndo, calculateAge } from '@/lib/utils';
import { exportSiswaToExcel } from '@/lib/excel';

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

export default function LaporanPage() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [siswaList, setSiswaList] = useState<Siswa[]>([]);
  const [lembagaList, setLembagaList] = useState<Lembaga[]>([]);
  const [kecamatanList, setKecamatanList] = useState<Kecamatan[]>([]);

  // Filters
  const [filterKecamatan, setFilterKecamatan] = useState('all');
  const [filterLembaga, setFilterLembaga] = useState('all');
  const [filterJenjang, setFilterJenjang] = useState('all');

  const loadLaporanData = async () => {
    let user = AppDataStore.getCurrentUser();
    const role = normalizeRole(user.role);

    let allLembaga = AppDataStore.getLembagaList();
    const allKecamatan = AppDataStore.getKecamatan();
    const allSiswa = AppDataStore.getSiswaList();

    if (role === 'operator_sekolah') {
      const { user: ensuredUser, school: resolvedSchool } = await resolveOperatorSchool(user);
      user = ensuredUser;
      allLembaga = AppDataStore.getLembagaList();

      const ownLembagaId = resolvedSchool
        ? String(resolvedSchool.id)
        : user.lembaga_id
          ? String(user.lembaga_id)
          : '';

      setCurrentUser(user);

      const ownLembaga = resolvedSchool
        ? [resolvedSchool]
        : ownLembagaId
          ? allLembaga.filter((item) => String(item.id) === ownLembagaId)
          : [];
      const ownKecId = resolvedSchool?.kecamatan_id
        ? String(resolvedSchool.kecamatan_id)
        : user.kecamatan_id
          ? String(user.kecamatan_id)
          : '';

      setLembagaList(ownLembaga);
      setKecamatanList(
        ownKecId
          ? allKecamatan.filter((k) => String(k.id) === ownKecId)
          : []
      );
      setSiswaList(
        ownLembagaId
          ? allSiswa.filter((s) => String(s.lembaga_id) === ownLembagaId)
          : []
      );
      setFilterKecamatan(ownKecId || 'none');
      setFilterLembaga(ownLembagaId || 'none');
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
      const allowedLembagaIds = new Set(kecLembaga.map((item) => String(item.id)));

      setLembagaList(kecLembaga);
      setKecamatanList(
        allKecamatan.filter(
          (k) =>
            (ownKecId && String(k.id) === ownKecId) ||
            (ownKecName && (k.nama ?? '').trim().toLowerCase() === ownKecName)
        )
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
      setFilterKecamatan(ownKecId || 'none');
      setFilterLembaga('all');
    } else {
      // Admin Dinas
      setCurrentUser(user);
      setLembagaList(allLembaga);
      setKecamatanList(allKecamatan);
      setSiswaList(allSiswa);
      setFilterKecamatan('all');
      setFilterLembaga('all');
    }
  };

  useEffect(() => {
    const init = async () => {
      await loadLaporanData();
      await AppDataStore.syncFromSupabase();
      await loadLaporanData();
    };
    void init();
  }, []);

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

  // Filtered Siswa (dengan pengaman mutlak per lembaga_id & role)
  const filteredSiswa = siswaList
    .filter((s) => {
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
        filterKecamatan !== 'all' &&
        String(s.kecamatan_id) !== String(filterKecamatan)
      ) {
        return false;
      }

      if (
        role !== 'operator_sekolah' &&
        filterLembaga !== 'all' &&
        String(s.lembaga_id) !== String(filterLembaga)
      ) {
        return false;
      }

      if (filterJenjang !== 'all') {
        const sj = String(s.jenjang || '').trim().toUpperCase();
        const targetJ = String(filterJenjang).trim().toUpperCase();
        const matchJenjang =
          sj === targetJ ||
          (targetJ === 'KB' && sj === 'PAUD') ||
          (targetJ === 'SPS' && sj === 'POSYANDU');
        if (!matchJenjang) return false;
      }

      return true;
    })
    .sort(
      (a, b) =>
        (a.lembaga_nama || '').localeCompare(b.lembaga_nama || '', 'id') ||
        (a.nama || '').localeCompare(b.nama || '', 'id')
    );

  // Rekap terpisah per lembaga_id untuk Admin Kecamatan & Admin Dinas
  const recapPerLembaga =
    role === 'operator_sekolah'
      ? []
      : lembagaList
          .filter((l) => {
            if (
              role === 'admin_dinas' &&
              filterKecamatan !== 'all' &&
              String(l.kecamatan_id) !== String(filterKecamatan)
            ) {
              return false;
            }
            if (
              filterLembaga !== 'all' &&
              String(l.id) !== String(filterLembaga)
            ) {
              return false;
            }
            if (filterJenjang !== 'all') {
              const lj = String(l.jenjang || '').trim().toUpperCase();
              const targetJ = String(filterJenjang).trim().toUpperCase();
              const matchJ =
                lj === targetJ ||
                (targetJ === 'KB' && lj === 'PAUD') ||
                (targetJ === 'SPS' && lj === 'POSYANDU');
              if (!matchJ) return false;
            }
            return true;
          })
          .map((l) => ({
            id: l.id,
            nama: l.nama,
            jenjang: l.jenjang,
            kecamatan_nama: l.kecamatan_nama || '-',
            jumlahSiswa: filteredSiswa.filter(
              (s) => String(s.lembaga_id) === String(l.id)
            ).length,
          }));

  const selectedKecObj = kecamatanList.find(
    (k) => String(k.id) === String(filterKecamatan)
  );
  const selectedLemObj =
    role === 'operator_sekolah'
      ? ownSchool
      : lembagaList.find((l) => String(l.id) === String(filterLembaga));

  const namaKecamatanHeader = selectedKecObj
    ? `Kec. ${selectedKecObj.nama}`
    : role === 'admin_kecamatan' && currentUser.kecamatan_nama
      ? `Kec. ${currentUser.kecamatan_nama}`
      : role === 'operator_sekolah' &&
        (ownSchool?.kecamatan_nama || currentUser.kecamatan_nama)
        ? `Kec. ${ownSchool?.kecamatan_nama || currentUser.kecamatan_nama}`
        : 'Semua Kecamatan';

  const namaLembagaHeader = selectedLemObj
    ? selectedLemObj.nama
    : role === 'operator_sekolah'
      ? currentUser.lembaga_nama || 'Lembaga Anda'
      : 'Semua Lembaga';

  const reportScopeLabel =
    namaLembagaHeader !== 'Semua Lembaga'
      ? namaLembagaHeader
      : namaKecamatanHeader !== 'Semua Kecamatan'
        ? `${namaKecamatanHeader}${adminKecScopeLabel ? ` (${adminKecScopeLabel})` : ''}`
        : 'Kabupaten Boyolali';
  const reportTitle = `LAPORAN DATA PESERTA DIDIK PAUDNI — ${reportScopeLabel}${
    filterJenjang !== 'all' ? ` (JENJANG ${filterJenjang})` : ''
  }`;

  // Trigger Native Print Dialog
  const handlePrint = () => {
    window.print();
  };

  // Export to Excel
  const handleExportExcel = () => {
    const kecName =
      selectedKecObj?.nama ??
      (role === 'operator_sekolah'
        ? ownSchool?.kecamatan_nama || currentUser.kecamatan_nama
        : currentUser.kecamatan_nama) ??
      undefined;

    const lemName =
      selectedLemObj?.nama ??
      (role === 'operator_sekolah' ? currentUser.lembaga_nama : null) ??
      undefined;

    const bytes = exportSiswaToExcel(filteredSiswa, {
      title: reportTitle,
      kecamatan: kecName,
      lembaga: lemName,
      jenjang: filterJenjang !== 'all' ? filterJenjang : undefined,
    });
    const blob = new Blob([bytes as unknown as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Laporan_Data_Siswa_PAUDNI_Boyolali_${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentDateFormatted = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'full',
  }).format(new Date());

  return (
    <AppLayout
      title="Rekapitulasi & Cetak Laporan"
      subtitle={
        role === 'operator_sekolah'
          ? `Cetak dan ekspor laporan peserta didik ${namaLembagaHeader}`
          : role === 'admin_kecamatan'
            ? `Cetak dan ekspor laporan peserta didik${adminKecScopeLabel ? ` naungan ${adminKecScopeLabel}` : ''} wilayah ${namaKecamatanHeader}`
            : 'Cetak dan ekspor dokumen laporan data peserta didik sesuai format standar dinas'
      }
      breadcrumbs={[{ label: 'Laporan' }]}
    >
      {/* Filter and Actions Bar (No-Print) */}
      <div className="no-print space-y-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Kecamatan Filter (Admin Dinas Only) */}
              {role === 'admin_dinas' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Wilayah Kecamatan
                  </label>
                  <select
                    value={filterKecamatan}
                    onChange={(e) => {
                      setFilterKecamatan(e.target.value);
                      setFilterLembaga('all');
                    }}
                    className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 outline-none focus:ring-1 focus:ring-blue-600"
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

              {/* Lembaga Filter (Admin Dinas & Admin Kecamatan) */}
              {role !== 'operator_sekolah' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Lembaga Pendidikan
                  </label>
                  <select
                    value={filterLembaga}
                    onChange={(e) => setFilterLembaga(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 outline-none focus:ring-1 focus:ring-blue-600 truncate"
                  >
                    <option value="all">Semua Lembaga</option>
                    {lembagaList
                      .filter(
                        (l) =>
                          filterKecamatan === 'all' ||
                          String(l.kecamatan_id) === String(filterKecamatan)
                      )
                      .map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.nama} ({l.jenjang})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {/* Jenjang Filter */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Jenjang
                </label>
                <select
                  value={filterJenjang}
                  onChange={(e) => setFilterJenjang(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 outline-none focus:ring-1 focus:ring-blue-600"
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

        {/* Buttons for Action */}
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-500 font-medium">
            Siap mencetak <strong className="text-slate-800">{filteredSiswa.length}</strong> baris data
          </span>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportExcel}
              leftIcon={<Download className="w-4 h-4" />}
            >
              Unduh Excel (.xlsx)
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handlePrint}
              leftIcon={<Printer className="w-4 h-4" />}
            >
              Cetak / Simpan PDF
            </Button>
          </div>
        </div>
      </div>

      {/* Printable Report View (PRD 6.5: Tanpa kop dinas, hanya data, bagian atas memuat judul, filter, tanggal cetak) */}
      <div className="bg-white p-6 sm:p-8 rounded-xl border border-slate-200 shadow-sm print-container print:p-0 print:border-none print:shadow-none">
        {/* Header Laporan Sesuai PRD */}
        <div className="border-b-2 border-slate-900 pb-4 mb-6 no-print">
          <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight uppercase text-center sm:text-left">
            LAPORAN REKAPITULASI DATA PESERTA DIDIK
          </h2>
          <p className="text-xs font-semibold text-slate-600 uppercase text-center sm:text-left mt-0.5">
            Sistem Informasi PAUDNI - Dinas Pendidikan dan Kebudayaan Kabupaten Boyolali
          </p>

          <div className="mt-4 pt-3 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-700">
            <div>
              <span className="text-[10px] text-slate-400 block uppercase font-bold">
                Kecamatan
              </span>
              <strong className="text-slate-900">
                {namaKecamatanHeader}
              </strong>
            </div>

            <div>
              <span className="text-[10px] text-slate-400 block uppercase font-bold">
                Lembaga
              </span>
              <strong className="text-slate-900">
                {namaLembagaHeader}
              </strong>
            </div>

            <div>
              <span className="text-[10px] text-slate-400 print:text-slate-600 block uppercase font-bold">
                Jenjang
              </span>
              <strong className="text-slate-900">
                {filterJenjang !== 'all'
                  ? filterJenjang
                  : 'Semua Jenjang (PAUD, TK, Posyandu, KB, SPS, TPA)'}
              </strong>
            </div>

            <div>
              <span className="text-[10px] text-slate-400 print:text-slate-600 block uppercase font-bold">
                Tanggal Cetak
              </span>
              <strong className="text-slate-900">{currentDateFormatted}</strong>
            </div>
          </div>
        </div>

        {/* Ringkasan Rekapitulasi Terpisah Per Lembaga (Khusus Admin Kecamatan & Admin Dinas) */}
        {role !== 'operator_sekolah' && recapPerLembaga.length > 0 && (
          <div className="mb-6 no-print">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 no-print">
              1. Rekapitulasi Jumlah Siswa Per Lembaga ({recapPerLembaga.length} Lembaga)
            </h3>
            <p className="text-[11px] text-slate-500 mb-2 no-print">
              Rincian jumlah peserta didik terpisah per satuan lembaga sesuai jenjang dan kecamatan wilayah kerja.
            </p>
            <div className="overflow-x-auto border border-slate-200 rounded-lg print:border-none">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
                    <th className="py-2 px-2 text-center w-10">No</th>
                    <th className="py-2 px-3">Nama Lembaga</th>
                    <th className="py-2 px-3">Jenjang</th>
                    <th className="py-2 px-3">Kecamatan</th>
                    <th className="py-2 px-3 text-center">Jumlah Siswa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {recapPerLembaga.map((lem, idx) => (
                    <tr key={lem.id} className="hover:bg-slate-50">
                      <td className="py-1.5 px-2 text-center text-slate-500">{idx + 1}</td>
                      <td className="py-1.5 px-3 font-semibold text-slate-900">
                        {lem.nama || '-'}
                      </td>
                      <td className="py-1.5 px-3">{lem.jenjang || '-'}</td>
                      <td className="py-1.5 px-3">{lem.kecamatan_nama || '-'}</td>
                      <td className="py-1.5 px-3 text-center font-bold text-blue-700">
                        {Number(lem.jumlahSiswa ?? 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-bold text-slate-900 border-t border-slate-300">
                    <td colSpan={4} className="py-2 px-3">
                      Total Keseluruhan ({recapPerLembaga.length} Lembaga)
                    </td>
                    <td className="py-2 px-3 text-center">
                      {recapPerLembaga.reduce(
                        (sum, item) => sum + Number(item.jumlahSiswa ?? 0),
                        0
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* Tabel Data Tabular */}
        <h2 className="hidden print:block text-xs font-bold uppercase tracking-tight text-slate-900 mb-2">
          {reportTitle}
        </h2>
        <div className="mb-2 no-print">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            {role !== 'operator_sekolah' && recapPerLembaga.length > 0
              ? `2. Daftar Rincian Peserta Didik (${filteredSiswa.length} Siswa)`
              : `Daftar Rincian Peserta Didik (${filteredSiswa.length} Siswa)`}
          </h3>
          <p className="text-[11px] text-slate-500">
            Data individu peserta didik lengkap beserta NISN, tanggal lahir, orang tua, lembaga, jenjang, dan kecamatan.
          </p>
        </div>
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full text-left border-collapse text-xs print-table-compact">
            <thead>
              <tr className="bg-slate-100 text-slate-800 font-bold border-y border-slate-300">
                <th className="py-2.5 px-2 text-center w-10 print:w-[3.5%]">No</th>
                <th className="py-2.5 px-3 print:w-[9.5%]">NISN</th>
                <th className="py-2.5 px-3 print:w-[13%]">Nama Lengkap</th>
                <th className="py-2.5 px-3 print:w-[9%]">Tanggal Lahir</th>
                <th className="py-2.5 px-3 text-center print:w-[4.5%]">Usia</th>
                <th className="py-2.5 px-3 print:w-[13%]">Alamat</th>
                <th className="py-2.5 px-3 print:w-[10%]">Nama Ayah</th>
                <th className="py-2.5 px-3 print:w-[10%]">Nama Ibu</th>
                <th className="py-2.5 px-3 print:w-[12.5%]">Lembaga</th>
                <th className="py-2.5 px-3 print:w-[6.5%]">Jenjang</th>
                <th className="py-2.5 px-3 print:w-[8.5%]">Kecamatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredSiswa.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-400">
                    Tidak ada data peserta didik yang cocok dengan kriteria laporan.
                  </td>
                </tr>
              ) : (
                filteredSiswa.map((s, idx) => {
                  const age = calculateAge(s.tanggal_lahir);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-2 px-2 text-center text-slate-500">{idx + 1}</td>
                      <td className="py-2 px-3 font-mono">
                        {s.nisn || '-'}
                      </td>
                      <td className="py-2 px-3 font-bold text-slate-900">{s.nama || '-'}</td>
                      <td className="py-2 px-3">{formatDateIndo(s.tanggal_lahir) || '-'}</td>
                      <td className="py-2 px-3 text-center">
                        {age !== null ? `${age} th` : '-'}
                      </td>
                      <td className="py-2 px-3">{s.alamat || '-'}</td>
                      <td className="py-2 px-3">{s.nama_ayah || '-'}</td>
                      <td className="py-2 px-3">{s.nama_ibu || '-'}</td>
                      <td className="py-2 px-3 font-medium">{s.lembaga_nama || '-'}</td>
                      <td className="py-2 px-3">{s.jenjang || '-'}</td>
                      <td className="py-2 px-3">{s.kecamatan_nama || '-'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Summary Ringkasan Cetak */}
        <div className="mt-8 pt-4 border-t border-slate-300 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 no-print">
          <div>
            Dicetak oleh: <strong>{currentUser.nama}</strong> ({currentUser.role})
          </div>
          <div className="mt-1 sm:mt-0">
            Total Record: <strong>{filteredSiswa.length} Peserta Didik</strong>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}