'use client';

import {
  Kecamatan,
  Lembaga,
  Siswa,
  PTK,
  UploadLog,
  ActivityLog,
  UserProfile,
  ParsedExcelRow,
  ParsedLembagaExcelRow,
  ParsedKecamatanExcelRow,
  BulkImportResult,
  normalizeRole,
  normalizeAdminKecamatanScope,
  isJenjangAllowedForScope,
} from './types';
import {
  normalizeOptionalNuptk,
  normalizeOptionalText,
  type ParsedPTKExcelRow,
} from './excel';
import { isSupabaseConfigured, createClient } from './supabase/client';

export const INITIAL_KECAMATAN: Kecamatan[] = [
  { id: 'kec-ampel', nama: 'Ampel' },
  { id: 'kec-andong', nama: 'Andong' },
  { id: 'kec-banyudono', nama: 'Banyudono' },
  { id: 'kec-boyolali', nama: 'Boyolali' },
  { id: 'kec-cepogo', nama: 'Cepogo' },
  { id: 'kec-gladagsari', nama: 'Gladagsari' },
  { id: 'kec-juwangi', nama: 'Juwangi' },
  { id: 'kec-karanggede', nama: 'Karanggede' },
  { id: 'kec-kemusu', nama: 'Kemusu' },
  { id: 'kec-klego', nama: 'Klego' },
  { id: 'kec-mojosongo', nama: 'Mojosongo' },
  { id: 'kec-musuk', nama: 'Musuk' },
  { id: 'kec-ngemplak', nama: 'Ngemplak' },
  { id: 'kec-nogosari', nama: 'Nogosari' },
  { id: 'kec-sambi', nama: 'Sambi' },
  { id: 'kec-sawit', nama: 'Sawit' },
  { id: 'kec-selo', nama: 'Selo' },
  { id: 'kec-simo', nama: 'Simo' },
  { id: 'kec-tamansari', nama: 'Tamansari' },
  { id: 'kec-teras', nama: 'Teras' },
  { id: 'kec-wonosamodro', nama: 'Wonosamodro' },
  { id: 'kec-wonosegoro', nama: 'Wonosegoro' },
];

export const INITIAL_LEMBAGA: Lembaga[] = [
  {
    id: 'lem-1',
    nama: 'TK Negeri Pembina Boyolali',
    npsn: '20338901',
    jenjang: 'TK',
    kecamatan_id: 'kec-boyolali',
    kecamatan_nama: 'Boyolali',
    desa: 'Siswodipuran',
    alamat: 'Jl. Pandanaran No. 45',
    status: 'Negeri',
    kontak: '0276-321456',
    aktif: true,
    total_siswa: 4,
    last_upload: '2026-11-20T08:30:00Z',
  },
  {
    id: 'lem-2',
    nama: 'KB Permata Hati Mojosongo',
    npsn: '69921002',
    jenjang: 'KB',
    kecamatan_id: 'kec-mojosongo',
    kecamatan_nama: 'Mojosongo',
    desa: 'Kemiri',
    alamat: 'Dusun Kemiri RT 02/03',
    status: 'Swasta',
    kontak: '081234567890',
    aktif: true,
    total_siswa: 2,
    last_upload: '2026-11-21T09:15:00Z',
  },
  {
    id: 'lem-3',
    nama: 'SPS Melati I Banyudono',
    npsn: null,
    jenjang: 'SPS',
    kecamatan_id: 'kec-banyudono',
    kecamatan_nama: 'Banyudono',
    desa: 'Dukuh',
    alamat: 'Balai Desa Dukuh RT 01/01',
    status: 'Swasta',
    kontak: '085712348899',
    aktif: true,
    total_siswa: 1,
    last_upload: null,
  },
  {
    id: 'lem-4',
    nama: 'TK Aisyiyah BA Ngemplak',
    npsn: '20339012',
    jenjang: 'TK',
    kecamatan_id: 'kec-ngemplak',
    kecamatan_nama: 'Ngemplak',
    desa: 'Gagaksipat',
    alamat: 'Jl. Bandara Adi Soemarmo No. 12',
    status: 'Swasta',
    kontak: '0271-789012',
    aktif: true,
    total_siswa: 0,
    last_upload: '2026-11-19T10:00:00Z',
  },
];

export const INITIAL_SISWA: Siswa[] = [
  {
    id: 'sis-1',
    nisn: '3180012345',
    nama: 'Ahmad Fauzi',
    tanggal_lahir: '2019-05-15',
    alamat: 'Dusun Kemiri RT 01/02',
    nama_ayah: 'Bambang Sugianto',
    nama_ibu: 'Siti Aminah',
    lembaga_id: 'lem-1',
    lembaga_nama: 'TK Negeri Pembina Boyolali',
    jenjang: 'TK',
    kecamatan_id: 'kec-boyolali',
    kecamatan_nama: 'Boyolali',
    created_at: '2026-11-20T08:30:00Z',
    updated_at: '2026-11-20T08:30:00Z',
  },
  {
    id: 'sis-2',
    nisn: '3180054321',
    nama: 'Siti Rahmawati',
    tanggal_lahir: '2019-08-20',
    alamat: 'Jl. Pandanaran No. 12, RT 02/01',
    nama_ayah: 'Mulyono',
    nama_ibu: 'Sri Wahyuni',
    lembaga_id: 'lem-1',
    lembaga_nama: 'TK Negeri Pembina Boyolali',
    jenjang: 'TK',
    kecamatan_id: 'kec-boyolali',
    kecamatan_nama: 'Boyolali',
    created_at: '2026-11-20T08:30:00Z',
    updated_at: '2026-11-20T08:30:00Z',
  },
  {
    id: 'sis-3',
    nisn: null,
    nama: 'Rizky Pratama',
    tanggal_lahir: '2019-12-05',
    alamat: 'Dusun Karanggeneng RT 04/02',
    nama_ayah: 'Hendra Setiawan',
    nama_ibu: 'Dewi Lestari',
    lembaga_id: 'lem-1',
    lembaga_nama: 'TK Negeri Pembina Boyolali',
    jenjang: 'TK',
    kecamatan_id: 'kec-boyolali',
    kecamatan_nama: 'Boyolali',
    created_at: '2026-11-20T08:30:00Z',
    updated_at: '2026-11-20T08:30:00Z',
  },
  {
    id: 'sis-4',
    nisn: '3190033445',
    nama: 'Bagas Aditya',
    tanggal_lahir: '2020-03-10',
    alamat: 'Jl. Merbabu No. 8',
    nama_ayah: 'Eko Purnomo',
    nama_ibu: 'Wulan Dari',
    lembaga_id: 'lem-1',
    lembaga_nama: 'TK Negeri Pembina Boyolali',
    jenjang: 'TK',
    kecamatan_id: 'kec-boyolali',
    kecamatan_nama: 'Boyolali',
    created_at: '2026-11-20T08:30:00Z',
    updated_at: '2026-11-20T08:30:00Z',
  },
  {
    id: 'sis-5',
    nisn: null,
    nama: 'Nurfadilah Putri',
    tanggal_lahir: '2020-11-20',
    alamat: 'Dusun Mulyorejo RT 03/01',
    nama_ayah: 'Agus Wahyudi',
    nama_ibu: 'Tri Handayani',
    lembaga_id: 'lem-2',
    lembaga_nama: 'KB Permata Hati Mojosongo',
    jenjang: 'KB',
    kecamatan_id: 'kec-mojosongo',
    kecamatan_nama: 'Mojosongo',
    created_at: '2026-11-21T09:15:00Z',
    updated_at: '2026-11-21T09:15:00Z',
  },
  {
    id: 'sis-6',
    nisn: null,
    nama: 'Alif Fajar Ramadhan',
    tanggal_lahir: '2021-04-14',
    alamat: 'Dusun Kemiri RT 01/01',
    nama_ayah: 'Dwi Prasetyo',
    nama_ibu: 'Kartika Sari',
    lembaga_id: 'lem-2',
    lembaga_nama: 'KB Permata Hati Mojosongo',
    jenjang: 'KB',
    kecamatan_id: 'kec-mojosongo',
    kecamatan_nama: 'Mojosongo',
    created_at: '2026-11-21T09:15:00Z',
    updated_at: '2026-11-21T09:15:00Z',
  },
  {
    id: 'sis-7',
    nisn: null,
    nama: 'Muhammad Bilal',
    tanggal_lahir: '2022-06-25',
    alamat: 'Dusun Dukuh RT 01/01',
    nama_ayah: 'Suryanto',
    nama_ibu: 'Marwah',
    lembaga_id: 'lem-3',
    lembaga_nama: 'SPS Melati I Banyudono',
    jenjang: 'SPS',
    kecamatan_id: 'kec-banyudono',
    kecamatan_nama: 'Banyudono',
    created_at: '2026-11-18T11:00:00Z',
    updated_at: '2026-11-18T11:00:00Z',
  },
];

export const INITIAL_PTK: PTK[] = [
  {
    id: 'ptk-1',
    nama: 'Dra. Sri Hartini, M.Pd.',
    nuptk: '1234567890123456',
    jabatan: 'Kepala Sekolah',
    alamat: 'Jl. Merapi No. 14, Siswodipuran, Boyolali',
    no_whatsapp: '081226001122',
    lembaga_id: 'lem-1',
    lembaga_nama: 'TK Negeri Pembina Boyolali',
    jenjang: 'TK',
    kecamatan_id: 'kec-boyolali',
    kecamatan_nama: 'Boyolali',
    created_at: '2026-11-20T08:00:00Z',
    updated_at: '2026-11-20T08:00:00Z',
  },
];

export const DEMO_PROFILES: Record<string, UserProfile> = {
  admin: {
    id: 'usr-admin',
    email: 'admin.dinas@boyolali.go.id',
    nama: 'Admin Dinas PAUDNI',
    role: 'admin_dinas',
    kecamatan_id: null,
    kecamatan_nama: null,
    lembaga_id: null,
    lembaga_nama: null,
  },
  kecamatan: {
    id: 'usr-kec-boyolali',
    email: 'korwil.boyolali@boyolali.go.id',
    nama: 'Petugas Korwil Kec. Boyolali',
    role: 'admin_kecamatan',
    kecamatan_id: 'kec-boyolali',
    kecamatan_nama: 'Boyolali',
    lembaga_id: null,
    lembaga_nama: null,
  },
  lembaga: {
    id: 'usr-lem-1',
    email: 'tk.pembina@boyolali.go.id',
    nama: 'Operator TK Negeri Pembina',
    role: 'operator_sekolah',
    kecamatan_id: 'kec-boyolali',
    kecamatan_nama: 'Boyolali',
    lembaga_id: 'lem-1',
    lembaga_nama: 'TK Negeri Pembina Boyolali',
  },
};

export function getKecamatanProfiles(): Record<string, UserProfile> {
  const map: Record<string, UserProfile> = {};
  INITIAL_KECAMATAN.forEach((kec) => {
    const slug = kec.nama.toLowerCase().replace(/\s+/g, '');
    const emailTk = `korwil.tk.${slug}@boyolali.go.id`;
    map[emailTk] = {
      id: `usr-${kec.id}-tk`,
      email: emailTk,
      nama: `Admin Kecamatan ${kec.nama} (TK)`,
      role: 'admin_kecamatan',
      kecamatan_id: kec.id,
      kecamatan_nama: kec.nama,
      lembaga_id: null,
      lembaga_nama: null,
      jenjang_scope: 'tk',
    };

    const emailPaud = `korwil.paud.${slug}@boyolali.go.id`;
    map[emailPaud] = {
      id: `usr-${kec.id}-paud`,
      email: emailPaud,
      nama: `Admin Kecamatan ${kec.nama} (KB, SPS, TPA)`,
      role: 'admin_kecamatan',
      kecamatan_id: kec.id,
      kecamatan_nama: kec.nama,
      lembaga_id: null,
      lembaga_nama: null,
      jenjang_scope: 'kb_sps_tpa',
    };

    // Pertahankan email korwil lama sebagai fallback kompatibilitas akun lama
    const emailLegacy = `korwil.${slug}@boyolali.go.id`;
    map[emailLegacy] = {
      id: `usr-${kec.id}`,
      email: emailLegacy,
      nama: `Admin Kecamatan ${kec.nama}`,
      role: 'admin_kecamatan',
      kecamatan_id: kec.id,
      kecamatan_nama: kec.nama,
      lembaga_id: null,
      lembaga_nama: null,
      jenjang_scope: null,
    };
  });
  return map;
}

function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const item = localStorage.getItem(`boyolali_${key}`);
    return item ? JSON.parse(item) : fallback;
  } catch {
    return fallback;
  }
}

function saveToStorage<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`boyolali_${key}`, JSON.stringify(data));
  } catch (e) {
    console.error('Storage error', e);
  }
}

function isUuid(val?: string | null): boolean {
  if (!val) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(val).trim()
  );
}

function isNamaAyahNotNullViolation(
  err?: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  const msg = String(err.message || '').toLowerCase();
  return (
    err.code === '23502' ||
    (msg.includes('nama_ayah') && msg.includes('null'))
  );
}

function inferJenjangFromSchoolName(
  nama: string
): 'TK' | 'PAUD' | 'Posyandu' {
  const upper = (nama || '').toUpperCase();
  if (
    upper.includes('KB ') ||
    upper.startsWith('KB') ||
    upper.includes('KELOMPOK BERMAIN') ||
    upper.includes('PAUD') ||
    upper.includes('TPA') ||
    upper.includes('PENITIPAN')
  ) {
    return 'PAUD';
  }
  if (upper.includes('SPS') || upper.includes('POSYANDU')) {
    return 'Posyandu';
  }
  return 'TK';
}

function inferSchoolNameForOperator(
  user: UserProfile,
  kecList: Kecamatan[]
): string {
  const explicit = (user.lembaga_nama || '').trim();
  if (explicit) return explicit;

  const accountName = (user.nama || '').trim();
  const email = (user.email || '').trim().toLowerCase();

  if (email.includes('suroteleng')) return 'TK Pertiwi Suroteleng 2';
  if (
    email.includes('tknegeripembinaampel') ||
    (email.includes('ampel') && accountName.toLowerCase().includes('pembina'))
  ) {
    return 'TK Negeri Pembina Ampel';
  }

  if (accountName && !accountName.includes('@')) {
    const stripped = accountName.replace(/^operator\s+/i, '').trim();
    const upperStripped = stripped.toUpperCase();
    const hasSchoolKeyword =
      upperStripped.includes('TK') ||
      upperStripped.includes('KB') ||
      upperStripped.includes('PAUD') ||
      upperStripped.includes('SPS') ||
      upperStripped.includes('TPA') ||
      upperStripped.includes('POSYANDU') ||
      upperStripped.includes('PERTIWI') ||
      upperStripped.includes('AISY') ||
      upperStripped.includes('PEMBINA') ||
      upperStripped.includes('MELATI') ||
      upperStripped.includes('RA ');

    if (hasSchoolKeyword) {
      return stripped;
    }

    const kecOnlyMatch = kecList.find(
      (k) => normalizeKecamatanSlug(k.nama) === normalizeKecamatanSlug(stripped)
    );
    if (kecOnlyMatch) {
      return `TK Negeri Pembina ${kecOnlyMatch.nama}`;
    }

    if (stripped.length >= 3) {
      return stripped;
    }
  }

  if (email) {
    const localPart = email.split('@')[0] || '';
    if (localPart.includes('suroteleng')) return 'TK Pertiwi Suroteleng 2';
    const kecFromEmail = kecList.find((k) =>
      localPart.includes(normalizeKecamatanSlug(k.nama))
    );
    if (kecFromEmail) {
      return `TK Negeri Pembina ${kecFromEmail.nama}`;
    }
  }

  return '';
}

function normalizeKecamatanSlug(val?: string | null): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/^kec\.?\s*/i, '')
    .replace(/^kecamatan\s+/i, '')
    .replace(/^kec-/i, '')
    .replace(/[^a-z0-9]/g, '');
}

function mapSupabaseLembagaRow(
  row: any,
  fallbackKecNama?: string
): Lembaga {
  return {
    id: String(row.id),
    nama: String(row.nama || ''),
    npsn: row.npsn ?? null,
    jenjang: row.jenjang || 'TK',
    kecamatan_id: row.kecamatan_id ? String(row.kecamatan_id) : '',
    kecamatan_nama:
      row.kecamatan?.nama || row.kecamatan_nama || fallbackKecNama || '',
    desa: row.desa || '',
    alamat: row.alamat || '',
    status: row.status === 'Negeri' ? 'Negeri' : 'Swasta',
    kontak: row.kontak ?? null,
    aktif: row.aktif !== undefined ? Boolean(row.aktif) : true,
    created_at: row.created_at,
    updated_at: row.updated_at,
    total_siswa: Number(row.total_siswa ?? 0),
    last_upload: row.last_upload ?? null,
  };
}

const STATIC_DEMO_LEMBAGA_IDS = new Set(['lem-1', 'lem-2', 'lem-3', 'lem-4']);
const STATIC_DEMO_SISWA_IDS = new Set([
  'sis-1',
  'sis-2',
  'sis-3',
  'sis-4',
  'sis-5',
  'sis-6',
  'sis-7',
]);
const STATIC_DEMO_PTK_IDS = new Set(['ptk-1', 'ptk-2']);

function upsertLembagaInLocalCache(
  item: Lembaga,
  staleIdsToRemove: string[] = []
): void {
  const fallback = isSupabaseConfigured() ? [] : INITIAL_LEMBAGA;
  const list = loadFromStorage<Lembaga[]>('lembaga', fallback);
  const removeSet = new Set(
    staleIdsToRemove.map((id) => String(id)).filter(Boolean)
  );
  const filtered = list.filter(
    (l) => !removeSet.has(String(l.id)) && String(l.id) !== String(item.id)
  );
  filtered.unshift(item);
  saveToStorage('lembaga', filtered);
}

async function fetchAllTableRows(
  supabase: ReturnType<typeof createClient>,
  table: string,
  selectClause: string,
  orderCol: string,
  ascending: boolean
): Promise<{ data: any[]; error: any }> {
  const pageSize = 1000;
  let from = 0;
  const allRows: any[] = [];

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(selectClause)
      .order(orderCol, { ascending })
      .range(from, from + pageSize - 1);

    if (error) {
      return { data: [], error };
    }
    const batch = Array.isArray(data) ? data : [];
    allRows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return { data: allRows, error: null };
}

export class AppDataStore {
  private static syncInFlight: Promise<void> | null = null;
  private static hasMigratedLocal = false;
  private static ensureOperatorInFlight = new Map<string, Promise<UserProfile>>();
  private static addLembagaInFlight = new Map<string, Promise<Lembaga>>();

  private static purgeStaticDemoCacheIfSupabase(): void {
    if (!isSupabaseConfigured() || typeof window === 'undefined') return;

    const kec = loadFromStorage<Kecamatan[]>('kecamatan', []);
    if (Array.isArray(kec) && kec.some((k) => !isUuid(String(k.id)))) {
      saveToStorage(
        'kecamatan',
        kec.filter((k) => isUuid(String(k.id)))
      );
    }

    const lem = loadFromStorage<Lembaga[]>('lembaga', []);
    if (
      Array.isArray(lem) &&
      lem.some((l) => STATIC_DEMO_LEMBAGA_IDS.has(String(l.id)))
    ) {
      saveToStorage(
        'lembaga',
        lem.filter((l) => !STATIC_DEMO_LEMBAGA_IDS.has(String(l.id)))
      );
    }

    const sis = loadFromStorage<Siswa[]>('siswa', []);
    if (
      Array.isArray(sis) &&
      sis.some((s) => STATIC_DEMO_SISWA_IDS.has(String(s.id)))
    ) {
      saveToStorage(
        'siswa',
        sis.filter((s) => !STATIC_DEMO_SISWA_IDS.has(String(s.id)))
      );
    }

    const ptk = loadFromStorage<PTK[]>('ptk', []);
    if (
      Array.isArray(ptk) &&
      ptk.some((p) => STATIC_DEMO_PTK_IDS.has(String(p.id)))
    ) {
      saveToStorage(
        'ptk',
        ptk.filter((p) => !STATIC_DEMO_PTK_IDS.has(String(p.id)))
      );
    }
  }

  static getCurrentUser(): UserProfile {
    return loadFromStorage<UserProfile>('current_user', DEMO_PROFILES.admin);
  }

  static async setCurrentUser(
    user: UserProfile,
    logLogin = false
  ): Promise<void> {
    saveToStorage('current_user', user);
    if (logLogin) {
      await this.addActivityLog(
        'LOGIN',
        `User ${user.nama} (${user.role}) masuk ke aplikasi`,
        user
      );
    }
  }

  /**
   * Memastikan akun (khususnya operator_sekolah yang lembaga_id/kecamatan_id awalnya null)
   * tertaut dengan lembaga & kecamatan ber-UUID valid di Supabase dan tersinkron ke tabel profiles.
   */
  static async ensureOperatorLembaga(
    user: UserProfile
  ): Promise<UserProfile> {
    const key = String(user.id || user.email || 'anon').trim().toLowerCase();
    const existingFlight = this.ensureOperatorInFlight.get(key);
    if (existingFlight) {
      return await existingFlight;
    }

    const promise = (async () => {
      const role = normalizeRole(user.role);

      if (role === 'admin_kecamatan') {
        try {
          const resolvedKec = await this.resolveKecamatan(
            user.kecamatan_id,
            user.kecamatan_nama,
            `${user.nama || ''} ${user.email || ''}`
          );
          const nextUser: UserProfile = {
            ...user,
            kecamatan_id: resolvedKec.id,
            kecamatan_nama: resolvedKec.nama,
            lembaga_id: null,
            lembaga_nama: null,
            jenjang_scope: normalizeAdminKecamatanScope(user.jenjang_scope),
          };
          if (
            isSupabaseConfigured() &&
            isUuid(nextUser.id) &&
            (!user.kecamatan_id || !isUuid(user.kecamatan_id))
          ) {
            const supabase = createClient();
            await supabase
              .from('profiles')
              .update({
                email: nextUser.email || null,
                kecamatan_id: resolvedKec.id,
                updated_at: new Date().toISOString(),
              })
              .eq('id', nextUser.id);
          }
          saveToStorage('current_user', nextUser);
          return nextUser;
        } catch {
          return user;
        }
      }

      if (role !== 'operator_sekolah') {
        return user;
      }

      try {
        // Pastikan daftar kecamatan UUID sudah dimuat
        await this.resolveKecamatan(null, null, null).catch(() => null);
        const kecList = this.getKecamatan();
        const hintText = `${user.lembaga_nama || ''} ${user.nama || ''} ${user.email || ''}`;

        let resolvedKec: Kecamatan;
        try {
          resolvedKec = await this.resolveKecamatan(
            user.kecamatan_id,
            user.kecamatan_nama,
            hintText
          );
        } catch {
          resolvedKec = await this.resolveKecamatan(null, null, hintText);
        }

        const candidateName = inferSchoolNameForOperator(user, kecList);
        let matchedLembaga: Lembaga | undefined;

        if (user.lembaga_id && isUuid(user.lembaga_id)) {
          matchedLembaga = this.getLembagaById(user.lembaga_id);
          if (!matchedLembaga && isSupabaseConfigured()) {
            const supabase = createClient();
            const { data: sbLem } = await supabase
              .from('lembaga')
              .select('*, kecamatan:kecamatan_id (nama)')
              .eq('id', user.lembaga_id)
              .maybeSingle();
            if (sbLem) {
              matchedLembaga = mapSupabaseLembagaRow(sbLem, resolvedKec.nama);
              upsertLembagaInLocalCache(matchedLembaga);
            }
          }
        }

        if (!matchedLembaga && candidateName) {
          matchedLembaga = await this.addLembaga({
            id: user.lembaga_id && isUuid(user.lembaga_id) ? user.lembaga_id : undefined,
            nama: candidateName,
            kecamatan_id: resolvedKec.id,
            kecamatan_nama: resolvedKec.nama,
            jenjang: inferJenjangFromSchoolName(candidateName),
          });
        }

        const nextUser: UserProfile = {
          ...user,
          kecamatan_id:
            matchedLembaga?.kecamatan_id || resolvedKec.id || user.kecamatan_id || null,
          kecamatan_nama:
            matchedLembaga?.kecamatan_nama ||
            resolvedKec.nama ||
            user.kecamatan_nama ||
            null,
          lembaga_id: matchedLembaga?.id || user.lembaga_id || null,
          lembaga_nama:
            matchedLembaga?.nama || user.lembaga_nama || candidateName || null,
        };

        const needsProfileSync =
          !user.lembaga_id ||
          !isUuid(user.lembaga_id) ||
          !user.kecamatan_id ||
          !isUuid(user.kecamatan_id) ||
          String(user.lembaga_id || '') !== String(nextUser.lembaga_id || '') ||
          String(user.kecamatan_id || '') !== String(nextUser.kecamatan_id || '') ||
          (user.lembaga_nama || '').trim() !== (nextUser.lembaga_nama || '').trim();

        if (isSupabaseConfigured() && isUuid(nextUser.id) && needsProfileSync) {
          const supabase = createClient();
          const profilePatch: Record<string, any> = {
            updated_at: new Date().toISOString(),
          };
          if (nextUser.email) {
            profilePatch.email = nextUser.email;
          }
          if (isUuid(nextUser.kecamatan_id)) {
            profilePatch.kecamatan_id = nextUser.kecamatan_id;
          }
          if (isUuid(nextUser.lembaga_id)) {
            profilePatch.lembaga_id = nextUser.lembaga_id;
          }

          if (profilePatch.kecamatan_id || profilePatch.lembaga_id) {
            try {
              await supabase
                .from('profiles')
                .upsert({
                  id: nextUser.id,
                  email: nextUser.email || null,
                  nama: nextUser.nama,
                  role: nextUser.role,
                  kecamatan_id: isUuid(nextUser.kecamatan_id)
                    ? nextUser.kecamatan_id
                    : null,
                  lembaga_id: isUuid(nextUser.lembaga_id)
                    ? nextUser.lembaga_id
                    : null,
                  updated_at: profilePatch.updated_at,
                });
            } catch {
              // abaikan jika gagal update profil
            }

            try {
              const { data: authData } = await supabase.auth.getUser();
              if (authData?.user?.id === nextUser.id) {
                await supabase.auth.updateUser({
                  data: {
                    nama: nextUser.nama,
                    role: nextUser.role,
                    kecamatan_id: nextUser.kecamatan_id,
                    kecamatan_nama: nextUser.kecamatan_nama,
                    lembaga_id: nextUser.lembaga_id,
                    lembaga_nama: nextUser.lembaga_nama,
                  },
                });
              }
            } catch {
              // abaikan jika gagal update metadata auth
            }
          }
        }

        saveToStorage('current_user', nextUser);
        return nextUser;
      } catch (e) {
        console.warn('ensureOperatorLembaga warning:', e);
        return user;
      }
    })().finally(() => {
      this.ensureOperatorInFlight.delete(key);
    });

    this.ensureOperatorInFlight.set(key, promise);
    return await promise;
  }

  private static async syncLembagaStatsInSupabase(
    supabase: ReturnType<typeof createClient>,
    lembagaId: string,
    lastUploadIso?: string | null
  ): Promise<void> {
    if (!isUuid(lembagaId)) return;
    try {
      const { count } = await supabase
        .from('siswa')
        .select('id', { count: 'exact', head: true })
        .eq('lembaga_id', lembagaId);

      const updatePayload: Record<string, any> = {
        total_siswa: Number(count ?? 0),
        updated_at: new Date().toISOString(),
      };
      if (lastUploadIso) {
        updatePayload.last_upload = lastUploadIso;
      }

      await supabase.from('lembaga').update(updatePayload).eq('id', lembagaId);
    } catch (e) {
      console.warn('syncLembagaStatsInSupabase warning:', e);
    }
  }

  /**
   * Memigrasikan data lokal non-UUID (lem-..., sis-..., ptk-..., up-...) yang dibuat
   * oleh pengguna sebelum terhubung penuh ke Supabase tanpa menduplikasi data demo atau eksisting.
   */
  static async migrateLocalDataToSupabase(): Promise<{
    migratedLembaga: number;
    migratedSiswa: number;
    migratedPtk: number;
    migratedUploads: number;
  }> {
    const summary = {
      migratedLembaga: 0,
      migratedSiswa: 0,
      migratedPtk: 0,
      migratedUploads: 0,
    };

    if (typeof window === 'undefined' || !isSupabaseConfigured()) {
      return summary;
    }

    try {
      const supabase = createClient();

      const localLembaga = loadFromStorage<Lembaga[]>('lembaga', []);
      const localSiswa = loadFromStorage<Siswa[]>('siswa', []);
      const localPtk = loadFromStorage<PTK[]>('ptk', []);
      const localUploads = loadFromStorage<UploadLog[]>('upload_logs', []);

      const unsyncedLembaga = localLembaga.filter((l) => {
        const lid = String(l.id || '');
        return lid && !isUuid(lid) && !STATIC_DEMO_LEMBAGA_IDS.has(lid);
      });
      const unsyncedSiswa = localSiswa.filter((s) => {
        const sid = String(s.id || '');
        return sid && !isUuid(sid) && !STATIC_DEMO_SISWA_IDS.has(sid);
      });
      const unsyncedPtk = localPtk.filter((p) => {
        const pid = String(p.id || '');
        return pid && !isUuid(pid) && !STATIC_DEMO_PTK_IDS.has(pid);
      });
      const unsyncedUploads = localUploads.filter((u) => {
        const uid = String(u.id || '');
        return uid && !isUuid(uid);
      });

      if (
        unsyncedLembaga.length === 0 &&
        unsyncedSiswa.length === 0 &&
        unsyncedPtk.length === 0 &&
        unsyncedUploads.length === 0
      ) {
        return summary;
      }

      const { data: existingSbLembaga, error: sbLemErr } = await fetchAllTableRows(
        supabase,
        'lembaga',
        '*, kecamatan:kecamatan_id (nama)',
        'nama',
        true
      );
      if (sbLemErr) {
        return summary;
      }

      const oldToNewLembagaId = new Map<string, string>();
      const sbLembagaByKecAndName = new Map<string, any>();
      const sbLembagaByName = new Map<string, any>();

      for (const l of existingSbLembaga) {
        const idStr = String(l.id);
        const nameKey = String(l.nama || '').trim().toLowerCase();
        const kecKey = String(l.kecamatan_id || '');
        oldToNewLembagaId.set(idStr, idStr);
        if (nameKey) {
          sbLembagaByKecAndName.set(`${kecKey}::${nameKey}`, l);
          if (!sbLembagaByName.has(nameKey)) {
            sbLembagaByName.set(nameKey, l);
          }
        }
      }

      // 1. Migrasi lembaga lokal non-UUID
      for (const item of unsyncedLembaga) {
        const cleanNama = String(item.nama || '').trim();
        if (!cleanNama) continue;

        let resolvedKec: Kecamatan | null = null;
        try {
          resolvedKec = await this.resolveKecamatan(
            item.kecamatan_id,
            item.kecamatan_nama,
            cleanNama
          );
        } catch {
          resolvedKec = await this.resolveKecamatan(null, null, cleanNama).catch(
            () => null
          );
        }
        if (!resolvedKec || !isUuid(resolvedKec.id)) continue;

        const nameKey = cleanNama.toLowerCase();
        const exactMatch = sbLembagaByKecAndName.get(
          `${resolvedKec.id}::${nameKey}`
        );
        if (exactMatch?.id) {
          oldToNewLembagaId.set(String(item.id), String(exactMatch.id));
          continue;
        }

        const { data: insertedLem, error: insLemErr } = await supabase
          .from('lembaga')
          .insert({
            nama: cleanNama,
            npsn: item.npsn || null,
            jenjang: item.jenjang || 'TK',
            kecamatan_id: resolvedKec.id,
            desa: item.desa || '-',
            alamat: item.alamat || '-',
            status: item.status === 'Negeri' ? 'Negeri' : 'Swasta',
            kontak: item.kontak || null,
            aktif: item.aktif !== undefined ? Boolean(item.aktif) : true,
          })
          .select('*, kecamatan:kecamatan_id (nama)')
          .single();

        if (!insLemErr && insertedLem?.id) {
          const newId = String(insertedLem.id);
          oldToNewLembagaId.set(String(item.id), newId);
          sbLembagaByKecAndName.set(`${resolvedKec.id}::${nameKey}`, insertedLem);
          if (!sbLembagaByName.has(nameKey)) {
            sbLembagaByName.set(nameKey, insertedLem);
          }
          summary.migratedLembaga += 1;
        }
      }

      const resolveTargetLembagaId = async (
        lemId?: string | null,
        lemNama?: string | null,
        kecId?: string | null,
        kecNama?: string | null
      ): Promise<string | null> => {
        if (lemId && oldToNewLembagaId.has(String(lemId))) {
          return oldToNewLembagaId.get(String(lemId)) || null;
        }
        if (lemId && isUuid(lemId)) return String(lemId);

        const cleanName = String(lemNama || '').trim();
        if (cleanName) {
          const matchedGlobal = sbLembagaByName.get(cleanName.toLowerCase());
          if (matchedGlobal?.id) {
            if (lemId) oldToNewLembagaId.set(String(lemId), String(matchedGlobal.id));
            return String(matchedGlobal.id);
          }

          try {
            const ensured = await this.addLembaga({
              nama: cleanName,
              kecamatan_id: kecId || null,
              kecamatan_nama: kecNama || null,
            });
            if (ensured?.id && isUuid(ensured.id)) {
              if (lemId) oldToNewLembagaId.set(String(lemId), ensured.id);
              sbLembagaByName.set(cleanName.toLowerCase(), ensured);
              return ensured.id;
            }
          } catch {
            return null;
          }
        }
        return null;
      };

      const affectedLembagaIds = new Set<string>();

      // 2. Migrasi siswa lokal non-UUID dengan deduplikasi
      if (unsyncedSiswa.length > 0) {
        const { data: existingSbSiswa } = await fetchAllTableRows(
          supabase,
          'siswa',
          'id, lembaga_id, nisn, nama, tanggal_lahir',
          'created_at',
          false
        );

        const existingKeys = new Set<string>();
        for (const row of existingSbSiswa) {
          const lid = String(row.lembaga_id || '');
          if (row.nisn) existingKeys.add(`${lid}::nisn::${String(row.nisn).trim()}`);
          existingKeys.add(
            `${lid}::name::${String(row.nama || '').trim().toLowerCase()}::${String(row.tanggal_lahir || '')}`
          );
        }

        const siswaToInsert: any[] = [];
        for (const s of unsyncedSiswa) {
          const targetLemId = await resolveTargetLembagaId(
            s.lembaga_id,
            s.lembaga_nama,
            s.kecamatan_id,
            s.kecamatan_nama
          );
          if (!targetLemId || !isUuid(targetLemId)) continue;

          const cleanNisn = s.nisn ? String(s.nisn).trim() : '';
          const cleanNama = String(s.nama || '').trim();
          const cleanTgl = String(s.tanggal_lahir || '').trim();
          if (!cleanNama || !cleanTgl) continue;

          const keyNisn = cleanNisn ? `${targetLemId}::nisn::${cleanNisn}` : '';
          const keyName = `${targetLemId}::name::${cleanNama.toLowerCase()}::${cleanTgl}`;

          if ((keyNisn && existingKeys.has(keyNisn)) || existingKeys.has(keyName)) {
            continue;
          }

          if (keyNisn) existingKeys.add(keyNisn);
          existingKeys.add(keyName);
          affectedLembagaIds.add(targetLemId);

          siswaToInsert.push({
            nisn: cleanNisn || null,
            nama: cleanNama,
            tanggal_lahir: cleanTgl,
            alamat: String(s.alamat || '-').trim(),
            nama_ayah: normalizeOptionalText(s.nama_ayah) || null,
            nama_ibu: normalizeOptionalText(s.nama_ibu) || '-',
            lembaga_id: targetLemId,
          });
        }

        for (let i = 0; i < siswaToInsert.length; i += 200) {
          const chunk = siswaToInsert.slice(i, i + 200);
          let { error: insSisErr } = await supabase.from('siswa').insert(chunk);
          if (insSisErr && isNamaAyahNotNullViolation(insSisErr)) {
            const retryChunk = chunk.map((item) => ({
              ...item,
              nama_ayah: item.nama_ayah ?? '',
            }));
            const retry = await supabase.from('siswa').insert(retryChunk);
            insSisErr = retry.error;
          }
          if (!insSisErr) {
            summary.migratedSiswa += chunk.length;
          }
        }
      }

      // 3. Migrasi PTK lokal non-UUID dengan deduplikasi
      if (unsyncedPtk.length > 0) {
        const { data: existingSbPtk } = await fetchAllTableRows(
          supabase,
          'ptk',
          'id, lembaga_id, nuptk, nama',
          'created_at',
          false
        );

        const existingPtkKeys = new Set<string>();
        for (const row of existingSbPtk) {
          const lid = String(row.lembaga_id || '');
          if (row.nuptk) {
            existingPtkKeys.add(`${lid}::nuptk::${String(row.nuptk).trim()}`);
          }
          existingPtkKeys.add(
            `${lid}::name::${String(row.nama || '').trim().toLowerCase()}`
          );
        }

        const ptkToInsert: any[] = [];
        for (const p of unsyncedPtk) {
          const targetLemId = await resolveTargetLembagaId(
            p.lembaga_id,
            p.lembaga_nama,
            p.kecamatan_id,
            p.kecamatan_nama
          );
          if (!targetLemId || !isUuid(targetLemId)) continue;

          const cleanNuptk = p.nuptk ? String(p.nuptk).trim() : '';
          const cleanNama = String(p.nama || '').trim();
          if (!cleanNama) continue;

          const keyNuptk = cleanNuptk ? `${targetLemId}::nuptk::${cleanNuptk}` : '';
          const keyName = `${targetLemId}::name::${cleanNama.toLowerCase()}`;

          if (
            (keyNuptk && existingPtkKeys.has(keyNuptk)) ||
            existingPtkKeys.has(keyName)
          ) {
            continue;
          }

          if (keyNuptk) existingPtkKeys.add(keyNuptk);
          existingPtkKeys.add(keyName);

          ptkToInsert.push({
            nama: cleanNama,
            nuptk: cleanNuptk || null,
            jabatan: p.jabatan === 'Kepala Sekolah' ? 'Kepala Sekolah' : 'Guru',
            alamat: String(p.alamat || '-').trim(),
            no_whatsapp: String(p.no_whatsapp || '').trim(),
            lembaga_id: targetLemId,
          });
        }

        for (let i = 0; i < ptkToInsert.length; i += 200) {
          const chunk = ptkToInsert.slice(i, i + 200);
          const { error: insPtkErr } = await supabase.from('ptk').insert(chunk);
          if (!insPtkErr) {
            summary.migratedPtk += chunk.length;
          }
        }
      }

      // 4. Migrasi upload_log lokal non-UUID dengan deduplikasi
      if (unsyncedUploads.length > 0) {
        const { data: existingSbUploads } = await fetchAllTableRows(
          supabase,
          'upload_log',
          'id, lembaga_id, nama_file, mode, baris_berhasil',
          'created_at',
          false
        );

        const existingUploadKeys = new Set<string>(
          existingSbUploads.map(
            (u: any) =>
              `${u.lembaga_id}::${u.nama_file}::${u.mode}::${u.baris_berhasil}`
          )
        );

        for (const u of unsyncedUploads) {
          const targetLemId = await resolveTargetLembagaId(
            u.lembaga_id,
            u.lembaga_nama
          );
          if (!targetLemId || !isUuid(targetLemId)) continue;

          const uKey = `${targetLemId}::${u.nama_file}::${u.mode}::${u.baris_berhasil}`;
          if (existingUploadKeys.has(uKey)) continue;
          existingUploadKeys.add(uKey);
          affectedLembagaIds.add(targetLemId);

          const { error: insUpErr } = await supabase.from('upload_log').insert({
            lembaga_id: targetLemId,
            user_id: isUuid(u.user_id) ? u.user_id : null,
            user_nama: u.user_nama || 'Operator Sekolah',
            nama_file: u.nama_file,
            mode: u.mode || 'perbarui',
            baris_berhasil: Number(u.baris_berhasil || 0),
            baris_gagal: Number(u.baris_gagal || 0),
          });
          if (!insUpErr) {
            summary.migratedUploads += 1;
          }
        }
      }

      // 5. Sinkronkan ulang total_siswa pada lembaga terdampak
      for (const lemId of Array.from(affectedLembagaIds)) {
        await this.syncLembagaStatsInSupabase(supabase, lemId);
      }

      // 6. Perbarui current_user di localStorage jika lembaga_id-nya baru termapping ke UUID
      const currUser = this.getCurrentUser();
      if (
        currUser?.lembaga_id &&
        oldToNewLembagaId.has(String(currUser.lembaga_id))
      ) {
        const mappedUuid = oldToNewLembagaId.get(String(currUser.lembaga_id));
        if (mappedUuid && mappedUuid !== currUser.lembaga_id) {
          saveToStorage('current_user', {
            ...currUser,
            lembaga_id: mappedUuid,
          });
        }
      }
    } catch (e) {
      console.warn('migrateLocalDataToSupabase warning:', e);
    }

    return summary;
  }

  static async syncFromSupabase(force = false): Promise<void> {
    if (!isSupabaseConfigured()) return;

    if (this.syncInFlight) {
      await this.syncInFlight;
      if (!force) return;
    }

    const runSync = async () => {
      try {
        const supabase = createClient();

        // 1. Kecamatan (master data ber-UUID resmi Supabase)
        const { data: kecData, error: kecErr } = await supabase
          .from('kecamatan')
          .select('*')
          .order('nama', { ascending: true });

        let kecList = this.getKecamatan();
        if (!kecErr && Array.isArray(kecData) && kecData.length > 0) {
          kecList = kecData.map((k: any) => ({
            id: String(k.id),
            nama: String(k.nama),
            created_at: k.created_at,
          }));
          saveToStorage('kecamatan', kecList);
        }

        // 2. Migrasi aman data lokal non-UUID (sekali per sesi, sebelum mengganti cache)
        if (!this.hasMigratedLocal) {
          this.hasMigratedLocal = true;
          await this.migrateLocalDataToSupabase();
        }

        // Bersihkan item dummy statis (lem-1..4, sis-1..7, ptk-1..2) & slug lama agar tidak menipu tampilan
        this.purgeStaticDemoCacheIfSupabase();

        const kecById = new Map(kecList.map((k) => [String(k.id), k]));

        // 3. Ambil seluruh tabel utama dari Supabase secara paralel
        const [resLem, resSis, resPtk, resUpload, resAct] = await Promise.all([
          fetchAllTableRows(
            supabase,
            'lembaga',
            '*, kecamatan:kecamatan_id (nama)',
            'nama',
            true
          ),
          fetchAllTableRows(
            supabase,
            'siswa',
            '*, lembaga:lembaga_id (nama, jenjang, kecamatan_id, kecamatan:kecamatan_id (nama))',
            'created_at',
            false
          ),
          fetchAllTableRows(
            supabase,
            'ptk',
            '*, lembaga:lembaga_id (nama, jenjang, kecamatan_id, kecamatan:kecamatan_id (nama))',
            'created_at',
            false
          ),
          fetchAllTableRows(
            supabase,
            'upload_log',
            '*, lembaga:lembaga_id (nama)',
            'created_at',
            false
          ),
          supabase
            .from('activity_log')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(500),
        ]);

        // Hitung jumlah siswa aktual & tanggal upload terakhir per lembaga_id
        const siswaCountByLembaga = new Map<string, number>();
        if (!resSis.error) {
          for (const row of resSis.data) {
            const lid = row.lembaga_id ? String(row.lembaga_id) : '';
            if (lid) {
              siswaCountByLembaga.set(
                lid,
                (siswaCountByLembaga.get(lid) || 0) + 1
              );
            }
          }
        }

        const latestUploadByLembaga = new Map<string, string>();
        if (!resUpload.error) {
          for (const row of resUpload.data) {
            const lid = row.lembaga_id ? String(row.lembaga_id) : '';
            const createdAt = row.created_at ? String(row.created_at) : '';
            if (!lid || !createdAt) continue;
            const prev = latestUploadByLembaga.get(lid);
            if (!prev || createdAt > prev) {
              latestUploadByLembaga.set(lid, createdAt);
            }
          }
        }

        // 4. Simpan Lembaga dari Supabase sebagai cache otoritatif (tanpa merge data dummy/lama)
        const lembagaById = new Map<string, Lembaga>();
        if (!resLem.error) {
          const statsUpdates: Array<{
            id: string;
            total_siswa: number;
            last_upload: string | null;
          }> = [];

          const mappedLembaga: Lembaga[] = resLem.data.map((row: any) => {
            const idStr = String(row.id);
            const kecId = row.kecamatan_id ? String(row.kecamatan_id) : '';
            const kecNama =
              row.kecamatan?.nama ||
              (kecId ? kecById.get(kecId)?.nama : '') ||
              row.kecamatan_nama ||
              '';

            const actualTotalSiswa = !resSis.error
              ? siswaCountByLembaga.get(idStr) || 0
              : Number(row.total_siswa ?? 0);

            const dbLastUpload = row.last_upload ? String(row.last_upload) : null;
            const logLastUpload = latestUploadByLembaga.get(idStr) || null;
            const resolvedLastUpload =
              logLastUpload && (!dbLastUpload || logLastUpload > dbLastUpload)
                ? logLastUpload
                : dbLastUpload;

            if (
              (!resSis.error && Number(row.total_siswa ?? -1) !== actualTotalSiswa) ||
              (resolvedLastUpload && resolvedLastUpload !== dbLastUpload)
            ) {
              statsUpdates.push({
                id: idStr,
                total_siswa: actualTotalSiswa,
                last_upload: resolvedLastUpload,
              });
            }

            const lem: Lembaga = {
              id: idStr,
              nama: String(row.nama || ''),
              npsn: row.npsn ?? null,
              jenjang: row.jenjang || 'TK',
              kecamatan_id: kecId,
              kecamatan_nama: kecNama,
              desa: row.desa || '',
              alamat: row.alamat || '',
              status: row.status === 'Negeri' ? 'Negeri' : 'Swasta',
              kontak: row.kontak ?? null,
              aktif: row.aktif !== undefined ? Boolean(row.aktif) : true,
              created_at: row.created_at,
              updated_at: row.updated_at,
              total_siswa: actualTotalSiswa,
              last_upload: resolvedLastUpload,
            };
            lembagaById.set(idStr, lem);
            return lem;
          });

          saveToStorage('lembaga', mappedLembaga);

          if (statsUpdates.length > 0) {
            void Promise.all(
              statsUpdates.map((u) =>
                supabase
                  .from('lembaga')
                  .update({
                    total_siswa: u.total_siswa,
                    last_upload: u.last_upload,
                  })
                  .eq('id', u.id)
              )
            );
          }
        }

        // 5. Simpan Siswa dari Supabase (ganti cache, tidak menumpuk data dummy/terhapus)
        if (!resSis.error) {
          const mappedSiswa: Siswa[] = resSis.data.map((row: any) => {
            const lemId = row.lembaga_id ? String(row.lembaga_id) : '';
            const lem = lemId ? lembagaById.get(lemId) : undefined;
            const kecId = row.lembaga?.kecamatan_id
              ? String(row.lembaga.kecamatan_id)
              : lem?.kecamatan_id || '';
            const kecNama =
              row.lembaga?.kecamatan?.nama ||
              lem?.kecamatan_nama ||
              (kecId ? kecById.get(kecId)?.nama : '') ||
              '';

            return {
              id: String(row.id),
              nisn: row.nisn ?? null,
              nama: String(row.nama || ''),
              tanggal_lahir: String(row.tanggal_lahir || ''),
              alamat: row.alamat || '',
              nama_ayah: normalizeOptionalText(row.nama_ayah) || null,
              nama_ibu: row.nama_ibu || '',
              lembaga_id: lemId,
              lembaga_nama: row.lembaga?.nama || lem?.nama || '',
              jenjang: row.lembaga?.jenjang || lem?.jenjang || 'TK',
              kecamatan_id: kecId,
              kecamatan_nama: kecNama,
              created_at: row.created_at,
              updated_at: row.updated_at,
            };
          });
          saveToStorage('siswa', mappedSiswa);
        }

        // 6. Simpan PTK dari Supabase (ganti cache, tidak menumpuk data dummy/terhapus)
        if (!resPtk.error) {
          const mappedPtk: PTK[] = resPtk.data.map((row: any) => {
            const lemId = row.lembaga_id ? String(row.lembaga_id) : '';
            const lem = lemId ? lembagaById.get(lemId) : undefined;
            const kecId = row.lembaga?.kecamatan_id
              ? String(row.lembaga.kecamatan_id)
              : lem?.kecamatan_id || '';
            const kecNama =
              row.lembaga?.kecamatan?.nama ||
              lem?.kecamatan_nama ||
              (kecId ? kecById.get(kecId)?.nama : '') ||
              '';

            return {
              id: String(row.id),
              nama: String(row.nama || ''),
              nuptk: row.nuptk ?? null,
              jabatan: row.jabatan || 'Guru',
              alamat: row.alamat || '',
              no_whatsapp: row.no_whatsapp || '',
              lembaga_id: lemId,
              lembaga_nama: row.lembaga?.nama || lem?.nama || '',
              jenjang: row.lembaga?.jenjang || lem?.jenjang || 'TK',
              kecamatan_id: kecId,
              kecamatan_nama: kecNama,
              created_at: row.created_at,
              updated_at: row.updated_at,
            };
          });
          saveToStorage('ptk', mappedPtk);
        }

        // 7. Simpan Upload Log dari Supabase
        if (!resUpload.error) {
          const mappedUploads: UploadLog[] = resUpload.data.map((row: any) => {
            const lemId = row.lembaga_id ? String(row.lembaga_id) : '';
            const lem = lemId ? lembagaById.get(lemId) : undefined;
            return {
              id: String(row.id),
              lembaga_id: lemId,
              lembaga_nama: row.lembaga?.nama || lem?.nama || 'Lembaga',
              user_id: row.user_id ? String(row.user_id) : null,
              user_nama: row.user_nama || 'Petugas',
              nama_file: String(row.nama_file || ''),
              mode: row.mode === 'ganti_semua' ? 'ganti_semua' : 'perbarui',
              baris_berhasil: Number(row.baris_berhasil ?? 0),
              baris_gagal: Number(row.baris_gagal ?? 0),
              created_at: String(row.created_at || new Date().toISOString()),
            };
          });
          saveToStorage('upload_logs', mappedUploads);
        }

        // 8. Simpan Activity Log dari Supabase
        if (!resAct.error && Array.isArray(resAct.data)) {
          saveToStorage('activity_logs', resAct.data);
        }
      } catch (e) {
        console.warn('syncFromSupabase warning:', e);
      }
    };

    this.syncInFlight = runSync().finally(() => {
      this.syncInFlight = null;
    });

    await this.syncInFlight;
  }

  static getKecamatan(): Kecamatan[] {
    if (isSupabaseConfigured()) {
      const list = loadFromStorage<Kecamatan[]>('kecamatan', []);
      return list.filter((k) => isUuid(String(k.id)));
    }
    return loadFromStorage<Kecamatan[]>('kecamatan', INITIAL_KECAMATAN);
  }

  static getLembagaList(filter?: {
    kecamatan_id?: string;
    jenjang?: string;
    q?: string;
  }): Lembaga[] {
    const supabaseActive = isSupabaseConfigured();
    const fallback = supabaseActive ? [] : INITIAL_LEMBAGA;
    let all = loadFromStorage<Lembaga[]>('lembaga', fallback);
    if (supabaseActive) {
      all = all.filter((l) => !STATIC_DEMO_LEMBAGA_IDS.has(String(l.id)));
    }
    const siswaList = this.getSiswaList();

    const countByLembaga = new Map<string, number>();
    for (const s of siswaList) {
      const lid = String(s.lembaga_id || '');
      if (lid) {
        countByLembaga.set(lid, (countByLembaga.get(lid) || 0) + 1);
      }
    }

    const enriched = all.map((lem) => ({
      ...lem,
      total_siswa: countByLembaga.get(String(lem.id)) ?? 0,
    }));

    return enriched.filter((l) => {
      if (
        filter?.kecamatan_id &&
        String(l.kecamatan_id) !== String(filter.kecamatan_id)
      ) {
        return false;
      }
      if (filter?.jenjang && l.jenjang !== filter.jenjang) return false;
      if (filter?.q) {
        const query = filter.q.toLowerCase();
        return (
          l.nama.toLowerCase().includes(query) ||
          (l.npsn && l.npsn.includes(query)) ||
          l.desa.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }

  static getLembagaById(id: string): Lembaga | undefined {
    return this.getLembagaList().find((l) => String(l.id) === String(id));
  }

  /**
   * Me-resolve kecamatan_id (UUID, slug 'kec-selo', atau nama kecamatan)
   * menjadi baris kecamatan ber-UUID valid dari tabel `kecamatan` Supabase.
   */
  static async resolveKecamatan(
    kecamatanId?: string | null,
    kecamatanNama?: string | null,
    hintText?: string | null
  ): Promise<Kecamatan> {
    let kecList = this.getKecamatan();

    if (isSupabaseConfigured()) {
      const hasValidUuids = kecList.some((k) => isUuid(k.id));
      if (!hasValidUuids) {
        const supabase = createClient();
        const { data: sbKec, error: sbKecErr } = await supabase
          .from('kecamatan')
          .select('*')
          .order('nama', { ascending: true });

        if (sbKecErr) {
          throw new Error(
            `Gagal memuat daftar kecamatan dari Supabase: ${sbKecErr.message}`
          );
        }
        if (Array.isArray(sbKec) && sbKec.length > 0) {
          kecList = sbKec.map((k: any) => ({
            id: String(k.id),
            nama: String(k.nama),
            created_at: k.created_at,
          }));
          saveToStorage('kecamatan', kecList);
        }
      }
    }

    const matchByUuid =
      kecamatanId && isUuid(kecamatanId)
        ? kecList.find((k) => String(k.id) === String(kecamatanId).trim())
        : undefined;
    if (matchByUuid) return matchByUuid;

    const targetSlug = normalizeKecamatanSlug(kecamatanId);
    if (targetSlug) {
      const matchBySlug = kecList.find(
        (k) => normalizeKecamatanSlug(k.nama) === targetSlug
      );
      if (matchBySlug) return matchBySlug;
    }

    const targetNameSlug = normalizeKecamatanSlug(kecamatanNama);
    if (targetNameSlug) {
      const matchByName = kecList.find(
        (k) => normalizeKecamatanSlug(k.nama) === targetNameSlug
      );
      if (matchByName) return matchByName;
    }

    if (hintText) {
      const lowerHint = hintText.toLowerCase();
      if (lowerHint.includes('suroteleng')) {
        const selo = kecList.find((k) => k.nama.trim().toLowerCase() === 'selo');
        if (selo) return selo;
      }
      const matchByHint = kecList.find((k) =>
        lowerHint.includes(k.nama.trim().toLowerCase())
      );
      if (matchByHint) return matchByHint;
    }

    if (kecamatanId || kecamatanNama) {
      throw new Error(
        `Kecamatan "${kecamatanNama || kecamatanId}" tidak ditemukan di master tabel kecamatan.`
      );
    }

    const fallback =
      kecList.find((k) => k.nama.trim().toLowerCase() === 'boyolali') ||
      kecList[0];

    if (!fallback || (isSupabaseConfigured() && !isUuid(fallback.id))) {
      throw new Error(
        'Master data kecamatan ber-UUID dari Supabase belum tersedia.'
      );
    }

    return fallback;
  }

  static async resolveKecamatanId(
    kecamatanId?: string | null,
    kecamatanNama?: string | null,
    hintText?: string | null
  ): Promise<string> {
    const kec = await this.resolveKecamatan(kecamatanId, kecamatanNama, hintText);
    return kec.id;
  }

  static async addLembaga(data: Partial<Lembaga>): Promise<Lembaga> {
    const cleanNama = (data.nama || '').trim();
    if (!cleanNama) {
      throw new Error('Nama lembaga wajib diisi.');
    }

    const resolvedKec = await this.resolveKecamatan(
      data.kecamatan_id,
      data.kecamatan_nama,
      cleanNama
    );

    if (isSupabaseConfigured()) {
      const lockKey =
        data.id && isUuid(String(data.id))
          ? `id::${String(data.id)}`
          : `kec::${resolvedKec.id}::${cleanNama.toLowerCase()}`;
      const existingFlight = this.addLembagaInFlight.get(lockKey);
      if (existingFlight) {
        return await existingFlight;
      }

      const promise = (async () => {
        const supabase = createClient();

        if (data.id && isUuid(String(data.id))) {
          const { data: byId, error: byIdErr } = await supabase
            .from('lembaga')
            .select('*, kecamatan:kecamatan_id (nama)')
            .eq('id', String(data.id))
            .maybeSingle();

          if (byIdErr) {
            throw new Error(
              `Gagal memeriksa data lembaga di Supabase: ${byIdErr.message}`
            );
          }
          if (byId) {
            const mapped = mapSupabaseLembagaRow(byId, resolvedKec.nama);
            upsertLembagaInLocalCache(mapped);
            return mapped;
          }
        }

        const { data: existingRows, error: lookupErr } = await supabase
          .from('lembaga')
          .select('*, kecamatan:kecamatan_id (nama)')
          .eq('kecamatan_id', resolvedKec.id)
          .ilike('nama', cleanNama)
          .limit(1);

        if (lookupErr) {
          throw new Error(
            `Gagal memeriksa duplikasi lembaga di Supabase: ${lookupErr.message}`
          );
        }

        if (Array.isArray(existingRows) && existingRows.length > 0) {
          const mapped = mapSupabaseLembagaRow(existingRows[0], resolvedKec.nama);
          upsertLembagaInLocalCache(
            mapped,
            data.id && !isUuid(String(data.id)) ? [String(data.id)] : []
          );
          return mapped;
        }

        const user = this.getCurrentUser();
        return await this.saveLembaga(
          {
            ...data,
            id: data.id && isUuid(String(data.id)) ? data.id : undefined,
            nama: cleanNama,
            kecamatan_id: resolvedKec.id,
            kecamatan_nama: resolvedKec.nama,
          },
          user
        );
      })().finally(() => {
        this.addLembagaInFlight.delete(lockKey);
      });

      this.addLembagaInFlight.set(lockKey, promise);
      return await promise;
    }

    const user = this.getCurrentUser();
    return await this.saveLembaga(
      {
        ...data,
        nama: cleanNama,
        kecamatan_id: resolvedKec.id,
        kecamatan_nama: resolvedKec.nama,
      },
      user
    );
  }

  static async saveLembaga(
    data: Partial<Lembaga>,
    user: UserProfile
  ): Promise<Lembaga> {
    const cleanNama = (data.nama || '').trim() || 'Lembaga Baru';
    const resolvedKec = await this.resolveKecamatan(
      data.kecamatan_id,
      data.kecamatan_nama,
      cleanNama
    );

    if (isSupabaseConfigured()) {
      const supabase = createClient();
      const nowIso = new Date().toISOString();

      if (!isUuid(resolvedKec.id)) {
        throw new Error(
          'Kecamatan ID harus berupa UUID valid dari tabel kecamatan Supabase.'
        );
      }

      const basePayload: Record<string, any> = {
        nama: cleanNama,
        npsn: data.npsn || null,
        jenjang: data.jenjang || 'TK',
        kecamatan_id: resolvedKec.id,
        desa: (data.desa || '-').trim(),
        alamat: (data.alamat || '-').trim(),
        status: data.status === 'Negeri' ? 'Negeri' : 'Swasta',
        kontak: data.kontak || null,
        aktif: data.aktif !== undefined ? Boolean(data.aktif) : true,
      };

      // 1. Update jika ID sudah berupa UUID valid Supabase
      if (data.id && isUuid(String(data.id))) {
        const { data: updatedRow, error: updateErr } = await supabase
          .from('lembaga')
          .update({
            ...basePayload,
            updated_at: nowIso,
          })
          .eq('id', String(data.id))
          .select('*, kecamatan:kecamatan_id (nama)')
          .single();

        if (updateErr || !updatedRow) {
          throw new Error(
            `Gagal memperbarui lembaga di Supabase: ${updateErr?.message || 'Data tidak ditemukan'}`
          );
        }

        const mapped = mapSupabaseLembagaRow(updatedRow, resolvedKec.nama);
        upsertLembagaInLocalCache(mapped);

        try {
          await supabase
            .from('profiles')
            .update({ kecamatan_id: resolvedKec.id, updated_at: nowIso })
            .eq('lembaga_id', mapped.id);
        } catch {
          // abaikan jika tidak ada profil tertaut
        }

        void this.addActivityLog(
          'UBAH_LEMBAGA',
          `Memperbarui data lembaga: ${mapped.nama}`,
          user
        );
        return mapped;
      }

      // 2. Cek apakah lembaga dengan nama & kecamatan yang sama sudah ada di Supabase
      const { data: existingMatches, error: lookupErr } = await supabase
        .from('lembaga')
        .select('*, kecamatan:kecamatan_id (nama)')
        .eq('kecamatan_id', resolvedKec.id)
        .ilike('nama', cleanNama)
        .limit(1);

      if (lookupErr) {
        throw new Error(
          `Gagal memeriksa lembaga eksisting di Supabase: ${lookupErr.message}`
        );
      }

      const staleIds =
        data.id && !isUuid(String(data.id)) ? [String(data.id)] : [];

      if (Array.isArray(existingMatches) && existingMatches.length > 0) {
        const existingRow = existingMatches[0];
        // Jika dipanggil dengan data edit eksplisit (mis. ada data.id lokal atau perubahan desa/alamat), update baris eksisting tanpa duplikasi
        const hasExplicitDetail =
          Boolean(data.id) ||
          Boolean(data.npsn) ||
          Boolean(data.kontak) ||
          (Boolean(data.desa) && data.desa !== '-') ||
          (Boolean(data.alamat) && data.alamat !== '-');

        if (hasExplicitDetail) {
          const { data: updatedExisting, error: updateExistingErr } = await supabase
            .from('lembaga')
            .update({
              ...basePayload,
              updated_at: nowIso,
            })
            .eq('id', existingRow.id)
            .select('*, kecamatan:kecamatan_id (nama)')
            .single();

          if (updateExistingErr || !updatedExisting) {
            throw new Error(
              `Gagal menyinkronkan pembaruan lembaga di Supabase: ${updateExistingErr?.message || 'Unknown error'}`
            );
          }

          const mapped = mapSupabaseLembagaRow(updatedExisting, resolvedKec.nama);
          upsertLembagaInLocalCache(mapped, staleIds);
          void this.addActivityLog(
            'UBAH_LEMBAGA',
            `Memperbarui data lembaga: ${mapped.nama}`,
            user
          );
          return mapped;
        }

        const mapped = mapSupabaseLembagaRow(existingRow, resolvedKec.nama);
        upsertLembagaInLocalCache(mapped, staleIds);
        return mapped;
      }

      // 3. Insert baru ke Supabase (mewajibkan hasil berhasil, tidak fallback diam-diam ke lem-...)
      let { data: insertedRow, error: insertErr } = await supabase
        .from('lembaga')
        .insert(basePayload)
        .select('*, kecamatan:kecamatan_id (nama)')
        .single();

      if (insertErr && !insertedRow?.id) {
        const j = String(basePayload.jenjang || '');
        const fallbackJenjang =
          j === 'KB' || j === 'TPA'
            ? 'PAUD'
            : j === 'SPS'
              ? 'Posyandu'
              : 'TK';
        if (fallbackJenjang !== j) {
          const retry = await supabase
            .from('lembaga')
            .insert({ ...basePayload, jenjang: fallbackJenjang })
            .select('*, kecamatan:kecamatan_id (nama)')
            .single();
          insertedRow = retry.data;
          insertErr = retry.error;
        }
      }

      if (insertErr || !insertedRow?.id) {
        throw new Error(
          `Gagal menyimpan lembaga "${cleanNama}" ke Supabase: ${insertErr?.message || 'ID tidak dikembalikan'}`
        );
      }

      const mapped = mapSupabaseLembagaRow(insertedRow, resolvedKec.nama);
      upsertLembagaInLocalCache(mapped, staleIds);
      void this.addActivityLog(
        'TAMBAH_LEMBAGA',
        `Menambahkan lembaga baru: ${mapped.nama}`,
        user
      );
      return mapped;
    }

    // Fallback offline/demo hanya ketika Supabase belum dikonfigurasi
    const list = loadFromStorage<Lembaga[]>('lembaga', INITIAL_LEMBAGA);
    if (data.id) {
      const index = list.findIndex((l) => String(l.id) === String(data.id));
      if (index !== -1) {
        list[index] = {
          ...list[index],
          ...data,
          nama: cleanNama,
          kecamatan_id: resolvedKec.id,
          kecamatan_nama: resolvedKec.nama,
          updated_at: new Date().toISOString(),
        };
        saveToStorage('lembaga', list);
        void this.addActivityLog(
          'UBAH_LEMBAGA',
          `Memperbarui data lembaga: ${list[index].nama}`,
          user
        );
        return list[index];
      }
    }

    const existingLocal = list.find(
      (l) =>
        String(l.kecamatan_id || '') === String(resolvedKec.id) &&
        l.nama.trim().toLowerCase() === cleanNama.toLowerCase()
    );
    if (existingLocal) {
      return existingLocal;
    }

    const newLembaga: Lembaga = {
      id: data.id || `lem-${Date.now()}`,
      nama: cleanNama,
      npsn: data.npsn || null,
      jenjang: data.jenjang || 'TK',
      kecamatan_id: resolvedKec.id,
      kecamatan_nama: resolvedKec.nama,
      desa: data.desa || '',
      alamat: data.alamat || '',
      status: data.status || 'Swasta',
      kontak: data.kontak || null,
      aktif: data.aktif !== undefined ? data.aktif : true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      total_siswa: 0,
      last_upload: null,
    };
    list.unshift(newLembaga);
    saveToStorage('lembaga', list);
    void this.addActivityLog(
      'TAMBAH_LEMBAGA',
      `Menambahkan lembaga baru: ${newLembaga.nama}`,
      user
    );
    return newLembaga;
  }

  static async deleteLembaga(id: string, user: UserProfile): Promise<boolean> {
    if (normalizeRole(user.role) !== 'admin_dinas') {
      throw new Error('Hanya Admin Dinas yang dapat menghapus lembaga.');
    }

    const cleanId = String(id || '').trim();
    if (!cleanId) return false;

    const supabaseActive = isSupabaseConfigured();
    const fallback = supabaseActive ? [] : INITIAL_LEMBAGA;
    const list = loadFromStorage<Lembaga[]>('lembaga', fallback);
    const targetItem = list.find((l) => String(l.id) === cleanId);
    if (!supabaseActive && !targetItem) return false;

    let targetNama = targetItem?.nama || cleanId;
    let deletedAccounts: Array<{ id?: string; email?: string; nama?: string }> = [];

    if (supabaseActive && isUuid(cleanId)) {
      const res = await fetch('/api/lembaga', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: cleanId, requesterId: user.id }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          payload?.error || 'Gagal menghapus lembaga di Supabase.'
        );
      }

      if (typeof payload?.nama === 'string' && payload.nama.trim()) {
        targetNama = payload.nama.trim();
      }
      if (Array.isArray(payload?.deletedAccounts)) {
        deletedAccounts = payload.deletedAccounts;
      }
    }

    saveToStorage(
      'lembaga',
      list.filter((l) => String(l.id) !== cleanId)
    );

    const cachedSiswa = loadFromStorage<Siswa[]>(
      'siswa',
      supabaseActive ? [] : INITIAL_SISWA
    );
    saveToStorage(
      'siswa',
      cachedSiswa.filter((s) => String(s.lembaga_id) !== cleanId)
    );

    const cachedPtk = loadFromStorage<PTK[]>(
      'ptk',
      supabaseActive ? [] : INITIAL_PTK
    );
    saveToStorage(
      'ptk',
      cachedPtk.filter((p) => String(p.lembaga_id) !== cleanId)
    );

    // Hapus juga akun terkait dari cache Manajemen Akun dan catat di daftar terhapus lokal
    const cachedUsers = loadFromStorage<
      Array<UserProfile & { password?: string; password_status?: string }>
    >('users_list', []);
    const deletedKeys = new Set<string>(
      loadFromStorage<string[]>('deleted_users', [])
        .map((k) => String(k || '').trim().toLowerCase())
        .filter(Boolean)
    );

    for (const acc of deletedAccounts) {
      if (acc.id) deletedKeys.add(String(acc.id).trim().toLowerCase());
      if (acc.email) deletedKeys.add(String(acc.email).trim().toLowerCase());
    }

    const removedLocalAccounts = cachedUsers.filter(
      (u) => String(u.lembaga_id || '') === cleanId
    );
    for (const rem of removedLocalAccounts) {
      if (rem.id) deletedKeys.add(String(rem.id).trim().toLowerCase());
      if (rem.email) deletedKeys.add(String(rem.email).trim().toLowerCase());
      if (
        !deletedAccounts.some(
          (a) =>
            (a.id && String(a.id) === String(rem.id)) ||
            (a.email &&
              rem.email &&
              String(a.email).toLowerCase() === String(rem.email).toLowerCase())
        )
      ) {
        deletedAccounts.push({
          id: rem.id,
          email: rem.email || '',
          nama: rem.nama,
        });
      }
    }

    const remainingUsers = cachedUsers.filter(
      (u) =>
        String(u.lembaga_id || '') !== cleanId &&
        !deletedKeys.has(String(u.id || '').trim().toLowerCase()) &&
        !deletedKeys.has(String(u.email || '').trim().toLowerCase())
    );
    saveToStorage('users_list', remainingUsers);
    saveToStorage('deleted_users', Array.from(deletedKeys));

    const accountSummary =
      deletedAccounts.length > 0
        ? ` beserta ${deletedAccounts.length} akun terkait (${deletedAccounts
            .map((a) => a.email || a.nama)
            .filter(Boolean)
            .join(', ')})`
        : '';

    await this.addActivityLog(
      'HAPUS_LEMBAGA',
      `Menghapus lembaga: ${targetNama}${accountSummary}`,
      user
    );

    if (supabaseActive) {
      await this.syncFromSupabase(true);
    }
    return true;
  }

  static getSiswaList(filter?: {
    kecamatan_id?: string;
    lembaga_id?: string;
    jenjang?: string;
    q?: string;
  }): Siswa[] {
    const supabaseActive = isSupabaseConfigured();
    const fallback = supabaseActive ? [] : INITIAL_SISWA;
    let list = loadFromStorage<Siswa[]>('siswa', fallback);
    if (supabaseActive) {
      list = list.filter((s) => !STATIC_DEMO_SISWA_IDS.has(String(s.id)));
    }

    if (filter?.kecamatan_id) {
      list = list.filter(
        (s) => String(s.kecamatan_id) === String(filter.kecamatan_id)
      );
    }
    if (filter?.lembaga_id) {
      list = list.filter(
        (s) => String(s.lembaga_id) === String(filter.lembaga_id)
      );
    }
    if (filter?.jenjang) {
      list = list.filter((s) => s.jenjang === filter.jenjang);
    }
    if (filter?.q) {
      const q = filter.q.toLowerCase().trim();
      list = list.filter(
        (s) =>
          s.nama.toLowerCase().includes(q) ||
          (s.nisn && s.nisn.includes(q)) ||
          s.alamat.toLowerCase().includes(q) ||
          (s.nama_ayah ?? '').toLowerCase().includes(q) ||
          (s.nama_ibu ?? '').toLowerCase().includes(q)
      );
    }

    return list;
  }

  private static async resolveTargetLembaga(
    lembagaId: string | undefined,
    user: UserProfile
  ): Promise<Lembaga> {
    const role = normalizeRole(user.role);
    let targetId = String(lembagaId || '').trim();

    if (role === 'operator_sekolah') {
      const resolvedUser = await this.ensureOperatorLembaga(user);
      const operatorOwnLembagaId = String(resolvedUser.lembaga_id || user.lembaga_id || '').trim();
      if (!operatorOwnLembagaId) {
        throw new Error('Akun operator sekolah belum tertaut ke lembaga yang valid.');
      }
      if (targetId && targetId !== operatorOwnLembagaId) {
        throw new Error('Akses ditolak: operator sekolah hanya dapat mengelola data lembaganya sendiri.');
      }
      targetId = operatorOwnLembagaId;
    }

    let lem = targetId ? this.getLembagaById(targetId) : undefined;

    if (!lem && role !== 'operator_sekolah' && user.lembaga_id) {
      lem = this.getLembagaById(String(user.lembaga_id));
    }

    if (!lem) {
      throw new Error('Lembaga tidak ditemukan. Pastikan akun atau pilihan lembaga sudah valid.');
    }

    if (isSupabaseConfigured() && !isUuid(lem.id)) {
      lem = await this.addLembaga({
        nama: lem.nama,
        jenjang: lem.jenjang,
        npsn: lem.npsn,
        alamat: lem.alamat,
        kecamatan_id: lem.kecamatan_id || lem.kecamatan_nama || user.kecamatan_id || user.kecamatan_nama,
        kecamatan_nama: lem.kecamatan_nama || user.kecamatan_nama,
      });
    }

    if (isSupabaseConfigured() && !isUuid(lem.id)) {
      throw new Error('Lembaga belum memiliki UUID yang valid di Supabase.');
    }

    return lem;
  }

  static async saveSiswa(
    data: Partial<Siswa>,
    user: UserProfile
  ): Promise<Siswa> {
    const resolvedLem = await this.resolveTargetLembaga(data.lembaga_id, user);
    const nowIso = new Date().toISOString();
    const cleanNamaAyah = normalizeOptionalText(data.nama_ayah);
    const cleanNamaIbu = normalizeOptionalText(data.nama_ibu);

    if (!cleanNamaIbu) {
      throw new Error('Nama Ibu wajib diisi.');
    }

    if (isSupabaseConfigured()) {
      const supabase = createClient();
      const targetId = String(data.id || '').trim();
      let savedRow: any = null;
      let isUpdate = false;

      if (targetId && isUuid(targetId)) {
        const updatePayload = {
          nisn: data.nisn || null,
          nama: (data.nama || '').trim(),
          tanggal_lahir: data.tanggal_lahir || '',
          alamat: (data.alamat || '').trim(),
          nama_ayah: cleanNamaAyah || null,
          nama_ibu: cleanNamaIbu,
          lembaga_id: resolvedLem.id,
          updated_at: nowIso,
        };
        let { data: updatedRow, error } = await supabase
          .from('siswa')
          .update(updatePayload)
          .eq('id', targetId)
          .select()
          .single();
        if (error && !cleanNamaAyah && isNamaAyahNotNullViolation(error)) {
          const retry = await supabase
            .from('siswa')
            .update({ ...updatePayload, nama_ayah: '' })
            .eq('id', targetId)
            .select()
            .single();
          updatedRow = retry.data;
          error = retry.error;
        }
        if (error || !updatedRow) {
          throw new Error(error?.message || 'Gagal memperbarui data peserta didik di Supabase.');
        }
        savedRow = updatedRow;
        isUpdate = true;
      } else {
        const insertPayload = {
          nisn: data.nisn || null,
          nama: (data.nama || '').trim(),
          tanggal_lahir: data.tanggal_lahir || '',
          alamat: (data.alamat || '').trim(),
          nama_ayah: cleanNamaAyah || null,
          nama_ibu: cleanNamaIbu,
          lembaga_id: resolvedLem.id,
        };
        let { data: insertedRow, error } = await supabase
          .from('siswa')
          .insert(insertPayload)
          .select()
          .single();
        if (error && !cleanNamaAyah && isNamaAyahNotNullViolation(error)) {
          const retry = await supabase
            .from('siswa')
            .insert({ ...insertPayload, nama_ayah: '' })
            .select()
            .single();
          insertedRow = retry.data;
          error = retry.error;
        }
        if (error || !insertedRow) {
          throw new Error(error?.message || 'Gagal menyimpan peserta didik baru ke Supabase.');
        }
        savedRow = insertedRow;
      }

      const savedId = String(savedRow.id);
      const savedSiswa: Siswa = {
        id: savedId,
        nisn: savedRow.nisn ?? null,
        nama: savedRow.nama ?? data.nama ?? '',
        tanggal_lahir: savedRow.tanggal_lahir ?? data.tanggal_lahir ?? '',
        alamat: savedRow.alamat ?? data.alamat ?? '',
        nama_ayah: normalizeOptionalText(savedRow.nama_ayah) || null,
        nama_ibu: savedRow.nama_ibu ?? cleanNamaIbu,
        lembaga_id: resolvedLem.id,
        lembaga_nama: resolvedLem.nama,
        jenjang: resolvedLem.jenjang,
        kecamatan_id: resolvedLem.kecamatan_id || '',
        kecamatan_nama: resolvedLem.kecamatan_nama || '',
        created_at: savedRow.created_at ?? nowIso,
        updated_at: savedRow.updated_at ?? nowIso,
      };

      const currentList = loadFromStorage<Siswa[]>('siswa', []);
      const filtered = currentList.filter(
        (s) => String(s.id) !== savedId && (!targetId || String(s.id) !== targetId)
      );
      filtered.unshift(savedSiswa);
      saveToStorage('siswa', filtered);

      await this.syncLembagaStatsInSupabase(supabase, resolvedLem.id, null);
      await this.addActivityLog(
        isUpdate ? 'UBAH_SISWA' : 'TAMBAH_SISWA',
        `${isUpdate ? 'Memperbarui' : 'Menambahkan manual'} peserta didik: ${savedSiswa.nama} (${resolvedLem.nama})`,
        user
      );
      await this.syncFromSupabase(true);

      return this.getSiswaList().find((s) => String(s.id) === savedId) || savedSiswa;
    }

    const list = loadFromStorage<Siswa[]>('siswa', INITIAL_SISWA);
    if (data.id) {
      const idx = list.findIndex((s) => String(s.id) === String(data.id));
      if (idx !== -1) {
        list[idx] = {
          ...list[idx],
          ...data,
          nama_ayah: cleanNamaAyah || null,
          nama_ibu: cleanNamaIbu,
          lembaga_id: resolvedLem.id,
          lembaga_nama: resolvedLem.nama,
          jenjang: resolvedLem.jenjang,
          kecamatan_id: resolvedLem.kecamatan_id || '',
          kecamatan_nama: resolvedLem.kecamatan_nama || '',
          updated_at: nowIso,
        };
        saveToStorage('siswa', list);
        await this.addActivityLog(
          'UBAH_SISWA',
          `Memperbarui data peserta didik: ${list[idx].nama}`,
          user
        );
        return list[idx];
      }
    }

    const newSiswa: Siswa = {
      id: `sis-${Date.now()}`,
      nisn: data.nisn || null,
      nama: (data.nama || '').trim(),
      tanggal_lahir: data.tanggal_lahir || '',
      alamat: (data.alamat || '').trim(),
      nama_ayah: cleanNamaAyah || null,
      nama_ibu: cleanNamaIbu,
      lembaga_id: resolvedLem.id,
      lembaga_nama: resolvedLem.nama,
      jenjang: resolvedLem.jenjang,
      kecamatan_id: resolvedLem.kecamatan_id || '',
      kecamatan_nama: resolvedLem.kecamatan_nama || '',
      created_at: nowIso,
      updated_at: nowIso,
    };
    list.unshift(newSiswa);
    saveToStorage('siswa', list);
    await this.addActivityLog(
      'TAMBAH_SISWA',
      `Menambahkan manual peserta didik: ${newSiswa.nama}`,
      user
    );
    return newSiswa;
  }

  static async deleteSiswa(id: string, user: UserProfile): Promise<boolean> {
    const role = normalizeRole(user.role);
    const resolvedUser =
      role === 'operator_sekolah' ? await this.ensureOperatorLembaga(user) : user;
    const operatorLembagaId =
      role === 'operator_sekolah' ? String(resolvedUser.lembaga_id || '') : '';
    if (role === 'operator_sekolah' && !operatorLembagaId) {
      throw new Error('Akun operator sekolah belum tertaut ke lembaga yang valid.');
    }

    const fallback = isSupabaseConfigured() ? [] : INITIAL_SISWA;
    const list = loadFromStorage<Siswa[]>('siswa', fallback);
    const item = list.find((s) => String(s.id) === String(id));
    if (role === 'operator_sekolah' && item && String(item.lembaga_id) !== operatorLembagaId) {
      throw new Error('Akses ditolak: siswa ini bukan milik lembaga Anda.');
    }

    if (isSupabaseConfigured()) {
      const supabase = createClient();
      let targetLembagaId = item?.lembaga_id ? String(item.lembaga_id) : '';
      let targetNama = item?.nama || id;
      let targetLembagaNama = item?.lembaga_nama || '';

      if (isUuid(String(id))) {
        if (!targetLembagaId) {
          const { data: existingRow } = await supabase
            .from('siswa')
            .select('nama, lembaga_id')
            .eq('id', id)
            .maybeSingle();
          if (existingRow) {
            targetLembagaId = existingRow.lembaga_id ? String(existingRow.lembaga_id) : '';
            targetNama = existingRow.nama || targetNama;
          }
        }
        if (role === 'operator_sekolah' && targetLembagaId && targetLembagaId !== operatorLembagaId) {
          throw new Error('Akses ditolak: siswa ini bukan milik lembaga Anda.');
        }

        let deleteQuery = supabase.from('siswa').delete().eq('id', id);
        if (role === 'operator_sekolah') {
          deleteQuery = deleteQuery.eq('lembaga_id', operatorLembagaId);
        }
        const { error } = await deleteQuery;
        if (error) {
          throw new Error(`Gagal menghapus data peserta didik di Supabase: ${error.message}`);
        }
      }

      const remaining = list.filter((s) => String(s.id) !== String(id));
      saveToStorage('siswa', remaining);

      if (targetLembagaId && isUuid(targetLembagaId)) {
        await this.syncLembagaStatsInSupabase(supabase, targetLembagaId, null);
      }

      await this.addActivityLog(
        'HAPUS_SISWA',
        `Menghapus peserta didik: ${targetNama}${targetLembagaNama ? ` (${targetLembagaNama})` : ''}`,
        user
      );
      await this.syncFromSupabase(true);
      return true;
    }

    if (!item) return false;
    const remaining = list.filter((s) => String(s.id) !== String(id));
    saveToStorage('siswa', remaining);
    await this.addActivityLog(
      'HAPUS_SISWA',
      `Menghapus peserta didik: ${item.nama} (${item.lembaga_nama})`,
      user
    );
    return true;
  }

  static getPTKList(filter?: {
    kecamatan_id?: string;
    lembaga_id?: string;
    jabatan?: string;
    q?: string;
  }): PTK[] {
    const supabaseActive = isSupabaseConfigured();
    const fallback = supabaseActive ? [] : INITIAL_PTK;
    let list = loadFromStorage<PTK[]>('ptk', fallback);
    if (supabaseActive) {
      list = list.filter((p) => !STATIC_DEMO_PTK_IDS.has(String(p.id)));
    }

    if (filter?.kecamatan_id) {
      list = list.filter(
        (p) => String(p.kecamatan_id) === String(filter.kecamatan_id)
      );
    }
    if (filter?.lembaga_id) {
      list = list.filter(
        (p) => String(p.lembaga_id) === String(filter.lembaga_id)
      );
    }
    if (filter?.jabatan) {
      list = list.filter((p) => p.jabatan === filter.jabatan);
    }
    if (filter?.q) {
      const q = filter.q.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.nama.toLowerCase().includes(q) ||
          (p.nuptk && p.nuptk.includes(q)) ||
          p.alamat.toLowerCase().includes(q) ||
          p.no_whatsapp.includes(q)
      );
    }

    return list;
  }

  static async savePTK(
    data: Partial<PTK>,
    user: UserProfile
  ): Promise<PTK> {
    const resolvedLem = await this.resolveTargetLembaga(data.lembaga_id, user);
    const nowIso = new Date().toISOString();
    const cleanNuptk = normalizeOptionalNuptk(data.nuptk).digits || null;

    if (isSupabaseConfigured()) {
      const supabase = createClient();
      const targetId = String(data.id || '').trim();
      let savedRow: any = null;
      let isUpdate = false;

      if (targetId && isUuid(targetId)) {
        const updatePayload = {
          nama: (data.nama || '').trim(),
          nuptk: cleanNuptk,
          jabatan: data.jabatan || 'Guru',
          alamat: (data.alamat || '').trim(),
          no_whatsapp: (data.no_whatsapp || '').trim(),
          lembaga_id: resolvedLem.id,
          updated_at: nowIso,
        };
        const { data: updatedRow, error } = await supabase
          .from('ptk')
          .update(updatePayload)
          .eq('id', targetId)
          .select()
          .single();
        if (error || !updatedRow) {
          throw new Error(error?.message || 'Gagal memperbarui data PTK di Supabase.');
        }
        savedRow = updatedRow;
        isUpdate = true;
      } else {
        const insertPayload = {
          nama: (data.nama || '').trim(),
          nuptk: cleanNuptk,
          jabatan: data.jabatan || 'Guru',
          alamat: (data.alamat || '').trim(),
          no_whatsapp: (data.no_whatsapp || '').trim(),
          lembaga_id: resolvedLem.id,
        };
        const { data: insertedRow, error } = await supabase
          .from('ptk')
          .insert(insertPayload)
          .select()
          .single();
        if (error || !insertedRow) {
          throw new Error(error?.message || 'Gagal menyimpan data PTK baru ke Supabase.');
        }
        savedRow = insertedRow;
      }

      const savedId = String(savedRow.id);
      const savedPTK: PTK = {
        id: savedId,
        nama: savedRow.nama ?? data.nama ?? '',
        nuptk: savedRow.nuptk ?? null,
        jabatan: (savedRow.jabatan as 'Kepala Sekolah' | 'Guru') || 'Guru',
        alamat: savedRow.alamat ?? data.alamat ?? '',
        no_whatsapp: savedRow.no_whatsapp ?? data.no_whatsapp ?? '',
        lembaga_id: resolvedLem.id,
        lembaga_nama: resolvedLem.nama,
        jenjang: resolvedLem.jenjang,
        kecamatan_id: resolvedLem.kecamatan_id || '',
        kecamatan_nama: resolvedLem.kecamatan_nama || '',
        created_at: savedRow.created_at ?? nowIso,
        updated_at: savedRow.updated_at ?? nowIso,
      };

      const currentList = loadFromStorage<PTK[]>('ptk', []);
      const filtered = currentList.filter(
        (p) => String(p.id) !== savedId && (!targetId || String(p.id) !== targetId)
      );
      filtered.unshift(savedPTK);
      saveToStorage('ptk', filtered);

      await this.addActivityLog(
        isUpdate ? 'UBAH_PTK' : 'TAMBAH_PTK',
        `${isUpdate ? 'Memperbarui' : 'Menambahkan'} data PTK: ${savedPTK.nama} (${resolvedLem.nama})`,
        user
      );
      await this.syncFromSupabase(true);

      return this.getPTKList().find((p) => String(p.id) === savedId) || savedPTK;
    }

    const list = loadFromStorage<PTK[]>('ptk', INITIAL_PTK);
    if (data.id) {
      const idx = list.findIndex((p) => String(p.id) === String(data.id));
      if (idx !== -1) {
        list[idx] = {
          ...list[idx],
          ...data,
          nuptk: cleanNuptk,
          lembaga_id: resolvedLem.id,
          lembaga_nama: resolvedLem.nama,
          jenjang: resolvedLem.jenjang,
          kecamatan_id: resolvedLem.kecamatan_id || '',
          kecamatan_nama: resolvedLem.kecamatan_nama || '',
          updated_at: nowIso,
        };
        saveToStorage('ptk', list);
        await this.addActivityLog(
          'UBAH_PTK',
          `Memperbarui data PTK: ${list[idx].nama}`,
          user
        );
        return list[idx];
      }
    }

    const newPTK: PTK = {
      id: `ptk-${Date.now()}`,
      nama: (data.nama || '').trim(),
      nuptk: cleanNuptk,
      jabatan: data.jabatan || 'Guru',
      alamat: (data.alamat || '').trim(),
      no_whatsapp: (data.no_whatsapp || '').trim(),
      lembaga_id: resolvedLem.id,
      lembaga_nama: resolvedLem.nama,
      jenjang: resolvedLem.jenjang,
      kecamatan_id: resolvedLem.kecamatan_id || '',
      kecamatan_nama: resolvedLem.kecamatan_nama || '',
      created_at: nowIso,
      updated_at: nowIso,
    };
    list.unshift(newPTK);
    saveToStorage('ptk', list);
    await this.addActivityLog(
      'TAMBAH_PTK',
      `Menambahkan data PTK: ${newPTK.nama}`,
      user
    );
    return newPTK;
  }

  static async deletePTK(id: string, user: UserProfile): Promise<boolean> {
    const role = normalizeRole(user.role);
    const resolvedUser =
      role === 'operator_sekolah' ? await this.ensureOperatorLembaga(user) : user;
    const operatorLembagaId =
      role === 'operator_sekolah' ? String(resolvedUser.lembaga_id || '') : '';
    if (role === 'operator_sekolah' && !operatorLembagaId) {
      throw new Error('Akun operator sekolah belum tertaut ke lembaga yang valid.');
    }

    const fallback = isSupabaseConfigured() ? [] : INITIAL_PTK;
    const list = loadFromStorage<PTK[]>('ptk', fallback);
    const item = list.find((p) => String(p.id) === String(id));
    if (role === 'operator_sekolah' && item && String(item.lembaga_id) !== operatorLembagaId) {
      throw new Error('Akses ditolak: data PTK ini bukan milik lembaga Anda.');
    }

    if (isSupabaseConfigured()) {
      const supabase = createClient();
      let targetNama = item?.nama || id;
      let targetLembagaId = item?.lembaga_id ? String(item.lembaga_id) : '';
      let targetLembagaNama = item?.lembaga_nama || '';

      if (isUuid(String(id))) {
        if (!item) {
          const { data: existingRow } = await supabase
            .from('ptk')
            .select('nama, lembaga_id')
            .eq('id', id)
            .maybeSingle();
          if (existingRow) {
            targetNama = existingRow.nama || targetNama;
            targetLembagaId = existingRow.lembaga_id ? String(existingRow.lembaga_id) : '';
          }
        }
        if (role === 'operator_sekolah' && targetLembagaId && targetLembagaId !== operatorLembagaId) {
          throw new Error('Akses ditolak: data PTK ini bukan milik lembaga Anda.');
        }

        let deleteQuery = supabase.from('ptk').delete().eq('id', id);
        if (role === 'operator_sekolah') {
          deleteQuery = deleteQuery.eq('lembaga_id', operatorLembagaId);
        }
        const { error } = await deleteQuery;
        if (error) {
          throw new Error(`Gagal menghapus data PTK di Supabase: ${error.message}`);
        }
      }

      const remaining = list.filter((p) => String(p.id) !== String(id));
      saveToStorage('ptk', remaining);
      await this.addActivityLog(
        'HAPUS_PTK',
        `Menghapus data PTK: ${targetNama}${targetLembagaNama ? ` (${targetLembagaNama})` : ''}`,
        user
      );
      await this.syncFromSupabase(true);
      return true;
    }

    if (!item) return false;
    const remaining = list.filter((p) => String(p.id) !== String(id));
    saveToStorage('ptk', remaining);
    await this.addActivityLog(
      'HAPUS_PTK',
      `Menghapus data PTK: ${item.nama} (${item.lembaga_nama})`,
      user
    );
    return true;
  }

  static async bulkUpsertPTK(
    validRows: ParsedPTKExcelRow[],
    invalidCount: number,
    lembagaId: string,
    mode: 'perbarui' | 'ganti_semua',
    fileName: string,
    user: UserProfile
  ): Promise<BulkImportResult> {
    const lem = await this.resolveTargetLembaga(lembagaId, user);
    const nowIso = new Date().toISOString();
    let insertedCount = 0;
    let updatedCount = 0;
    let skippedExistingCount = 0;
    const existingDetails: string[] = [];
    const seenBatchKeys = new Set<string>();

    const getPtkKey = (nuptk: string, nama: string) =>
      nuptk ? `nuptk::${nuptk.toLowerCase()}` : `nama::${nama.toLowerCase()}`;

    if (isSupabaseConfigured()) {
      const supabase = createClient();

      if (mode === 'ganti_semua') {
        const { error: deleteErr } = await supabase
          .from('ptk')
          .delete()
          .eq('lembaga_id', lem.id);
        if (deleteErr) {
          throw new Error(`Gagal menghapus data PTK lama di Supabase: ${deleteErr.message}`);
        }
      }

      const { data: existingRows, error: fetchErr } = await supabase
        .from('ptk')
        .select('id, nuptk, nama')
        .eq('lembaga_id', lem.id);
      if (fetchErr) {
        throw new Error(`Gagal membaca data PTK eksisting di Supabase: ${fetchErr.message}`);
      }

      const existing = (existingRows || []).map((row) => ({
        id: String(row.id),
        nuptk: row.nuptk ? String(row.nuptk).trim() : '',
        nama: String(row.nama || '').toLowerCase().trim(),
      }));

      const toUpdate: Array<{ id: string; payload: Record<string, any> }> = [];
      const toInsert: Array<Record<string, any>> = [];

      for (const row of validRows) {
        const cleanNuptk = normalizeOptionalNuptk(row.nuptk).digits;
        const cleanNama = String(row.nama || '').trim();
        const batchKey = getPtkKey(cleanNuptk, cleanNama);

        if (seenBatchKeys.has(batchKey)) {
          skippedExistingCount++;
          existingDetails.push(
            `Baris ${row.rowNumber} (${cleanNama}${cleanNuptk ? `, NUPTK: ${cleanNuptk}` : ''}) — Duplikat dalam file yang sama, otomatis dilewati.`
          );
          continue;
        }
        seenBatchKeys.add(batchKey);

        const match =
          mode !== 'ganti_semua'
            ? existing.find((item) =>
                cleanNuptk
                  ? item.nuptk.toLowerCase() === cleanNuptk.toLowerCase()
                  : item.nama === cleanNama.toLowerCase()
              )
            : undefined;

        if (match) {
          toUpdate.push({
            id: match.id,
            payload: {
              nama: cleanNama,
              nuptk: cleanNuptk || null,
              jabatan: row.jabatan || 'Guru',
              alamat: String(row.alamat || '').trim(),
              no_whatsapp: String(row.no_whatsapp || '').trim(),
              updated_at: nowIso,
            },
          });
          updatedCount++;
          existingDetails.push(
            `${cleanNama}${cleanNuptk ? ` (NUPTK: ${cleanNuptk})` : ''} — Sudah ada di ${lem.nama}, otomatis disesuaikan.`
          );
        } else {
          toInsert.push({
            nama: cleanNama,
            nuptk: cleanNuptk || null,
            jabatan: row.jabatan || 'Guru',
            alamat: String(row.alamat || '').trim(),
            no_whatsapp: String(row.no_whatsapp || '').trim(),
            lembaga_id: lem.id,
          });
          insertedCount++;
        }
      }

      for (let i = 0; i < toUpdate.length; i += 20) {
        const chunk = toUpdate.slice(i, i + 20);
        const results = await Promise.all(
          chunk.map((item) =>
            supabase.from('ptk').update(item.payload).eq('id', item.id)
          )
        );
        const failed = results.find((res) => res.error);
        if (failed?.error) {
          throw new Error(`Gagal memperbarui PTK di Supabase: ${failed.error.message}`);
        }
      }

      for (let i = 0; i < toInsert.length; i += 200) {
        const chunk = toInsert.slice(i, i + 200);
        const { error: insertErr } = await supabase.from('ptk').insert(chunk);
        if (insertErr) {
          throw new Error(`Gagal mengunggah batch PTK ke Supabase: ${insertErr.message}`);
        }
      }

      const processedCount = insertedCount + updatedCount;
      const { error: uploadLogErr } = await supabase.from('upload_log').insert({
        lembaga_id: lem.id,
        user_id: isUuid(user.id) ? user.id : null,
        user_nama: user.nama,
        nama_file: fileName,
        mode,
        baris_berhasil: processedCount,
        baris_gagal: invalidCount,
      });
      if (uploadLogErr) {
        console.warn('Upload log PTK Supabase warning:', uploadLogErr.message);
      }

      await this.addActivityLog(
        'UNGGAH_PTK',
        `Unggah file PTK ${fileName} (${insertedCount} baru, ${updatedCount + skippedExistingCount} sudah ada/dilewati, ${invalidCount} gagal) untuk ${lem.nama} [Mode: ${mode}]`,
        user
      );
      await this.syncFromSupabase(true);

      return {
        successCount: processedCount,
        insertedCount,
        updatedCount,
        skippedExistingCount,
        invalidCount,
        existingDetails,
      };
    }

    let list = loadFromStorage<PTK[]>('ptk', INITIAL_PTK);
    if (mode === 'ganti_semua') {
      list = list.filter((p) => String(p.lembaga_id) !== String(lem.id));
    }

    for (const row of validRows) {
      const cleanNuptk = normalizeOptionalNuptk(row.nuptk).digits;
      const cleanNama = String(row.nama || '').trim();
      const batchKey = getPtkKey(cleanNuptk, cleanNama);

      if (seenBatchKeys.has(batchKey)) {
        skippedExistingCount++;
        existingDetails.push(
          `Baris ${row.rowNumber} (${cleanNama}${cleanNuptk ? `, NUPTK: ${cleanNuptk}` : ''}) — Duplikat dalam file yang sama, otomatis dilewati.`
        );
        continue;
      }
      seenBatchKeys.add(batchKey);

      const existingIdx =
        mode !== 'ganti_semua'
          ? list.findIndex(
              (p) =>
                String(p.lembaga_id) === String(lem.id) &&
                (cleanNuptk
                  ? String(p.nuptk || '').toLowerCase() === cleanNuptk.toLowerCase()
                  : p.nama.toLowerCase().trim() === cleanNama.toLowerCase())
            )
          : -1;

      if (existingIdx !== -1) {
        list[existingIdx] = {
          ...list[existingIdx],
          nama: cleanNama,
          nuptk: cleanNuptk || null,
          jabatan: row.jabatan || 'Guru',
          alamat: String(row.alamat || '').trim(),
          no_whatsapp: String(row.no_whatsapp || '').trim(),
          updated_at: nowIso,
        };
        updatedCount++;
        existingDetails.push(
          `${cleanNama}${cleanNuptk ? ` (NUPTK: ${cleanNuptk})` : ''} — Sudah ada di ${lem.nama}, otomatis disesuaikan.`
        );
      } else {
        list.push({
          id: `ptk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          nama: cleanNama,
          nuptk: cleanNuptk || null,
          jabatan: row.jabatan || 'Guru',
          alamat: String(row.alamat || '').trim(),
          no_whatsapp: String(row.no_whatsapp || '').trim(),
          lembaga_id: lem.id,
          lembaga_nama: lem.nama,
          jenjang: lem.jenjang,
          kecamatan_id: lem.kecamatan_id || '',
          kecamatan_nama: lem.kecamatan_nama || '',
          created_at: nowIso,
          updated_at: nowIso,
        });
        insertedCount++;
      }
    }

    saveToStorage('ptk', list);

    const processedCount = insertedCount + updatedCount;
    const uploadLogs = loadFromStorage<UploadLog[]>('upload_logs', []);
    uploadLogs.unshift({
      id: `up-${Date.now()}`,
      lembaga_id: lem.id,
      lembaga_nama: lem.nama,
      user_id: user.id,
      user_nama: user.nama,
      nama_file: fileName,
      mode,
      baris_berhasil: processedCount,
      baris_gagal: invalidCount,
      created_at: nowIso,
    });
    saveToStorage('upload_logs', uploadLogs);

    await this.addActivityLog(
      'UNGGAH_PTK',
      `Unggah file PTK ${fileName} (${insertedCount} baru, ${updatedCount + skippedExistingCount} sudah ada/dilewati, ${invalidCount} gagal) untuk ${lem.nama} [Mode: ${mode}]`,
      user
    );

    return {
      successCount: processedCount,
      insertedCount,
      updatedCount,
      skippedExistingCount,
      invalidCount,
      existingDetails,
    };
  }

  static async bulkUpsertSiswa(
    validRows: ParsedExcelRow[],
    invalidCount: number,
    lembagaId: string,
    mode: 'perbarui' | 'ganti_semua',
    fileName: string,
    user: UserProfile
  ): Promise<BulkImportResult> {
    const lem = await this.resolveTargetLembaga(lembagaId, user);
    const nowIso = new Date().toISOString();
    let insertedCount = 0;
    let updatedCount = 0;
    let skippedExistingCount = 0;
    const existingDetails: string[] = [];
    const seenBatchKeys = new Set<string>();

    const getSiswaKey = (nisn: string, nama: string, tgl: string) =>
      nisn
        ? `nisn::${nisn.toLowerCase()}`
        : `nama::${nama.toLowerCase()}|tgl::${tgl}`;

    if (isSupabaseConfigured()) {
      const supabase = createClient();

      if (mode === 'ganti_semua') {
        const { error: deleteErr } = await supabase
          .from('siswa')
          .delete()
          .eq('lembaga_id', lem.id);
        if (deleteErr) {
          throw new Error(`Gagal menghapus data siswa lama di Supabase: ${deleteErr.message}`);
        }
      }

      const { data: existingRows, error: fetchErr } = await supabase
        .from('siswa')
        .select('id, nisn, nama, tanggal_lahir')
        .eq('lembaga_id', lem.id);
      if (fetchErr) {
        throw new Error(`Gagal membaca data siswa eksisting di Supabase: ${fetchErr.message}`);
      }

      const existing = (existingRows || []).map((row) => ({
        id: String(row.id),
        nisn: row.nisn ? String(row.nisn).trim() : '',
        nama: String(row.nama || '').toLowerCase().trim(),
        tanggal_lahir: String(row.tanggal_lahir || '').trim(),
      }));

      const toUpdate: Array<{ id: string; payload: Record<string, any> }> = [];
      const toInsert: Array<Record<string, any>> = [];

      for (const row of validRows) {
        const cleanNisn = row.nisn ? String(row.nisn).trim() : '';
        const cleanNama = String(row.nama || '').trim();
        const cleanTgl = String(row.tanggal_lahir || '').trim();
        const batchKey = getSiswaKey(cleanNisn, cleanNama, cleanTgl);

        if (seenBatchKeys.has(batchKey)) {
          skippedExistingCount++;
          existingDetails.push(
            `Baris ${row.rowNumber} (${cleanNama}${cleanNisn ? `, NISN: ${cleanNisn}` : `, Tgl Lahir: ${cleanTgl}`}) — Duplikat dalam file yang sama, otomatis dilewati.`
          );
          continue;
        }
        seenBatchKeys.add(batchKey);

        const match =
          mode !== 'ganti_semua'
            ? existing.find((item) =>
                cleanNisn
                  ? item.nisn.toLowerCase() === cleanNisn.toLowerCase()
                  : item.nama === cleanNama.toLowerCase() && item.tanggal_lahir === cleanTgl
              )
            : undefined;

        const cleanNamaAyah = normalizeOptionalText(row.nama_ayah);
        const cleanNamaIbu = normalizeOptionalText(row.nama_ibu);

        if (match) {
          toUpdate.push({
            id: match.id,
            payload: {
              nisn: cleanNisn || null,
              nama: cleanNama,
              tanggal_lahir: cleanTgl,
              alamat: String(row.alamat || '').trim(),
              nama_ayah: cleanNamaAyah || null,
              nama_ibu: cleanNamaIbu,
              updated_at: nowIso,
            },
          });
          updatedCount++;
          existingDetails.push(
            `${cleanNama}${cleanNisn ? ` (NISN: ${cleanNisn})` : ` (Lahir: ${cleanTgl})`} — Sudah ada di ${lem.nama}, otomatis disesuaikan.`
          );
        } else {
          toInsert.push({
            nisn: cleanNisn || null,
            nama: cleanNama,
            tanggal_lahir: cleanTgl,
            alamat: String(row.alamat || '').trim(),
            nama_ayah: cleanNamaAyah || null,
            nama_ibu: cleanNamaIbu,
            lembaga_id: lem.id,
          });
          insertedCount++;
        }
      }

      for (let i = 0; i < toUpdate.length; i += 20) {
        const chunk = toUpdate.slice(i, i + 20);
        const results = await Promise.all(
          chunk.map(async (item) => {
            const res = await supabase.from('siswa').update(item.payload).eq('id', item.id);
            if (res.error && isNamaAyahNotNullViolation(res.error)) {
              return supabase
                .from('siswa')
                .update({ ...item.payload, nama_ayah: item.payload.nama_ayah ?? '' })
                .eq('id', item.id);
            }
            return res;
          })
        );
        const failed = results.find((res) => res.error);
        if (failed?.error) {
          throw new Error(`Gagal memperbarui data siswa di Supabase: ${failed.error.message}`);
        }
      }

      for (let i = 0; i < toInsert.length; i += 200) {
        const chunk = toInsert.slice(i, i + 200);
        let { error: insertErr } = await supabase.from('siswa').insert(chunk);
        if (insertErr && isNamaAyahNotNullViolation(insertErr)) {
          const retryChunk = chunk.map((item) => ({
            ...item,
            nama_ayah: item.nama_ayah ?? '',
          }));
          const retry = await supabase.from('siswa').insert(retryChunk);
          insertErr = retry.error;
        }
        if (insertErr) {
          throw new Error(`Gagal mengunggah batch siswa ke Supabase: ${insertErr.message}`);
        }
      }

      const processedCount = insertedCount + updatedCount;
      const { error: uploadLogErr } = await supabase.from('upload_log').insert({
        lembaga_id: lem.id,
        user_id: isUuid(user.id) ? user.id : null,
        user_nama: user.nama,
        nama_file: fileName,
        mode,
        baris_berhasil: processedCount,
        baris_gagal: invalidCount,
      });
      if (uploadLogErr) {
        console.warn('Upload log siswa Supabase warning:', uploadLogErr.message);
      }

      await this.syncLembagaStatsInSupabase(supabase, lem.id, nowIso);
      await this.addActivityLog(
        'UNGGAH_DATA',
        `Unggah file ${fileName} (${insertedCount} baru, ${updatedCount + skippedExistingCount} sudah ada/dilewati, ${invalidCount} gagal) untuk ${lem.nama} [Mode: ${mode}]`,
        user
      );
      await this.syncFromSupabase(true);

      return {
        successCount: processedCount,
        insertedCount,
        updatedCount,
        skippedExistingCount,
        invalidCount,
        existingDetails,
      };
    }

    let list = loadFromStorage<Siswa[]>('siswa', INITIAL_SISWA);
    if (mode === 'ganti_semua') {
      list = list.filter((s) => String(s.lembaga_id) !== String(lem.id));
    }

    for (const row of validRows) {
      const cleanNisn = row.nisn ? String(row.nisn).trim() : '';
      const cleanNama = String(row.nama || '').trim();
      const cleanTgl = String(row.tanggal_lahir || '').trim();
      const batchKey = getSiswaKey(cleanNisn, cleanNama, cleanTgl);

      if (seenBatchKeys.has(batchKey)) {
        skippedExistingCount++;
        existingDetails.push(
          `Baris ${row.rowNumber} (${cleanNama}${cleanNisn ? `, NISN: ${cleanNisn}` : `, Tgl Lahir: ${cleanTgl}`}) — Duplikat dalam file yang sama, otomatis dilewati.`
        );
        continue;
      }
      seenBatchKeys.add(batchKey);

      let existingIdx = -1;
      if (mode !== 'ganti_semua') {
        if (cleanNisn) {
          existingIdx = list.findIndex(
            (s) =>
              String(s.lembaga_id) === String(lem.id) &&
              String(s.nisn || '').toLowerCase() === cleanNisn.toLowerCase()
          );
        } else {
          existingIdx = list.findIndex(
            (s) =>
              String(s.lembaga_id) === String(lem.id) &&
              s.nama.toLowerCase().trim() === cleanNama.toLowerCase() &&
              s.tanggal_lahir === cleanTgl
          );
        }
      }

      const cleanNamaAyah = normalizeOptionalText(row.nama_ayah);
      const cleanNamaIbu = normalizeOptionalText(row.nama_ibu);

      if (existingIdx !== -1) {
        list[existingIdx] = {
          ...list[existingIdx],
          nisn: cleanNisn || null,
          nama: cleanNama,
          tanggal_lahir: cleanTgl,
          alamat: row.alamat,
          nama_ayah: cleanNamaAyah || null,
          nama_ibu: cleanNamaIbu,
          updated_at: nowIso,
        };
        updatedCount++;
        existingDetails.push(
          `${cleanNama}${cleanNisn ? ` (NISN: ${cleanNisn})` : ` (Lahir: ${cleanTgl})`} — Sudah ada di ${lem.nama}, otomatis disesuaikan.`
        );
      } else {
        list.push({
          id: `sis-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          nisn: cleanNisn || null,
          nama: cleanNama,
          tanggal_lahir: cleanTgl,
          alamat: row.alamat,
          nama_ayah: cleanNamaAyah || null,
          nama_ibu: cleanNamaIbu,
          lembaga_id: lem.id,
          lembaga_nama: lem.nama,
          jenjang: lem.jenjang,
          kecamatan_id: lem.kecamatan_id || '',
          kecamatan_nama: lem.kecamatan_nama || '',
          created_at: nowIso,
          updated_at: nowIso,
        });
        insertedCount++;
      }
    }

    saveToStorage('siswa', list);

    const lemList = loadFromStorage<Lembaga[]>('lembaga', INITIAL_LEMBAGA);
    const targetLemIdx = lemList.findIndex((l) => String(l.id) === String(lem.id));
    if (targetLemIdx !== -1) {
      lemList[targetLemIdx].last_upload = nowIso;
      lemList[targetLemIdx].total_siswa = list.filter(
        (s) => String(s.lembaga_id) === String(lem.id)
      ).length;
      saveToStorage('lembaga', lemList);
    }

    const processedCount = insertedCount + updatedCount;
    const uploadLogs = loadFromStorage<UploadLog[]>('upload_logs', []);
    uploadLogs.unshift({
      id: `up-${Date.now()}`,
      lembaga_id: lem.id,
      lembaga_nama: lem.nama,
      user_id: user.id,
      user_nama: user.nama,
      nama_file: fileName,
      mode,
      baris_berhasil: processedCount,
      baris_gagal: invalidCount,
      created_at: nowIso,
    });
    saveToStorage('upload_logs', uploadLogs);

    await this.addActivityLog(
      'UNGGAH_DATA',
      `Unggah file ${fileName} (${insertedCount} baru, ${updatedCount + skippedExistingCount} sudah ada/dilewati, ${invalidCount} gagal) untuk ${lem.nama} [Mode: ${mode}]`,
      user
    );

    return {
      successCount: processedCount,
      insertedCount,
      updatedCount,
      skippedExistingCount,
      invalidCount,
      existingDetails,
    };
  }

  static async bulkUpsertLembaga(
    validRows: ParsedLembagaExcelRow[],
    invalidCount: number,
    fileName: string,
    user: UserProfile,
    mode: 'lewati' | 'perbarui' = 'lewati'
  ): Promise<BulkImportResult> {
    if (normalizeRole(user.role) !== 'admin_dinas') {
      throw new Error('Hanya Admin Dinas yang dapat mengimpor data lembaga.');
    }

    const nowIso = new Date().toISOString();
    let insertedCount = 0;
    let updatedCount = 0;
    let skippedExistingCount = 0;
    const existingDetails: string[] = [];
    const seenBatchKeys = new Set<string>();

    if (isSupabaseConfigured()) {
      const supabase = createClient();

      const { data: existingRows, error: fetchErr } = await supabase
        .from('lembaga')
        .select('id, nama, npsn, kecamatan_id');
      if (fetchErr) {
        throw new Error(`Gagal membaca data lembaga eksisting: ${fetchErr.message}`);
      }

      const existing = (existingRows || []).map((row) => ({
        id: String(row.id),
        nama: String(row.nama || '').toLowerCase().trim(),
        npsn: row.npsn ? String(row.npsn).trim() : '',
        kecamatan_id: String(row.kecamatan_id || ''),
      }));

      const toUpdate: Array<{ id: string; payload: Record<string, any> }> = [];
      const toInsert: Array<Record<string, any>> = [];

      for (const row of validRows) {
        const cleanNama = String(row.nama || '').trim();
        const cleanNpsn = String(row.npsn || '').trim();
        const resolvedKec = await this.resolveKecamatan(
          null,
          row.kecamatan_nama,
          cleanNama
        );

        const batchKey = cleanNpsn
          ? `npsn::${cleanNpsn.toLowerCase()}`
          : `lem::${resolvedKec.id}::${cleanNama.toLowerCase()}`;

        if (seenBatchKeys.has(batchKey)) {
          skippedExistingCount++;
          existingDetails.push(
            `Baris ${row.rowNumber} (${cleanNama}${cleanNpsn ? `, NPSN: ${cleanNpsn}` : ''}) — Duplikat dalam file yang sama, otomatis dilewati.`
          );
          continue;
        }
        seenBatchKeys.add(batchKey);

        const match = existing.find((item) =>
          cleanNpsn
            ? item.npsn.toLowerCase() === cleanNpsn.toLowerCase()
            : item.kecamatan_id === resolvedKec.id &&
              item.nama === cleanNama.toLowerCase()
        );

        if (match) {
          if (mode === 'perbarui') {
            toUpdate.push({
              id: match.id,
              payload: {
                nama: cleanNama,
                npsn: cleanNpsn || null,
                jenjang: row.jenjang || 'TK',
                kecamatan_id: resolvedKec.id,
                desa: String(row.desa || '-').trim(),
                alamat: String(row.alamat || '-').trim(),
                status: row.status === 'Negeri' ? 'Negeri' : 'Swasta',
                kontak: String(row.kontak || '').trim() || null,
                updated_at: nowIso,
              },
            });
            updatedCount++;
            existingDetails.push(
              `${cleanNama} (Kec. ${resolvedKec.nama}${cleanNpsn ? `, NPSN: ${cleanNpsn}` : ''}) — Sudah ada di Supabase, profil otomatis disesuaikan.`
            );
          } else {
            skippedExistingCount++;
            existingDetails.push(
              `${cleanNama} (Kec. ${resolvedKec.nama}${cleanNpsn ? `, NPSN: ${cleanNpsn}` : ''}) — Sudah terdaftar di Supabase, otomatis dilewati.`
            );
          }
        } else {
          toInsert.push({
            nama: cleanNama,
            npsn: cleanNpsn || null,
            jenjang: row.jenjang || 'TK',
            kecamatan_id: resolvedKec.id,
            desa: String(row.desa || '-').trim(),
            alamat: String(row.alamat || '-').trim(),
            status: row.status === 'Negeri' ? 'Negeri' : 'Swasta',
            kontak: String(row.kontak || '').trim() || null,
            aktif: true,
            total_siswa: 0,
          });
          insertedCount++;
        }
      }

      for (let i = 0; i < toUpdate.length; i += 20) {
        const chunk = toUpdate.slice(i, i + 20);
        const results = await Promise.all(
          chunk.map((item) =>
            supabase.from('lembaga').update(item.payload).eq('id', item.id)
          )
        );
        const failed = results.find((res) => res.error);
        if (failed?.error) {
          throw new Error(`Gagal memperbarui lembaga di Supabase: ${failed.error.message}`);
        }
      }

      for (let i = 0; i < toInsert.length; i += 100) {
        const chunk = toInsert.slice(i, i + 100);
        const { error: insertErr } = await supabase.from('lembaga').insert(chunk);
        if (insertErr) {
          throw new Error(`Gagal menyimpan lembaga baru ke Supabase: ${insertErr.message}`);
        }
      }

      await this.addActivityLog(
        'UNGGAH_LEMBAGA',
        `Impor lembaga ${fileName}: ${insertedCount} baru disimpan, ${updatedCount} disesuaikan, ${skippedExistingCount} sudah ada dilewati, ${invalidCount} format error [Mode: ${mode}]`,
        user
      );
      await this.syncFromSupabase(true);

      return {
        successCount: insertedCount + updatedCount,
        insertedCount,
        updatedCount,
        skippedExistingCount,
        invalidCount,
        existingDetails,
      };
    }

    const list = loadFromStorage<Lembaga[]>('lembaga', INITIAL_LEMBAGA);
    for (const row of validRows) {
      const cleanNama = String(row.nama || '').trim();
      const cleanNpsn = String(row.npsn || '').trim();
      const resolvedKec = await this.resolveKecamatan(
        null,
        row.kecamatan_nama,
        cleanNama
      );
      const batchKey = cleanNpsn
        ? `npsn::${cleanNpsn.toLowerCase()}`
        : `lem::${resolvedKec.id}::${cleanNama.toLowerCase()}`;

      if (seenBatchKeys.has(batchKey)) {
        skippedExistingCount++;
        existingDetails.push(
          `Baris ${row.rowNumber} (${cleanNama}) — Duplikat dalam file, otomatis dilewati.`
        );
        continue;
      }
      seenBatchKeys.add(batchKey);

      const matchIdx = list.findIndex((item) =>
        cleanNpsn
          ? String(item.npsn || '').toLowerCase() === cleanNpsn.toLowerCase()
          : String(item.kecamatan_id) === String(resolvedKec.id) &&
            item.nama.toLowerCase().trim() === cleanNama.toLowerCase()
      );

      if (matchIdx !== -1) {
        if (mode === 'perbarui') {
          list[matchIdx] = {
            ...list[matchIdx],
            nama: cleanNama,
            npsn: cleanNpsn || list[matchIdx].npsn,
            jenjang: row.jenjang || list[matchIdx].jenjang,
            kecamatan_id: resolvedKec.id,
            kecamatan_nama: resolvedKec.nama,
            desa: String(row.desa || '-').trim(),
            alamat: String(row.alamat || '-').trim(),
            status: row.status === 'Negeri' ? 'Negeri' : 'Swasta',
            kontak: String(row.kontak || '').trim(),
          };
          updatedCount++;
          existingDetails.push(
            `${cleanNama} (Kec. ${resolvedKec.nama}) — Sudah ada, otomatis disesuaikan.`
          );
        } else {
          skippedExistingCount++;
          existingDetails.push(
            `${cleanNama} (Kec. ${resolvedKec.nama}) — Sudah ada, otomatis dilewati.`
          );
        }
      } else {
        list.push({
          id: `lem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          nama: cleanNama,
          npsn: cleanNpsn,
          jenjang: row.jenjang || 'TK',
          kecamatan_id: resolvedKec.id,
          kecamatan_nama: resolvedKec.nama,
          desa: String(row.desa || '-').trim(),
          alamat: String(row.alamat || '-').trim(),
          status: row.status === 'Negeri' ? 'Negeri' : 'Swasta',
          kontak: String(row.kontak || '').trim(),
          total_siswa: 0,
          last_upload: null,
          aktif: true,
        });
        insertedCount++;
      }
    }

    saveToStorage('lembaga', list);
    await this.addActivityLog(
      'UNGGAH_LEMBAGA',
      `Impor lembaga ${fileName}: ${insertedCount} baru, ${updatedCount} disesuaikan, ${skippedExistingCount} dilewati`,
      user
    );

    return {
      successCount: insertedCount + updatedCount,
      insertedCount,
      updatedCount,
      skippedExistingCount,
      invalidCount,
      existingDetails,
    };
  }

  static async bulkUpsertKecamatan(
    validRows: ParsedKecamatanExcelRow[],
    invalidCount: number,
    fileName: string,
    user: UserProfile
  ): Promise<BulkImportResult> {
    if (normalizeRole(user.role) !== 'admin_dinas') {
      throw new Error('Hanya Admin Dinas yang dapat mengimpor data kecamatan.');
    }

    let insertedCount = 0;
    let skippedExistingCount = 0;
    const existingDetails: string[] = [];
    const seenSlugs = new Set<string>();

    if (isSupabaseConfigured()) {
      const supabase = createClient();
      const { data: existingRows, error: fetchErr } = await supabase
        .from('kecamatan')
        .select('id, nama');
      if (fetchErr) {
        throw new Error(`Gagal membaca data kecamatan eksisting: ${fetchErr.message}`);
      }

      const existingSlugs = new Set(
        (existingRows || []).map((row) => normalizeKecamatanSlug(String(row.nama || '')))
      );

      const toInsert: Array<{ nama: string }> = [];

      for (const row of validRows) {
        const cleanNama = String(row.nama || '')
          .replace(/^kec\.?\s+/i, '')
          .replace(/^kecamatan\s+/i, '')
          .trim();
        const slug = normalizeKecamatanSlug(cleanNama);

        if (!slug) continue;

        if (seenSlugs.has(slug)) {
          skippedExistingCount++;
          existingDetails.push(
            `Baris ${row.rowNumber} (Kec. ${cleanNama}) — Duplikat dalam file yang sama, otomatis dilewati.`
          );
          continue;
        }
        seenSlugs.add(slug);

        if (existingSlugs.has(slug)) {
          skippedExistingCount++;
          existingDetails.push(
            `Kec. ${cleanNama} — Sudah terdaftar di Supabase, otomatis dilewati.`
          );
        } else {
          existingSlugs.add(slug);
          toInsert.push({ nama: cleanNama });
          insertedCount++;
        }
      }

      if (toInsert.length > 0) {
        const { error: insertErr } = await supabase
          .from('kecamatan')
          .insert(toInsert);
        if (insertErr) {
          throw new Error(`Gagal menyimpan kecamatan baru ke Supabase: ${insertErr.message}`);
        }
      }

      await this.addActivityLog(
        'UNGGAH_KECAMATAN',
        `Impor kecamatan ${fileName}: ${insertedCount} baru disimpan, ${skippedExistingCount} sudah ada dilewati, ${invalidCount} gagal`,
        user
      );
      await this.syncFromSupabase(true);

      return {
        successCount: insertedCount,
        insertedCount,
        updatedCount: 0,
        skippedExistingCount,
        invalidCount,
        existingDetails,
      };
    }

    const list = this.getKecamatan();
    const existingSlugs = new Set(list.map((k) => normalizeKecamatanSlug(k.nama)));
    for (const row of validRows) {
      const cleanNama = String(row.nama || '').trim();
      const slug = normalizeKecamatanSlug(cleanNama);
      if (!slug) continue;
      if (seenSlugs.has(slug)) {
        skippedExistingCount++;
        existingDetails.push(
          `Baris ${row.rowNumber} (Kec. ${cleanNama}) — Duplikat dalam file, otomatis dilewati.`
        );
        continue;
      }
      seenSlugs.add(slug);

      if (existingSlugs.has(slug)) {
        skippedExistingCount++;
        existingDetails.push(`Kec. ${cleanNama} — Sudah terdaftar, otomatis dilewati.`);
      } else {
        existingSlugs.add(slug);
        list.push({ id: `kec-${slug}`, nama: cleanNama });
        insertedCount++;
      }
    }

    saveToStorage('kecamatan', list);
    await this.addActivityLog(
      'UNGGAH_KECAMATAN',
      `Impor kecamatan ${fileName}: ${insertedCount} baru, ${skippedExistingCount} dilewati`,
      user
    );

    return {
      successCount: insertedCount,
      insertedCount,
      updatedCount: 0,
      skippedExistingCount,
      invalidCount,
      existingDetails,
    };
  }

  static getUploadLogs(lembagaId?: string): UploadLog[] {
    const list = loadFromStorage<UploadLog[]>('upload_logs', []);
    if (lembagaId) {
      return list.filter((u) => String(u.lembaga_id) === String(lembagaId));
    }
    return list;
  }

  static getActivityLogs(): ActivityLog[] {
    return loadFromStorage<ActivityLog[]>('activity_logs', []);
  }

  static async addActivityLog(
    aksi: string,
    detail: string,
    user: UserProfile
  ): Promise<void> {
    let createdId = `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    let createdAt = new Date().toISOString();

    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient();
        const { data: insertedLog, error } = await supabase
          .from('activity_log')
          .insert({
            user_id: isUuid(user.id) ? user.id : null,
            user_nama: user.nama,
            user_role: user.role,
            aksi,
            detail,
          })
          .select('id, created_at')
          .single();
        if (!error && insertedLog?.id) {
          createdId = String(insertedLog.id);
          createdAt = insertedLog.created_at || createdAt;
        }
      } catch (e) {
        console.warn('Activity log sync:', e);
      }
    }

    const list = loadFromStorage<ActivityLog[]>('activity_logs', []);
    const newLog: ActivityLog = {
      id: createdId,
      user_id: user.id,
      user_nama: user.nama,
      user_role: user.role,
      aksi,
      detail,
      created_at: createdAt,
    };
    list.unshift(newLog);
    saveToStorage('activity_logs', list.slice(0, 100));
  }

  static getStats(user: UserProfile) {
    const role = normalizeRole(user.role);
    let lembagaList = this.getLembagaList();
    let siswaList = this.getSiswaList();

    if (role === 'admin_kecamatan') {
      const kecId = user.kecamatan_id ? String(user.kecamatan_id) : '';
      const adminScope = normalizeAdminKecamatanScope(user.jenjang_scope);
      const lembagaById = new Map(lembagaList.map((l) => [String(l.id), l]));
      lembagaList = kecId
        ? lembagaList.filter(
            (l) =>
              String(l.kecamatan_id) === kecId &&
              isJenjangAllowedForScope(l.jenjang, adminScope)
          )
        : [];
      const allowedLembagaIds = new Set(lembagaList.map((l) => String(l.id)));
      siswaList = kecId
        ? siswaList.filter((s) => {
            const matchKec =
              String(s.kecamatan_id) === kecId ||
              allowedLembagaIds.has(String(s.lembaga_id));
            if (!matchKec) return false;
            if (!adminScope) return true;
            const resolvedJenjang =
              s.jenjang || lembagaById.get(String(s.lembaga_id))?.jenjang;
            return resolvedJenjang
              ? isJenjangAllowedForScope(resolvedJenjang, adminScope)
              : allowedLembagaIds.has(String(s.lembaga_id));
          })
        : [];
    } else if (role === 'operator_sekolah') {
      const lemId = user.lembaga_id ? String(user.lembaga_id) : '';
      lembagaList = lemId
        ? lembagaList.filter((l) => String(l.id) === lemId)
        : [];
      siswaList = lemId
        ? siswaList.filter((s) => String(s.lembaga_id) === lemId)
        : [];
    }

    const totalLembaga = lembagaList.length;
    const totalSiswa = siswaList.length;
    const siswaTK = siswaList.filter((s) => s.jenjang === 'TK').length;
    const siswaPAUD = siswaList.filter(
      (s) => s.jenjang === 'PAUD' || s.jenjang === 'KB'
    ).length;
    const siswaPosyandu = siswaList.filter(
      (s) => s.jenjang === 'Posyandu' || s.jenjang === 'SPS'
    ).length;

    const lembagaSudahUnggah = lembagaList.filter(
      (l) => Boolean(l.last_upload) || Number(l.total_siswa ?? 0) > 0
    ).length;
    const lembagaBelumUnggah = totalLembaga - lembagaSudahUnggah;

    return {
      totalLembaga,
      totalSiswa,
      siswaTK,
      siswaPAUD,
      siswaPosyandu,
      lembagaSudahUnggah,
      lembagaBelumUnggah,
      persenSudahUnggah:
        totalLembaga > 0
          ? Math.round((lembagaSudahUnggah / totalLembaga) * 100)
          : 0,
    };
  }
}