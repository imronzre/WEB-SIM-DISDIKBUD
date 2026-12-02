import * as XLSX from 'xlsx';
import { ParsedExcelRow, PTK, Siswa } from './types';

export interface ParsedPTKExcelRow {
  rowNumber: number;
  nama: string;
  nuptk: string;
  jabatan: 'Kepala Sekolah' | 'Guru';
  alamat: string;
  no_whatsapp: string;
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export const TEMPLATE_COLUMNS = [
  'NISN',
  'Nama',
  'Tanggal Lahir (DD-MM-YYYY)',
  'Alamat',
  'Nama Ayah',
  'Nama Ibu',
];

/**
 * Buat file template Excel (.xlsx) standar Siswa
 */
export function generateStudentTemplate(): Uint8Array {
  const wb = XLSX.utils.book_new();

  const templateData = [
    TEMPLATE_COLUMNS,
    [
      '3180012345',
      'Ahmad Fauzi',
      '15-05-2019',
      'Dusun Kemiri RT 01/02',
      'Bambang Sugianto',
      'Siti Aminah',
    ],
    [
      '',
      'Nurfadilah Putri',
      '20-11-2020',
      'Dusun Mulyorejo RT 03/01',
      'Agus Wahyudi',
      'Tri Handayani',
    ],
  ];

  const ws = XLSX.utils.aoa_to_sheet(templateData);
  ws['!cols'] = [
    { wch: 16 },
    { wch: 28 },
    { wch: 26 },
    { wch: 32 },
    { wch: 24 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Template Siswa');

  const instructionData = [
    ['PETUNJUK PENGISIAN DATA SISWA PAUDNI BOYOLALI'],
    ['1. Kolom NISN: Boleh dikosongkan jika belum ada; jika diisi harus 10 digit angka.'],
    ['2. Kolom Nama: WAJIB diisi nama lengkap anak.'],
    ['3. Kolom Tanggal Lahir: WAJIB diisi format DD-MM-YYYY (contoh: 15-05-2019).'],
    ['4. Kolom Alamat: WAJIB diisi alamat tempat tinggal.'],
    ['5. Kolom Nama Ayah: WAJIB diisi.'],
    ['6. Kolom Nama Ibu: WAJIB diisi.'],
  ];
  const wsPetunjuk = XLSX.utils.aoa_to_sheet(instructionData);
  wsPetunjuk['!cols'] = [{ wch: 78 }];
  XLSX.utils.book_append_sheet(wb, wsPetunjuk, 'Petunjuk Pengisian');

  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

export function parseDateString(raw: any): {
  isoDate: string;
  displayDate: string;
  error?: string;
} {
  if (!raw) {
    return { isoDate: '', displayDate: '', error: 'Tanggal lahir wajib diisi' };
  }

  let d: Date | null = null;

  if (typeof raw === 'number') {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed) {
      d = new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d));
    }
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmyMatch) {
      const day = parseInt(dmyMatch[1], 10);
      const month = parseInt(dmyMatch[2], 10) - 1;
      const year = parseInt(dmyMatch[3], 10);
      d = new Date(Date.UTC(year, month, day));
    } else {
      const ymdMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
      if (ymdMatch) {
        const year = parseInt(ymdMatch[1], 10);
        const month = parseInt(ymdMatch[2], 10) - 1;
        const day = parseInt(ymdMatch[3], 10);
        d = new Date(Date.UTC(year, month, day));
      } else {
        const fallback = new Date(trimmed);
        if (!isNaN(fallback.getTime())) {
          d = fallback;
        }
      }
    }
  } else if (raw instanceof Date) {
    d = raw;
  }

  if (!d || isNaN(d.getTime())) {
    return {
      isoDate: '',
      displayDate: String(raw),
      error: `Format tanggal tidak valid (${raw}). Gunakan DD-MM-YYYY`,
    };
  }

  if (d.getTime() > Date.now()) {
    return {
      isoDate: '',
      displayDate: String(raw),
      error: 'Tanggal lahir tidak boleh di masa depan',
    };
  }

  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');

  return {
    isoDate: `${year}-${month}-${day}`,
    displayDate: `${day}-${month}-${year}`,
  };
}

export function parseAndValidateExcel(buffer: ArrayBuffer): {
  rows: ParsedExcelRow[];
  totalRows: number;
  validRowsCount: number;
  invalidRowsCount: number;
} {
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  const ws = wb.Sheets[firstSheetName];
  const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(ws, {
    defval: '',
  });

  const parsedRows: ParsedExcelRow[] = [];
  const seenKeys = new Map<string, number>();

  rawRows.forEach((row, idx) => {
    const rowNumber = idx + 2;
    const errors: string[] = [];
    const warnings: string[] = [];

    const findVal = (keywords: string[]): string => {
      for (const k of Object.keys(row)) {
        const cleanK = k.toLowerCase().trim();
        for (const kw of keywords) {
          if (cleanK.includes(kw)) {
            return String(row[k] ?? '').trim();
          }
        }
      }
      return '';
    };

    const nisnRaw = findVal(['nisn']);
    const nama = findVal(['nama peserta', 'nama siswa', 'nama']);
    const tglRaw = findVal(['tanggal lahir', 'tgl lahir', 'tanggal', 'tgl']);
    const alamat = findVal(['alamat']);
    const namaAyah = findVal(['nama ayah', 'ayah']);
    const namaIbu = findVal(['nama ibu', 'ibu']);

    const cleanNisn = nisnRaw.replace(/[^0-9]/g, '');
    if (nisnRaw && cleanNisn.length !== 10) {
      errors.push(`NISN harus 10 digit angka (ditemukan: "${nisnRaw}")`);
    }

    if (!nama) {
      errors.push('Nama peserta didik wajib diisi');
    }

    const dateParsed = parseDateString(tglRaw);
    if (dateParsed.error) {
      errors.push(dateParsed.error);
    }

    if (!alamat) {
      errors.push('Alamat wajib diisi');
    }

    if (!namaAyah) {
      errors.push('Nama Ayah wajib diisi');
    }

    if (!namaIbu) {
      errors.push('Nama Ibu wajib diisi');
    }

    const uniqueKey = cleanNisn
      ? `NISN:${cleanNisn}`
      : `NAME_DOB:${nama.toLowerCase()}_${dateParsed.isoDate}`;

    if (nama && dateParsed.isoDate) {
      if (seenKeys.has(uniqueKey)) {
        errors.push(`Duplikat di baris ${seenKeys.get(uniqueKey)} dalam file yang sama`);
      } else {
        seenKeys.set(uniqueKey, rowNumber);
      }
    }

    parsedRows.push({
      rowNumber,
      nisn: cleanNisn,
      nama,
      tanggal_lahir: dateParsed.isoDate,
      alamat,
      nama_ayah: namaAyah,
      nama_ibu: namaIbu,
      isValid: errors.length === 0,
      errors,
      warnings,
    });
  });

  return {
    rows: parsedRows,
    totalRows: parsedRows.length,
    validRowsCount: parsedRows.filter((r) => r.isValid).length,
    invalidRowsCount: parsedRows.filter((r) => !r.isValid).length,
  };
}

export function generateErrorReport(failedRows: ParsedExcelRow[]): Uint8Array {
  const wb = XLSX.utils.book_new();

  const reportData = [
    [
      'Baris Excel',
      'NISN',
      'Nama',
      'Tanggal Lahir',
      'Alamat',
      'Nama Ayah',
      'Nama Ibu',
      'Pesan Error / Alasan Gagal',
    ],
    ...failedRows.map((r) => [
      r.rowNumber,
      r.nisn,
      r.nama,
      r.tanggal_lahir,
      r.alamat,
      r.nama_ayah,
      r.nama_ibu,
      r.errors.join('; '),
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(reportData);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 16 },
    { wch: 26 },
    { wch: 16 },
    { wch: 30 },
    { wch: 22 },
    { wch: 22 },
    { wch: 50 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Laporan Error');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

export function exportSiswaToExcel(
  siswaList: Siswa[],
  filterInfo?: { kecamatan?: string; lembaga?: string; jenjang?: string }
): Uint8Array {
  const wb = XLSX.utils.book_new();

  const header = [
    'No',
    'NISN',
    'Nama Peserta Didik',
    'Tanggal Lahir',
    'Alamat',
    'Nama Ayah',
    'Nama Ibu',
    'Jenjang',
    'Lembaga',
    'Kecamatan',
  ];

  const dataRows = siswaList.map((s, idx) => [
    idx + 1,
    s.nisn || '-',
    s.nama,
    s.tanggal_lahir,
    s.alamat,
    s.nama_ayah,
    s.nama_ibu,
    s.jenjang || '-',
    s.lembaga_nama || '-',
    s.kecamatan_nama || '-',
  ]);

  const wsData: any[][] = [];
  if (filterInfo?.kecamatan || filterInfo?.lembaga || filterInfo?.jenjang) {
    wsData.push([
      `Filter: Kecamatan=${filterInfo.kecamatan || 'Semua'} | Lembaga=${filterInfo.lembaga || 'Semua'} | Jenjang=${filterInfo.jenjang || 'Semua'}`,
    ]);
    wsData.push([]);
  }
  wsData.push(header, ...dataRows);

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 16 },
    { wch: 28 },
    { wch: 16 },
    { wch: 36 },
    { wch: 24 },
    { wch: 24 },
    { wch: 12 },
    { wch: 30 },
    { wch: 20 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Data Siswa');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

/**
 * Template, Parser, Laporan Error & Ekspor Excel PTK
 */
export function generatePTKTemplate(): Uint8Array {
  const wb = XLSX.utils.book_new();

  const templateData = [
    ['Nama Lengkap', 'NUPTK', 'Jabatan', 'Alamat Rumah', 'No. WhatsApp'],
    [
      'Budi Santoso, S.Pd.',
      '1234567890123456',
      'Kepala Sekolah',
      'Jl. Pandanaran No. 10, RT 01/02, Boyolali',
      '081234567890',
    ],
    [
      'Siti Aminah, S.Pd.',
      '',
      'Guru',
      'Dusun Krajan RT 02/03, Ampel',
      '085678901234',
    ],
  ];

  const ws = XLSX.utils.aoa_to_sheet(templateData);
  ws['!cols'] = [
    { wch: 28 },
    { wch: 20 },
    { wch: 18 },
    { wch: 36 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Template PTK');

  const instructionData = [
    ['PETUNJUK PENGISIAN DATA PTK PAUDNI BOYOLALI'],
    ['1. Kolom Nama Lengkap: WAJIB diisi.'],
    ['2. Kolom NUPTK: Opsional; jika diisi harus 16 digit angka.'],
    ['3. Kolom Jabatan: WAJIB diisi "Kepala Sekolah" atau "Guru".'],
    ['4. Kolom Alamat Rumah: WAJIB diisi.'],
    ['5. Kolom No. WhatsApp: WAJIB diisi angka (minimal 9 digit).'],
  ];
  const wsPetunjuk = XLSX.utils.aoa_to_sheet(instructionData);
  wsPetunjuk['!cols'] = [{ wch: 75 }];
  XLSX.utils.book_append_sheet(wb, wsPetunjuk, 'Petunjuk Pengisian');

  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

export function parseAndValidatePTKExcel(buffer: ArrayBuffer): {
  rows: ParsedPTKExcelRow[];
  totalRows: number;
  validRowsCount: number;
  invalidRowsCount: number;
} {
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  const ws = wb.Sheets[firstSheetName];
  const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(ws, {
    defval: '',
  });

  const parsedRows: ParsedPTKExcelRow[] = [];

  rawRows.forEach((row, idx) => {
    const rowNumber = idx + 2;
    const errors: string[] = [];
    const warnings: string[] = [];

    const findVal = (keywords: string[]): string => {
      for (const k of Object.keys(row)) {
        const cleanK = k.toLowerCase().trim();
        for (const kw of keywords) {
          if (cleanK.includes(kw)) {
            return String(row[k] ?? '').trim();
          }
        }
      }
      return '';
    };

    const nama = findVal(['nama lengkap', 'nama ptk', 'nama']);
    const nuptkRaw = findVal(['nuptk']);
    const jabatanRaw = findVal(['jabatan']).toLowerCase();
    const alamat = findVal(['alamat rumah', 'alamat']);
    const waRaw = findVal(['whatsapp', 'wa', 'no. hp', 'no hp', 'telepon']);

    const cleanNuptk = nuptkRaw.replace(/[^0-9]/g, '').trim();
    const cleanWa = waRaw.replace(/[^0-9]/g, '').trim();

    const jabatan: 'Kepala Sekolah' | 'Guru' =
      jabatanRaw.includes('kepala') ? 'Kepala Sekolah' : 'Guru';

    if (!nama) {
      errors.push('Nama lengkap PTK wajib diisi');
    }

    if (nuptkRaw && cleanNuptk.length !== 16) {
      errors.push(`NUPTK harus 16 digit angka (ditemukan: "${nuptkRaw}")`);
    }

    if (!jabatanRaw) {
      errors.push('Jabatan wajib diisi (Kepala Sekolah / Guru)');
    } else if (!jabatanRaw.includes('kepala') && jabatanRaw !== 'guru') {
      warnings.push(`Jabatan "${findVal(['jabatan'])}" dinormalisasi ke "${jabatan}"`);
    }

    if (!alamat) {
      errors.push('Alamat rumah wajib diisi');
    }

    if (!cleanWa || cleanWa.length < 9) {
      errors.push('No. WhatsApp wajib diisi (minimal 9 digit angka)');
    }

    parsedRows.push({
      rowNumber,
      nama,
      nuptk: cleanNuptk,
      jabatan,
      alamat,
      no_whatsapp: cleanWa,
      isValid: errors.length === 0,
      errors,
      warnings,
    });
  });

  return {
    rows: parsedRows,
    totalRows: parsedRows.length,
    validRowsCount: parsedRows.filter((r) => r.isValid).length,
    invalidRowsCount: parsedRows.filter((r) => !r.isValid).length,
  };
}

export function generatePTKErrorReport(
  failedRows: ParsedPTKExcelRow[]
): Uint8Array {
  const wb = XLSX.utils.book_new();

  const reportData = [
    [
      'Baris Excel',
      'Nama Lengkap',
      'NUPTK',
      'Jabatan',
      'Alamat Rumah',
      'No. WhatsApp',
      'Pesan Error',
    ],
    ...failedRows.map((r) => [
      r.rowNumber,
      r.nama,
      r.nuptk,
      r.jabatan,
      r.alamat,
      r.no_whatsapp,
      r.errors.join('; '),
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(reportData);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 28 },
    { wch: 20 },
    { wch: 18 },
    { wch: 34 },
    { wch: 18 },
    { wch: 50 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Laporan Error PTK');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

export function exportPTKToExcel(ptkList: PTK[]): Uint8Array {
  const wb = XLSX.utils.book_new();

  const header = [
    'No',
    'Nama Lengkap',
    'NUPTK',
    'Jabatan',
    'Alamat Rumah',
    'No. WhatsApp',
    'Jenjang',
    'Lembaga',
    'Kecamatan',
  ];

  const rows = ptkList.map((p, idx) => [
    idx + 1,
    p.nama,
    p.nuptk || '-',
    p.jabatan,
    p.alamat,
    p.no_whatsapp,
    p.jenjang || '-',
    p.lembaga_nama || '-',
    p.kecamatan_nama || '-',
  ]);

  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 20 },
    { wch: 18 },
    { wch: 34 },
    { wch: 18 },
    { wch: 12 },
    { wch: 30 },
    { wch: 20 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Data PTK');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}