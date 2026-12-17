import * as XLSX from 'xlsx';
import {
  AdminKecamatanJenjangScope,
  Jenjang,
  Kecamatan,
  normalizeAdminKecamatanScope,
  ParsedExcelRow,
  ParsedKecamatanExcelRow,
  ParsedLembagaExcelRow,
  ParsedUserImportRow,
  PTK,
  Siswa,
  StatusLembaga,
} from './types';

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

const EMPTY_PLACEHOLDER_VALUES = new Set([
  '-',
  '–',
  '—',
  'n/a',
  'na',
  'null',
  'undefined',
]);

/**
 * Mengembalikan true jika nilai sel kosong atau hanya berisi tanda placeholder kosong (misal "-").
 */
export function isEmptyPlaceholder(raw: unknown): boolean {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return true;
  if (/^[-–—_.]+$/.test(trimmed)) return true;
  return EMPTY_PLACEHOLDER_VALUES.has(trimmed.toLowerCase());
}

/**
 * Menormalisasi input NUPTK opsional: kosong / strip / N/A dianggap tidak diisi (valid),
 * sementara input non-placeholder diekstrak digit angkanya untuk divalidasi 16 digit.
 */
/**
 * Menormalisasi teks opsional: kosong atau placeholder ("-", "N/A", dll.) dikembalikan sebagai "".
 */
export function normalizeOptionalText(raw: unknown): string {
  if (isEmptyPlaceholder(raw)) return '';
  return String(raw ?? '').trim();
}

/**
 * Menormalisasi input NUPTK opsional: kosong / strip / N/A dianggap tidak diisi (valid),
 * sementara input non-placeholder diekstrak digit angkanya untuk divalidasi 16 digit.
 */
export function normalizeOptionalNuptk(raw: unknown): {
  isProvided: boolean;
  digits: string;
} {
  if (isEmptyPlaceholder(raw)) {
    return { isProvided: false, digits: '' };
  }
  const digits = String(raw ?? '')
    .replace(/[^0-9]/g, '')
    .trim();
  return { isProvided: true, digits };
}

/**
 * Buat worksheet Excel dengan baris pertama berisi judul dokumen, diikuti baris kosong lalu header & data.
 */
export function createTitledWorksheet(
  title: string,
  headers: string[],
  rows: (string | number)[][],
  colWidths: number[],
  subtitle?: string
): XLSX.WorkSheet {
  const sheetRows: (string | number)[][] = [[title]];
  if (subtitle) {
    sheetRows.push([subtitle]);
  }
  sheetRows.push([]);
  sheetRows.push(headers, ...rows);

  const ws = XLSX.utils.aoa_to_sheet(sheetRows);
  ws['!cols'] = colWidths.map((wch) => ({ wch }));
  if (headers.length > 1) {
    const merges: XLSX.Range[] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } },
    ];
    if (subtitle) {
      merges.push({ s: { r: 1, c: 0 }, e: { r: 1, c: headers.length - 1 } });
    }
    ws['!merges'] = merges;
  }
  return ws;
}

/**
 * Ekspor tabel ke file .xlsx dengan judul di baris paling atas sheet.
 */
export function exportTableToExcel(params: {
  title: string;
  sheetName: string;
  fileName: string;
  headers: string[];
  rows: (string | number)[][];
  colWidths: number[];
  subtitle?: string;
}): void {
  const wb = XLSX.utils.book_new();
  const ws = createTitledWorksheet(
    params.title,
    params.headers,
    params.rows,
    params.colWidths,
    params.subtitle
  );
  XLSX.utils.book_append_sheet(wb, ws, params.sheetName);
  XLSX.writeFile(wb, params.fileName);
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
    ['5. Kolom Nama Ayah: Opsional (boleh dikosongkan atau diisi "-" jika belum ada).'],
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
  const firstSheetName =
    wb.SheetNames.find((name) => !name.toLowerCase().includes('petunjuk')) ||
    wb.SheetNames[0];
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
    const namaAyah = normalizeOptionalText(findVal(['nama ayah', 'ayah']));
    const namaIbu = normalizeOptionalText(findVal(['nama ibu', 'ibu']));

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

    if (!namaIbu) {
      errors.push('Nama Ibu wajib diisi');
    }

    const uniqueKey = cleanNisn
      ? `NISN:${cleanNisn}`
      : `NAME_DOB:${nama.toLowerCase()}_${dateParsed.isoDate}`;

    if (nama && dateParsed.isoDate) {
      if (seenKeys.has(uniqueKey)) {
        warnings.push(
          `Duplikat dengan baris ${seenKeys.get(uniqueKey)} dalam file (otomatis dilewati agar tidak ganda)`
        );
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
  const headers = [
    'Baris Excel',
    'NISN',
    'Nama',
    'Tanggal Lahir',
    'Alamat',
    'Nama Ayah',
    'Nama Ibu',
    'Pesan Error / Alasan Gagal',
  ];
  const rows = failedRows.map((r) => [
    r.rowNumber,
    r.nisn,
    r.nama,
    r.tanggal_lahir,
    r.alamat,
    r.nama_ayah || '',
    r.nama_ibu,
    r.errors.join('; '),
  ]);
  const ws = createTitledWorksheet(
    'LAPORAN VALIDASI ERROR IMPOR DATA PESERTA DIDIK (SISWA)',
    headers,
    rows,
    [12, 16, 26, 16, 30, 22, 22, 50]
  );

  XLSX.utils.book_append_sheet(wb, ws, 'Laporan Error');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

export function exportSiswaToExcel(
  siswaList: Siswa[],
  filterInfo?: {
    title?: string;
    kecamatan?: string;
    lembaga?: string;
    jenjang?: string;
  }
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
    s.nama_ayah || '-',
    s.nama_ibu || '-',
    s.jenjang || '-',
    s.lembaga_nama || '-',
    s.kecamatan_nama || '-',
  ]);

  const titleParts: string[] = [];
  if (filterInfo?.lembaga) titleParts.push(filterInfo.lembaga);
  else if (filterInfo?.kecamatan) titleParts.push(`Kec. ${filterInfo.kecamatan}`);
  else titleParts.push('Kabupaten Boyolali');
  if (filterInfo?.jenjang) titleParts.push(`Jenjang ${filterInfo.jenjang}`);

  const resolvedTitle =
    filterInfo?.title ||
    `DATA PESERTA DIDIK (SISWA) PAUDNI — ${titleParts.join(' — ')}`;

  const ws = createTitledWorksheet(
    resolvedTitle,
    header,
    dataRows,
    [6, 16, 28, 16, 36, 24, 24, 12, 30, 20]
  );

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
    ['2. Kolom NUPTK: Opsional (boleh dikosongkan atau diisi "-" jika belum punya); jika diisi harus 16 digit angka.'],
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
  const firstSheetName =
    wb.SheetNames.find((name) => !name.toLowerCase().includes('petunjuk')) ||
    wb.SheetNames[0];
  const ws = wb.Sheets[firstSheetName];
  const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(ws, {
    defval: '',
  });

  const parsedRows: ParsedPTKExcelRow[] = [];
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

    const nama = findVal(['nama lengkap', 'nama ptk', 'nama']);
    const nuptkRaw = findVal(['nuptk']);
    const jabatanRaw = findVal(['jabatan']).toLowerCase();
    const alamat = findVal(['alamat rumah', 'alamat']);
    const waRaw = findVal(['whatsapp', 'wa', 'no. hp', 'no hp', 'telepon']);

    const { isProvided: hasNuptk, digits: cleanNuptk } =
      normalizeOptionalNuptk(nuptkRaw);
    const cleanWa = waRaw.replace(/[^0-9]/g, '').trim();

    const jabatan: 'Kepala Sekolah' | 'Guru' =
      jabatanRaw.includes('kepala') ? 'Kepala Sekolah' : 'Guru';

    if (!nama) {
      errors.push('Nama lengkap PTK wajib diisi');
    }

    if (hasNuptk && cleanNuptk.length !== 16) {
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

    const ptkKey = cleanNuptk
      ? `NUPTK:${cleanNuptk}`
      : `NAMA:${nama.toLowerCase().trim()}`;
    if (nama) {
      if (seenKeys.has(ptkKey)) {
        warnings.push(
          `Duplikat dengan baris ${seenKeys.get(ptkKey)} dalam file (otomatis dilewati agar tidak ganda)`
        );
      } else {
        seenKeys.set(ptkKey, rowNumber);
      }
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
  const headers = [
    'Baris Excel',
    'Nama Lengkap',
    'NUPTK',
    'Jabatan',
    'Alamat Rumah',
    'No. WhatsApp',
    'Pesan Error',
  ];
  const rows = failedRows.map((r) => [
    r.rowNumber,
    r.nama,
    r.nuptk,
    r.jabatan,
    r.alamat,
    r.no_whatsapp,
    r.errors.join('; '),
  ]);
  const ws = createTitledWorksheet(
    'LAPORAN VALIDASI ERROR IMPOR DATA PTK PAUDNI',
    headers,
    rows,
    [12, 28, 20, 18, 34, 18, 50]
  );

  XLSX.utils.book_append_sheet(wb, ws, 'Laporan Error PTK');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

export function exportPTKToExcel(
  ptkList: PTK[],
  filterInfo?: { title?: string }
): Uint8Array {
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

  const ws = createTitledWorksheet(
    filterInfo?.title ||
    'DATA PENDIDIK & TENAGA KEPENDIDIKAN (PTK) PAUDNI — KABUPATEN BOYOLALI',
    header,
    rows,
    [6, 28, 20, 18, 34, 18, 12, 30, 20]
  );

  XLSX.utils.book_append_sheet(wb, ws, 'Data PTK');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

/**
 * Template, Parser & Laporan Error Excel Lembaga
 */
export function generateLembagaTemplate(): Uint8Array {
  const wb = XLSX.utils.book_new();

  const templateData = [
    [
      'Nama Lembaga',
      'NPSN',
      'Jenjang',
      'Kecamatan',
      'Desa / Kelurahan',
      'Alamat Lengkap',
      'Status',
      'Kontak',
    ],
    [
      'TK Pertiwi Contoh Boyolali',
      '20339999',
      'TK',
      'Boyolali',
      'Siswodipuran',
      'Jl. Pandanaran No. 100',
      'Swasta',
      '081234567890',
    ],
    [
      'KB Harapan Bangsa',
      '',
      'KB',
      'Ampel',
      'Candi',
      'Dusun Krajan RT 01/02',
      'Swasta',
      '085612345678',
    ],
  ];

  const ws = XLSX.utils.aoa_to_sheet(templateData);
  ws['!cols'] = [
    { wch: 30 },
    { wch: 14 },
    { wch: 12 },
    { wch: 16 },
    { wch: 20 },
    { wch: 32 },
    { wch: 12 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Template Lembaga');

  const instructionData = [
    ['PETUNJUK PENGISIAN DATA LEMBAGA PAUDNI BOYOLALI'],
    ['1. Kolom Nama Lembaga: WAJIB diisi.'],
    ['2. Kolom NPSN: Opsional (8 digit angka jika ada).'],
    ['3. Kolom Jenjang: TK, KB, SPS, TPA, PAUD, atau Posyandu (default TK).'],
    ['4. Kolom Kecamatan: WAJIB diisi nama kecamatan di Kab. Boyolali (contoh: Boyolali, Selo, Ampel).'],
    ['5. Kolom Desa / Kelurahan & Alamat: Disarankan diisi (otomatis "-" jika dikosongkan).'],
    ['6. Kolom Status: Negeri atau Swasta (default Swasta).'],
    ['7. Baris yang sudah ada di sistem (NPSN sama atau Nama+Kecamatan sama) akan otomatis dilewati/disesuaikan tanpa memblokir proses unggah.'],
  ];
  const wsPetunjuk = XLSX.utils.aoa_to_sheet(instructionData);
  wsPetunjuk['!cols'] = [{ wch: 88 }];
  XLSX.utils.book_append_sheet(wb, wsPetunjuk, 'Petunjuk Pengisian');

  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

function normalizeLembagaJenjang(raw: string): Jenjang {
  const upper = raw.trim().toUpperCase();
  if (upper === 'KB' || upper.includes('KELOMPOK BERMAIN')) return 'KB';
  if (upper === 'SPS' || upper.includes('SATUAN PAUD')) return 'SPS';
  if (upper === 'TPA' || upper.includes('PENITIPAN')) return 'TPA';
  if (upper === 'PAUD') return 'PAUD';
  if (upper === 'POSYANDU') return 'Posyandu';
  return 'TK';
}

export function parseAndValidateLembagaExcel(buffer: ArrayBuffer): {
  rows: ParsedLembagaExcelRow[];
  totalRows: number;
  validRowsCount: number;
  invalidRowsCount: number;
} {
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName =
    wb.SheetNames.find((name) => !name.toLowerCase().includes('petunjuk')) ||
    wb.SheetNames[0];
  const ws = wb.Sheets[firstSheetName];
  const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(ws, {
    defval: '',
  });

  const parsedRows: ParsedLembagaExcelRow[] = [];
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

    const nama = findVal(['nama lembaga', 'nama sekolah', 'lembaga', 'nama']);
    const npsnRaw = findVal(['npsn']);
    const cleanNpsn = npsnRaw.replace(/[^0-9]/g, '').trim();
    const jenjangRaw = findVal(['jenjang']);
    const jenjang = normalizeLembagaJenjang(jenjangRaw);
    const kecamatanNama = findVal(['kecamatan', 'kec']);
    const desa = findVal(['desa', 'kelurahan']) || '-';
    const alamat = findVal(['alamat']) || '-';
    const statusRaw = findVal(['status']).toLowerCase();
    const status: StatusLembaga = statusRaw.includes('negeri') ? 'Negeri' : 'Swasta';
    const kontak = findVal(['kontak', 'telepon', 'whatsapp', 'wa', 'hp']);

    if (!nama) {
      errors.push('Nama lembaga wajib diisi');
    }
    if (!kecamatanNama) {
      errors.push('Nama kecamatan wajib diisi');
    }
    if (npsnRaw && cleanNpsn.length < 6) {
      warnings.push(`Format NPSN "${npsnRaw}" pendek, tetap diproses`);
    }

    const key = cleanNpsn
      ? `NPSN:${cleanNpsn}`
      : `NAME_KEC:${nama.toLowerCase().trim()}::${kecamatanNama.toLowerCase().replace(/^kec\.?\s*/i, '').trim()}`;
    if (nama && kecamatanNama) {
      if (seenKeys.has(key)) {
        warnings.push(
          `Duplikat dengan baris ${seenKeys.get(key)} dalam file (otomatis dilewati)`
        );
      } else {
        seenKeys.set(key, rowNumber);
      }
    }

    parsedRows.push({
      rowNumber,
      nama,
      npsn: cleanNpsn,
      jenjang,
      kecamatan_nama: kecamatanNama,
      desa,
      alamat,
      status,
      kontak,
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

export function generateLembagaErrorReport(
  failedRows: ParsedLembagaExcelRow[]
): Uint8Array {
  const wb = XLSX.utils.book_new();
  const headers = ['Baris Excel', 'Nama Lembaga', 'NPSN', 'Jenjang', 'Kecamatan', 'Pesan Error'];
  const rows = failedRows.map((r) => [
    r.rowNumber,
    r.nama,
    r.npsn,
    r.jenjang,
    r.kecamatan_nama,
    r.errors.join('; '),
  ]);
  const ws = createTitledWorksheet(
    'LAPORAN VALIDASI ERROR IMPOR DATA LEMBAGA PAUDNI',
    headers,
    rows,
    [12, 30, 14, 12, 18, 45]
  );
  XLSX.utils.book_append_sheet(wb, ws, 'Laporan Error Lembaga');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

/**
 * Template, Parser & Laporan Error Excel Kecamatan
 */
export function generateKecamatanTemplate(): Uint8Array {
  const wb = XLSX.utils.book_new();
  const templateData = [
    ['Nama Kecamatan'],
    ['Ampel'],
    ['Boyolali'],
    ['Selo'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(templateData);
  ws['!cols'] = [{ wch: 28 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Template Kecamatan');

  const instructionData = [
    ['PETUNJUK PENGISIAN DATA KECAMATAN'],
    ['1. Kolom Nama Kecamatan: WAJIB diisi (contoh: Boyolali, Selo, Musuk).'],
    ['2. Kecamatan yang sudah terdaftar di sistem akan otomatis dilewati tanpa memblokir proses impor.'],
  ];
  const wsPetunjuk = XLSX.utils.aoa_to_sheet(instructionData);
  wsPetunjuk['!cols'] = [{ wch: 80 }];
  XLSX.utils.book_append_sheet(wb, wsPetunjuk, 'Petunjuk Pengisian');

  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

export function parseAndValidateKecamatanExcel(buffer: ArrayBuffer): {
  rows: ParsedKecamatanExcelRow[];
  totalRows: number;
  validRowsCount: number;
  invalidRowsCount: number;
} {
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName =
    wb.SheetNames.find((name) => !name.toLowerCase().includes('petunjuk')) ||
    wb.SheetNames[0];
  const ws = wb.Sheets[firstSheetName];
  const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(ws, {
    defval: '',
  });

  const parsedRows: ParsedKecamatanExcelRow[] = [];
  const seenKeys = new Map<string, number>();

  rawRows.forEach((row, idx) => {
    const rowNumber = idx + 2;
    const errors: string[] = [];
    const warnings: string[] = [];

    let rawNama = '';
    for (const k of Object.keys(row)) {
      const cleanK = k.toLowerCase().trim();
      if (cleanK.includes('kecamatan') || cleanK.includes('nama')) {
        rawNama = String(row[k] ?? '').trim();
        break;
      }
    }

    const cleanNama = rawNama
      .replace(/^kecamatan\s+/i, '')
      .replace(/^kec\.?\s+/i, '')
      .trim();

    if (!cleanNama) {
      errors.push('Nama kecamatan wajib diisi');
    }

    const slug = cleanNama.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (slug) {
      if (seenKeys.has(slug)) {
        warnings.push(
          `Duplikat dengan baris ${seenKeys.get(slug)} dalam file (otomatis dilewati)`
        );
      } else {
        seenKeys.set(slug, rowNumber);
      }
    }

    parsedRows.push({
      rowNumber,
      nama: cleanNama,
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

export function generateKecamatanErrorReport(
  failedRows: ParsedKecamatanExcelRow[]
): Uint8Array {
  const wb = XLSX.utils.book_new();
  const ws = createTitledWorksheet(
    'LAPORAN VALIDASI ERROR IMPOR DATA KECAMATAN PAUDNI',
    ['Baris Excel', 'Nama Kecamatan', 'Pesan Error'],
    failedRows.map((r) => [r.rowNumber, r.nama, r.errors.join('; ')]),
    [12, 28, 45]
  );
  XLSX.utils.book_append_sheet(wb, ws, 'Laporan Error Kecamatan');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

/**
 * Template, Parser & Laporan Error Import Akun Pengguna
 */
const USER_TEMPLATE_HEADERS = [
  'Nama Lengkap',
  'Email',
  'Password',
  'Role',
  'Kecamatan',
  'Naungan / Kelompok',
  'Nama Lembaga',
  'Jenjang Lembaga',
];

const USER_TEMPLATE_SAMPLE_ROWS: string[][] = [
  [
    'Kecamatan Boyolali (TK)',
    'korwil.tk.boyolali@boyolali.go.id',
    '123456',
    'admin_kecamatan',
    'Boyolali',
    'TK',
    '',
    '',
  ],
  [
    'Kecamatan Boyolali (KB, SPS, TPA)',
    'korwil.paud.boyolali@boyolali.go.id',
    '123456',
    'admin_kecamatan',
    'Boyolali',
    'KB, SPS, TPA',
    '',
    '',
  ],
  [
    'TK Negeri Pembina Boyolali',
    'tk.pembina.boyolali@boyolali.go.id',
    '123456',
    'operator_sekolah',
    'Boyolali',
    '',
    'TK Negeri Pembina Boyolali',
    'TK',
  ],
  [
    'PAUD Permata Hati',
    'paud.permata.ampel@boyolali.go.id',
    '123456',
    'operator_sekolah',
    'Ampel',
    '',
    'PAUD Permata Hati',
    'PAUD',
  ],
];

export function generateUserImportTemplate(): Uint8Array {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    USER_TEMPLATE_HEADERS,
    ...USER_TEMPLATE_SAMPLE_ROWS,
  ]);
  ws['!cols'] = [
    { wch: 34 },
    { wch: 36 },
    { wch: 14 },
    { wch: 18 },
    { wch: 16 },
    { wch: 18 },
    { wch: 30 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Template Import Akun');

  const instructionData = [
    ['PETUNJUK PENGISIAN TEMPLATE IMPORT AKUN SIM-PAUDNI BOYOLALI'],
    ['1. Nama Lengkap: WAJIB diisi dengan nama lembaga/instansi atau nama wilayah kecamatan (contoh: TK Negeri Pembina Boyolali, PAUD Permata Hati, Kecamatan Boyolali (TK)).'],
    ['2. Email: WAJIB diisi dengan format email yang valid dan belum terdaftar di sistem.'],
    ['3. Password: Opsional. Jika dikosongkan otomatis menjadi "123456". Jika diisi, minimal 6 karakter.'],
    ['4. Role: Wajib salah satu dari: "operator_sekolah", "admin_kecamatan", atau "admin_dinas".'],
    ['5. Kecamatan: WAJIB untuk role "admin_kecamatan" dan "operator_sekolah" (contoh: Boyolali, Banyudono, Ampel).'],
    ['6. Naungan / Kelompok (khusus admin_kecamatan): Isi "TK" (khusus TK) atau "KB, SPS, TPA" (gabungan KB, SPS, TPA).'],
    ['7. Nama Lembaga (khusus operator_sekolah): WAJIB diisi. Jika belum terdaftar di kecamatan tersebut, otomatis dibuatkan.'],
    ['8. Jenjang Lembaga (khusus operator_sekolah): Isi salah satu dari TK, PAUD, Posyandu, KB, SPS, atau TPA (default mengikuti nama lembaga / TK).'],
    ['9. Akun dengan email yang sudah ada atau duplikat dalam file akan otomatis dilewati tanpa memblokir baris valid lainnya.'],
  ];
  const wsPetunjuk = XLSX.utils.aoa_to_sheet(instructionData);
  wsPetunjuk['!cols'] = [{ wch: 96 }];
  XLSX.utils.book_append_sheet(wb, wsPetunjuk, 'Petunjuk Pengisian');

  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

export function generateUserImportCsvTemplate(): string {
  const escapeCsvCell = (val: string) => {
    const clean = String(val ?? '');
    if (clean.includes(',') || clean.includes('"') || clean.includes('\n')) {
      return `"${clean.replace(/"/g, '""')}"`;
    }
    return clean;
  };
  const lines = [USER_TEMPLATE_HEADERS, ...USER_TEMPLATE_SAMPLE_ROWS].map(
    (row) => row.map(escapeCsvCell).join(',')
  );
  return `\uFEFF${lines.join('\r\n')}`;
}

function parseUserRoleInput(
  raw: string,
  hasLembaga: boolean
): 'admin_dinas' | 'admin_kecamatan' | 'operator_sekolah' | null {
  const clean = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (!clean) {
    return hasLembaga ? 'operator_sekolah' : null;
  }
  if (clean === 'admin_dinas' || clean === 'admin' || clean === 'dinas') {
    return 'admin_dinas';
  }
  if (
    clean === 'admin_kecamatan' ||
    clean === 'kecamatan' ||
    clean === 'korwil' ||
    clean.includes('admin_kecamatan') ||
    clean.includes('korwil')
  ) {
    return 'admin_kecamatan';
  }
  if (
    clean === 'operator_sekolah' ||
    clean === 'operator' ||
    clean === 'sekolah' ||
    clean === 'lembaga' ||
    clean.includes('operator')
  ) {
    return 'operator_sekolah';
  }
  return null;
}

function parseUserNaunganInput(raw: string): {
  provided: boolean;
  scope: AdminKecamatanJenjangScope | null;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { provided: false, scope: null };

  const direct = normalizeAdminKecamatanScope(trimmed);
  if (direct) return { provided: true, scope: direct };

  const lower = trimmed.toLowerCase();
  if (/^(khusus\s*)?tk(\s*saja)?$/i.test(lower)) {
    return { provided: true, scope: 'tk' };
  }
  if (
    lower.includes('kb') ||
    lower.includes('sps') ||
    lower.includes('tpa') ||
    lower.includes('paud') ||
    lower.includes('posyandu') ||
    lower.includes('non tk') ||
    lower.includes('non-tk') ||
    lower.includes('gabungan')
  ) {
    return { provided: true, scope: 'kb_sps_tpa' };
  }

  return { provided: true, scope: null };
}

function isKnownLembagaJenjangInput(raw: string): boolean {
  const upper = raw.trim().toUpperCase();
  if (!upper) return true;
  return (
    upper === 'TK' ||
    upper === 'PAUD' ||
    upper === 'POSYANDU' ||
    upper === 'KB' ||
    upper.includes('KELOMPOK BERMAIN') ||
    upper === 'SPS' ||
    upper.includes('SATUAN PAUD') ||
    upper === 'TPA' ||
    upper.includes('PENITIPAN')
  );
}

function inferUserLembagaJenjang(jenjangRaw: string, lembagaNama: string): Jenjang {
  if (jenjangRaw.trim()) {
    return normalizeLembagaJenjang(jenjangRaw);
  }
  const upper = lembagaNama.trim().toUpperCase();
  if (upper.includes('POSYANDU')) return 'Posyandu';
  if (upper.includes('SPS')) return 'SPS';
  if (upper.includes('TPA')) return 'TPA';
  if (upper.includes('PAUD')) return 'PAUD';
  if (upper.startsWith('KB') || upper.includes('KELOMPOK BERMAIN')) return 'KB';
  return 'TK';
}

export function parseAndValidateUsersImport(
  buffer: ArrayBuffer,
  fileName = '',
  options?: { kecamatanList?: Kecamatan[] }
): {
  rows: ParsedUserImportRow[];
  totalRows: number;
  validRowsCount: number;
  invalidRowsCount: number;
} {
  const lowerFile = fileName.toLowerCase();
  let wb: XLSX.WorkBook;
  if (lowerFile.endsWith('.csv')) {
    const rawText = new TextDecoder('utf-8')
      .decode(new Uint8Array(buffer))
      .replace(/^\uFEFF/, '');
    const firstLine = rawText.split(/\r?\n/)[0] || '';
    const semicolonDelimiter =
      firstLine.includes(';') && !firstLine.includes(',');
    wb = XLSX.read(rawText, {
      type: 'string',
      FS: semicolonDelimiter ? ';' : ',',
    });
  } else {
    wb = XLSX.read(buffer, { type: 'array' });
  }

  const firstSheetName =
    wb.SheetNames.find((name) => !name.toLowerCase().includes('petunjuk')) ||
    wb.SheetNames[0];
  const ws = wb.Sheets[firstSheetName];
  const rawRows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(ws, {
    defval: '',
  });

  const kecList = options?.kecamatanList || [];
  const normalizeKecSlug = (val: string) =>
    val
      .toLowerCase()
      .replace(/^kecamatan\s+/i, '')
      .replace(/^kec\.?\s+/i, '')
      .replace(/[^a-z0-9]/g, '');
  const kecBySlug = new Map(
    kecList.map((k) => [normalizeKecSlug(k.nama), k])
  );

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const parsedRows: ParsedUserImportRow[] = [];
  const seenEmails = new Map<string, number>();

  rawRows.forEach((row, idx) => {
    const rowNumber = idx + 2;
    const keys = Object.keys(row);

    const findVal = (
      matchers: Array<(normalizedHeader: string) => boolean>
    ): string => {
      for (const matcher of matchers) {
        for (const k of keys) {
          const norm = k
            .toLowerCase()
            .replace(/[\s/_-]+/g, ' ')
            .trim();
          if (matcher(norm)) {
            return String(row[k] ?? '').trim();
          }
        }
      }
      return '';
    };

    const nama = findVal([
      (h) => h === 'nama lengkap' || h === 'nama akun' || h === 'nama pengguna',
      (h) => h === 'nama',
      (h) => h.includes('nama') && !h.includes('lembaga') && !h.includes('kecamatan'),
    ]);
    const emailRaw = findVal([(h) => h.includes('email') || h.includes('surel')]);
    const email = emailRaw.trim().toLowerCase();
    const passwordRaw = findVal([
      (h) => h.includes('password') || h.includes('kata sandi') || h.includes('sandi'),
    ]);
    const roleRaw = findVal([(h) => h.includes('role') || h.includes('peran')]);
    const kecamatanRaw = findVal([
      (h) => h.includes('kecamatan') || h === 'kec',
    ]);
    const naunganRaw = findVal([
      (h) =>
        h.includes('naungan') ||
        h.includes('kelompok') ||
        h.includes('scope') ||
        h.includes('cakupan'),
    ]);
    const lembagaNama = findVal([
      (h) => h === 'nama lembaga' || h === 'lembaga' || h === 'nama sekolah',
      (h) => (h.includes('lembaga') || h.includes('sekolah')) && !h.includes('jenjang'),
    ]);
    const jenjangRaw = findVal([
      (h) => h === 'jenjang lembaga' || h === 'jenjang sekolah',
      (h) => h === 'jenjang' || h.includes('jenjang'),
    ]);

    // Lewati baris kosong di bagian akhir file
    if (
      !nama &&
      !email &&
      !passwordRaw &&
      !roleRaw &&
      !kecamatanRaw &&
      !naunganRaw &&
      !lembagaNama &&
      !jenjangRaw
    ) {
      return;
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!nama) {
      errors.push('Nama lengkap wajib diisi');
    }

    if (!email) {
      errors.push('Email wajib diisi');
    } else if (!emailRegex.test(email)) {
      errors.push(`Format email "${emailRaw}" tidak valid`);
    }

    const isDefaultPassword = passwordRaw.trim().length === 0;
    const password = isDefaultPassword ? '123456' : passwordRaw.trim();
    if (!isDefaultPassword && password.length < 6) {
      errors.push('Password minimal 6 karakter');
    }

    const parsedRole = parseUserRoleInput(roleRaw, Boolean(lembagaNama));
    if (!parsedRole) {
      errors.push(
        roleRaw
          ? `Role "${roleRaw}" tidak dikenali (gunakan operator_sekolah, admin_kecamatan, atau admin_dinas)`
          : 'Role wajib diisi'
      );
    }
    const effectiveRole = parsedRole || 'operator_sekolah';

    const cleanKecInput = kecamatanRaw
      .replace(/^kecamatan\s+/i, '')
      .replace(/^kec\.?\s+/i, '')
      .trim();
    const matchedKec = cleanKecInput
      ? kecBySlug.get(normalizeKecSlug(cleanKecInput))
      : undefined;

    if (effectiveRole !== 'admin_dinas') {
      if (!cleanKecInput) {
        errors.push('Kecamatan wajib diisi');
      } else if (kecList.length > 0 && !matchedKec) {
        errors.push(`Kecamatan "${cleanKecInput}" tidak ditemukan`);
      }
    }

    let resolvedNaungan: AdminKecamatanJenjangScope | null = null;
    if (effectiveRole === 'admin_kecamatan') {
      const candidateNaungan = naunganRaw || jenjangRaw;
      const parsedNaungan = parseUserNaunganInput(candidateNaungan);
      if (parsedNaungan.provided && !parsedNaungan.scope) {
        errors.push(
          `Naungan "${candidateNaungan}" tidak valid (gunakan "TK" atau "KB, SPS, TPA")`
        );
      } else if (!parsedNaungan.provided) {
        warnings.push(
          'Naungan kosong — otomatis fallback semua jenjang kecamatan'
        );
      } else {
        resolvedNaungan = parsedNaungan.scope;
      }
    }

    if (effectiveRole === 'operator_sekolah') {
      if (!lembagaNama) {
        errors.push('Nama Lembaga wajib diisi untuk role operator_sekolah');
      }
      if (jenjangRaw.trim() && !isKnownLembagaJenjangInput(jenjangRaw)) {
        errors.push(
          `Jenjang Lembaga "${jenjangRaw}" tidak valid (gunakan: TK, PAUD, Posyandu, KB, SPS, atau TPA)`
        );
      }
    }

    if (email && emailRegex.test(email)) {
      if (seenEmails.has(email)) {
        warnings.push(
          `Duplikat email dengan baris ${seenEmails.get(email)} dalam file (otomatis dilewati)`
        );
      } else {
        seenEmails.set(email, rowNumber);
      }
    }

    parsedRows.push({
      rowNumber,
      nama,
      email,
      password,
      isDefaultPassword,
      role: effectiveRole,
      kecamatan_nama: matchedKec?.nama || cleanKecInput,
      kecamatan_id: matchedKec ? String(matchedKec.id) : null,
      naungan: resolvedNaungan,
      lembaga_nama: effectiveRole === 'operator_sekolah' ? lembagaNama : '',
      jenjang_lembaga: inferUserLembagaJenjang(jenjangRaw, lembagaNama),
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

export function generateUserImportErrorReport(
  failedRows: ParsedUserImportRow[]
): Uint8Array {
  const wb = XLSX.utils.book_new();
  const ws = createTitledWorksheet(
    'LAPORAN VALIDASI ERROR IMPORT AKUN PENGGUNA SIM-PAUDNI',
    ['Baris', 'Nama', 'Email', 'Role', 'Kecamatan', 'Naungan / Lembaga', 'Pesan Error'],
    failedRows.map((r) => [
      r.rowNumber,
      r.nama,
      r.email,
      r.role,
      r.kecamatan_nama || '-',
      r.role === 'admin_kecamatan'
        ? r.naungan || '-'
        : r.lembaga_nama || '-',
      r.errors.join('; '),
    ]),
    [10, 28, 32, 18, 18, 28, 48]
  );
  XLSX.utils.book_append_sheet(wb, ws, 'Laporan Error Import Akun');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}