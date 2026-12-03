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
  normalizeRole,
} from './types';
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
    const email = `korwil.${slug}@boyolali.go.id`;
    map[email] = {
      id: `usr-${kec.id}`,
      email,
      nama: `Admin Kecamatan ${kec.nama}`,
      role: 'admin_kecamatan',
      kecamatan_id: kec.id,
      kecamatan_nama: kec.nama,
      lembaga_id: null,
      lembaga_nama: null,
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
    val
  );
}

export class AppDataStore {
  static getCurrentUser(): UserProfile {
    return loadFromStorage<UserProfile>('current_user', DEMO_PROFILES.admin);
  }

  static async setCurrentUser(user: UserProfile): Promise<void> {
    saveToStorage('current_user', user);
    await this.addActivityLog(
      'LOGIN',
      `User ${user.nama} (${user.role}) masuk ke aplikasi`,
      user
    );
  }

  static async syncFromSupabase(): Promise<void> {
    if (!isSupabaseConfigured()) return;
    try {
      const supabase = createClient();

      const { data: kecData, error: kecErr } = await supabase
        .from('kecamatan')
        .select('*')
        .order('nama', { ascending: true });
      if (!kecErr && Array.isArray(kecData) && kecData.length > 0) {
        saveToStorage('kecamatan', kecData);
      }

      const { data: lemData, error: lemErr } = await supabase
        .from('lembaga')
        .select('*, kecamatan:kecamatan_id (nama)');
      if (!lemErr && Array.isArray(lemData)) {
        const localLem = loadFromStorage<Lembaga[]>('lembaga', INITIAL_LEMBAGA);
        const mergedMap = new Map<string, Lembaga>();
        localLem.forEach((item) => mergedMap.set(String(item.id), item));
        lemData.forEach((row: any) => {
          mergedMap.set(String(row.id), {
            id: String(row.id),
            nama: row.nama,
            npsn: row.npsn ?? null,
            jenjang: row.jenjang || 'TK',
            kecamatan_id: row.kecamatan_id ? String(row.kecamatan_id) : '',
            kecamatan_nama: row.kecamatan?.nama || row.kecamatan_nama || '',
            desa: row.desa || '',
            alamat: row.alamat || '',
            status: row.status || 'Swasta',
            kontak: row.kontak ?? null,
            aktif: row.aktif !== undefined ? Boolean(row.aktif) : true,
            created_at: row.created_at,
            updated_at: row.updated_at,
            last_upload: row.last_upload ?? null,
          });
        });
        saveToStorage('lembaga', Array.from(mergedMap.values()));
      }

      const { data: sisData, error: sisErr } = await supabase
        .from('siswa')
        .select(
          '*, lembaga:lembaga_id (nama, jenjang, kecamatan_id, kecamatan:kecamatan_id (nama))'
        );
      if (!sisErr && Array.isArray(sisData)) {
        const localSis = loadFromStorage<Siswa[]>('siswa', INITIAL_SISWA);
        const mergedSisMap = new Map<string, Siswa>();
        localSis.forEach((item) => mergedSisMap.set(String(item.id), item));
        sisData.forEach((row: any) => {
          mergedSisMap.set(String(row.id), {
            id: String(row.id),
            nisn: row.nisn ?? null,
            nama: row.nama,
            tanggal_lahir: row.tanggal_lahir,
            alamat: row.alamat || '',
            nama_ayah: row.nama_ayah || '',
            nama_ibu: row.nama_ibu || '',
            lembaga_id: row.lembaga_id ? String(row.lembaga_id) : '',
            lembaga_nama: row.lembaga?.nama || '',
            jenjang: row.lembaga?.jenjang || 'TK',
            kecamatan_id: row.lembaga?.kecamatan_id
              ? String(row.lembaga.kecamatan_id)
              : '',
            kecamatan_nama: row.lembaga?.kecamatan?.nama || '',
            created_at: row.created_at,
            updated_at: row.updated_at,
          });
        });
        saveToStorage('siswa', Array.from(mergedSisMap.values()));
      }

      const { data: ptkData, error: ptkErr } = await supabase
        .from('ptk')
        .select(
          '*, lembaga:lembaga_id (nama, jenjang, kecamatan_id, kecamatan:kecamatan_id (nama))'
        );
      if (!ptkErr && Array.isArray(ptkData)) {
        const localPtk = loadFromStorage<PTK[]>('ptk', INITIAL_PTK);
        const mergedPtkMap = new Map<string, PTK>();
        localPtk.forEach((item) => mergedPtkMap.set(String(item.id), item));
        ptkData.forEach((row: any) => {
          mergedPtkMap.set(String(row.id), {
            id: String(row.id),
            nama: row.nama,
            nuptk: row.nuptk ?? null,
            jabatan: row.jabatan || 'Guru',
            alamat: row.alamat || '',
            no_whatsapp: row.no_whatsapp || '',
            lembaga_id: row.lembaga_id ? String(row.lembaga_id) : '',
            lembaga_nama: row.lembaga?.nama || '',
            jenjang: row.lembaga?.jenjang || 'TK',
            kecamatan_id: row.lembaga?.kecamatan_id
              ? String(row.lembaga.kecamatan_id)
              : '',
            kecamatan_nama: row.lembaga?.kecamatan?.nama || '',
            created_at: row.created_at,
            updated_at: row.updated_at,
          });
        });
        saveToStorage('ptk', Array.from(mergedPtkMap.values()));
      }

      const { data: actData, error: actErr } = await supabase
        .from('activity_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (!actErr && Array.isArray(actData)) {
        saveToStorage('activity_logs', actData);
      }
    } catch (e) {
      console.warn('syncFromSupabase warning:', e);
    }
  }

  static getKecamatan(): Kecamatan[] {
    return loadFromStorage<Kecamatan[]>('kecamatan', INITIAL_KECAMATAN);
  }

  static getLembagaList(filter?: {
    kecamatan_id?: string;
    jenjang?: string;
    q?: string;
  }): Lembaga[] {
    const all = loadFromStorage<Lembaga[]>('lembaga', INITIAL_LEMBAGA);
    const siswaList = this.getSiswaList();

    const enriched = all.map((lem) => {
      const count = siswaList.filter(
        (s) => String(s.lembaga_id) === String(lem.id)
      ).length;
      return { ...lem, total_siswa: count };
    });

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

  static async addLembaga(data: Partial<Lembaga>): Promise<Lembaga> {
    const user = this.getCurrentUser();
    return await this.saveLembaga(data, user);
  }

  static async saveLembaga(
    data: Partial<Lembaga>,
    user: UserProfile
  ): Promise<Lembaga> {
    const list = loadFromStorage<Lembaga[]>('lembaga', INITIAL_LEMBAGA);
    const kecList = this.getKecamatan();
    const kec = kecList.find((k) => String(k.id) === String(data.kecamatan_id));

    if (data.id) {
      const index = list.findIndex((l) => String(l.id) === String(data.id));
      if (index !== -1) {
        if (isSupabaseConfigured() && isUuid(String(data.id))) {
          const supabase = createClient();
          const { error } = await supabase
            .from('lembaga')
            .update({
              nama: data.nama,
              npsn: data.npsn ?? null,
              jenjang: data.jenjang,
              desa: data.desa,
              alamat: data.alamat,
              status: data.status,
              kontak: data.kontak ?? null,
              aktif: data.aktif !== undefined ? data.aktif : true,
              updated_at: new Date().toISOString(),
            })
            .eq('id', data.id);
          if (error) console.warn('Supabase lembaga update error:', error.message);
        }

        list[index] = {
          ...list[index],
          ...data,
          kecamatan_nama: kec ? kec.nama : list[index].kecamatan_nama,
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

    let createdId = data.id || `lem-${Date.now()}`;
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      const insertPayload: Record<string, any> = {
        nama: data.nama || 'Lembaga Baru',
        npsn: data.npsn || null,
        jenjang: data.jenjang || 'TK',
        desa: data.desa || '',
        alamat: data.alamat || '',
        status: data.status || 'Swasta',
        kontak: data.kontak || null,
        aktif: data.aktif !== undefined ? data.aktif : true,
      };
      if (isUuid(data.kecamatan_id)) {
        insertPayload.kecamatan_id = data.kecamatan_id;
      }

      const { data: insertedRow, error } = await supabase
        .from('lembaga')
        .insert(insertPayload)
        .select()
        .single();

      if (!error && insertedRow?.id) {
        createdId = String(insertedRow.id);
      } else if (error) {
        console.warn('Supabase lembaga insert error:', error.message);
      }
    }

    const newLembaga: Lembaga = {
      id: createdId,
      nama: data.nama || 'Lembaga Baru',
      npsn: data.npsn || null,
      jenjang: data.jenjang || 'TK',
      kecamatan_id: data.kecamatan_id || 'kec-boyolali',
      kecamatan_nama: kec?.nama || data.kecamatan_nama || 'Boyolali',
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

  static getSiswaList(filter?: {
    kecamatan_id?: string;
    lembaga_id?: string;
    jenjang?: string;
    q?: string;
  }): Siswa[] {
    let list = loadFromStorage<Siswa[]>('siswa', INITIAL_SISWA);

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
          s.nama_ayah.toLowerCase().includes(q) ||
          s.nama_ibu.toLowerCase().includes(q)
      );
    }

    return list;
  }

  static async saveSiswa(
    data: Partial<Siswa>,
    user: UserProfile
  ): Promise<Siswa> {
    const list = loadFromStorage<Siswa[]>('siswa', INITIAL_SISWA);
    const lem = this.getLembagaById(data.lembaga_id || '');

    if (data.id) {
      const idx = list.findIndex((s) => String(s.id) === String(data.id));
      if (idx !== -1) {
        const nextLembagaId = data.lembaga_id || list[idx].lembaga_id;
        if (isSupabaseConfigured() && isUuid(String(data.id))) {
          const supabase = createClient();
          const updatePayload: Record<string, any> = {
            nisn: data.nisn ?? null,
            nama: data.nama,
            tanggal_lahir: data.tanggal_lahir,
            alamat: data.alamat,
            nama_ayah: data.nama_ayah,
            nama_ibu: data.nama_ibu,
            updated_at: new Date().toISOString(),
          };
          if (isUuid(nextLembagaId)) {
            updatePayload.lembaga_id = nextLembagaId;
          }
          const { error } = await supabase
            .from('siswa')
            .update(updatePayload)
            .eq('id', data.id);
          if (error) console.warn('Supabase siswa update error:', error.message);
        }

        list[idx] = {
          ...list[idx],
          ...data,
          lembaga_id: nextLembagaId,
          lembaga_nama: lem?.nama ?? list[idx].lembaga_nama,
          jenjang: lem?.jenjang ?? list[idx].jenjang,
          kecamatan_id: lem?.kecamatan_id ?? list[idx].kecamatan_id ?? undefined,
          kecamatan_nama: lem?.kecamatan_nama ?? list[idx].kecamatan_nama ?? undefined,
          updated_at: new Date().toISOString(),
        };
        saveToStorage('siswa', list);
        void this.addActivityLog(
          'UBAH_SISWA',
          `Memperbarui data peserta didik: ${list[idx].nama}`,
          user
        );
        return list[idx];
      }
    }

    let createdId = `sis-${Date.now()}`;
    if (isSupabaseConfigured() && isUuid(data.lembaga_id)) {
      const supabase = createClient();
      const { data: insertedRow, error } = await supabase
        .from('siswa')
        .insert({
          nisn: data.nisn || null,
          nama: data.nama || '',
          tanggal_lahir: data.tanggal_lahir || '',
          alamat: data.alamat || '',
          nama_ayah: data.nama_ayah || '',
          nama_ibu: data.nama_ibu || '',
          lembaga_id: data.lembaga_id,
        })
        .select()
        .single();
      if (!error && insertedRow?.id) {
        createdId = String(insertedRow.id);
      } else if (error) {
        console.warn('Supabase siswa insert error:', error.message);
      }
    }

    const newSiswa: Siswa = {
      id: createdId,
      nisn: data.nisn || null,
      nama: data.nama || '',
      tanggal_lahir: data.tanggal_lahir || '',
      alamat: data.alamat || '',
      nama_ayah: data.nama_ayah || '',
      nama_ibu: data.nama_ibu || '',
      lembaga_id: data.lembaga_id || '',
      lembaga_nama: lem?.nama || data.lembaga_nama || '',
      jenjang: lem?.jenjang || data.jenjang || 'TK',
      kecamatan_id: lem?.kecamatan_id || data.kecamatan_id || '',
      kecamatan_nama: lem?.kecamatan_nama || data.kecamatan_nama || '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    list.unshift(newSiswa);
    saveToStorage('siswa', list);
    void this.addActivityLog(
      'TAMBAH_SISWA',
      `Menambahkan manual peserta didik: ${newSiswa.nama}`,
      user
    );
    return newSiswa;
  }

  static async deleteSiswa(id: string, user: UserProfile): Promise<boolean> {
    const list = loadFromStorage<Siswa[]>('siswa', INITIAL_SISWA);
    const item = list.find((s) => String(s.id) === String(id));
    if (!item) return false;

    if (isSupabaseConfigured() && isUuid(String(id))) {
      const supabase = createClient();
      const { error } = await supabase.from('siswa').delete().eq('id', id);
      if (error) console.warn('Supabase siswa delete error:', error.message);
    }

    const remaining = list.filter((s) => String(s.id) !== String(id));
    saveToStorage('siswa', remaining);
    void this.addActivityLog(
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
    let list = loadFromStorage<PTK[]>('ptk', INITIAL_PTK);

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
    const list = loadFromStorage<PTK[]>('ptk', INITIAL_PTK);
    const lem = this.getLembagaById(data.lembaga_id || '');

    if (data.id) {
      const idx = list.findIndex((p) => String(p.id) === String(data.id));
      if (idx !== -1) {
        const nextLembagaId = data.lembaga_id || list[idx].lembaga_id;
        if (isSupabaseConfigured() && isUuid(String(data.id))) {
          const supabase = createClient();
          const updatePayload: Record<string, any> = {
            nama: data.nama,
            nuptk: data.nuptk ?? null,
            jabatan: data.jabatan,
            alamat: data.alamat,
            no_whatsapp: data.no_whatsapp,
            updated_at: new Date().toISOString(),
          };
          if (isUuid(nextLembagaId)) {
            updatePayload.lembaga_id = nextLembagaId;
          }
          const { error } = await supabase
            .from('ptk')
            .update(updatePayload)
            .eq('id', data.id);
          if (error) console.warn('Supabase ptk update error:', error.message);
        }

        list[idx] = {
          ...list[idx],
          ...data,
          lembaga_id: nextLembagaId,
          lembaga_nama: lem?.nama ?? list[idx].lembaga_nama,
          jenjang: lem?.jenjang ?? list[idx].jenjang,
          kecamatan_id: lem?.kecamatan_id ?? list[idx].kecamatan_id ?? undefined,
          kecamatan_nama: lem?.kecamatan_nama ?? list[idx].kecamatan_nama ?? undefined,
          updated_at: new Date().toISOString(),
        };
        saveToStorage('ptk', list);
        void this.addActivityLog(
          'UBAH_PTK',
          `Memperbarui data PTK: ${list[idx].nama}`,
          user
        );
        return list[idx];
      }
    }

    let createdId = `ptk-${Date.now()}`;
    if (isSupabaseConfigured() && isUuid(data.lembaga_id)) {
      const supabase = createClient();
      const { data: insertedRow, error } = await supabase
        .from('ptk')
        .insert({
          nama: data.nama || '',
          nuptk: data.nuptk || null,
          jabatan: data.jabatan || 'Guru',
          alamat: data.alamat || '',
          no_whatsapp: data.no_whatsapp || '',
          lembaga_id: data.lembaga_id,
        })
        .select()
        .single();
      if (!error && insertedRow?.id) {
        createdId = String(insertedRow.id);
      } else if (error) {
        console.warn('Supabase ptk insert error:', error.message);
      }
    }

    const newPTK: PTK = {
      id: createdId,
      nama: data.nama || '',
      nuptk: data.nuptk || null,
      jabatan: data.jabatan || 'Guru',
      alamat: data.alamat || '',
      no_whatsapp: data.no_whatsapp || '',
      lembaga_id: data.lembaga_id || '',
      lembaga_nama: lem?.nama || data.lembaga_nama || '',
      jenjang: lem?.jenjang || data.jenjang || 'TK',
      kecamatan_id: lem?.kecamatan_id || data.kecamatan_id || '',
      kecamatan_nama: lem?.kecamatan_nama || data.kecamatan_nama || '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    list.unshift(newPTK);
    saveToStorage('ptk', list);
    void this.addActivityLog(
      'TAMBAH_PTK',
      `Menambahkan data PTK: ${newPTK.nama}`,
      user
    );
    return newPTK;
  }

  static async deletePTK(id: string, user: UserProfile): Promise<boolean> {
    const list = loadFromStorage<PTK[]>('ptk', INITIAL_PTK);
    const item = list.find((p) => String(p.id) === String(id));
    if (!item) return false;

    if (isSupabaseConfigured() && isUuid(String(id))) {
      const supabase = createClient();
      const { error } = await supabase.from('ptk').delete().eq('id', id);
      if (error) console.warn('Supabase ptk delete error:', error.message);
    }

    const remaining = list.filter((p) => String(p.id) !== String(id));
    saveToStorage('ptk', remaining);
    void this.addActivityLog(
      'HAPUS_PTK',
      `Menghapus data PTK: ${item.nama} (${item.lembaga_nama})`,
      user
    );
    return true;
  }

  static async bulkUpsertSiswa(
    validRows: ParsedExcelRow[],
    invalidCount: number,
    lembagaId: string,
    mode: 'perbarui' | 'ganti_semua',
    fileName: string,
    user: UserProfile
  ): Promise<{ successCount: number; updatedCount: number; insertedCount: number }> {
    let list = loadFromStorage<Siswa[]>('siswa', INITIAL_SISWA);
    const lem = this.getLembagaById(lembagaId);
    if (!lem) throw new Error('Lembaga tidak ditemukan');

    let insertedCount = 0;
    let updatedCount = 0;

    if (mode === 'ganti_semua') {
      list = list.filter((s) => String(s.lembaga_id) !== String(lembagaId));
    }

    validRows.forEach((row) => {
      let existingIdx = -1;
      if (row.nisn) {
        existingIdx = list.findIndex(
          (s) => String(s.lembaga_id) === String(lembagaId) && s.nisn === row.nisn
        );
      } else {
        existingIdx = list.findIndex(
          (s) =>
            String(s.lembaga_id) === String(lembagaId) &&
            s.nama.toLowerCase().trim() === row.nama.toLowerCase().trim() &&
            s.tanggal_lahir === row.tanggal_lahir
        );
      }

      if (existingIdx !== -1 && mode !== 'ganti_semua') {
        list[existingIdx] = {
          ...list[existingIdx],
          nisn: row.nisn || null,
          nama: row.nama,
          tanggal_lahir: row.tanggal_lahir,
          alamat: row.alamat,
          nama_ayah: row.nama_ayah,
          nama_ibu: row.nama_ibu,
          updated_at: new Date().toISOString(),
        };
        updatedCount++;
      } else {
        list.push({
          id: `sis-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          nisn: row.nisn || null,
          nama: row.nama,
          tanggal_lahir: row.tanggal_lahir,
          alamat: row.alamat,
          nama_ayah: row.nama_ayah,
          nama_ibu: row.nama_ibu,
          lembaga_id: lem.id,
          lembaga_nama: lem.nama,
          jenjang: lem.jenjang,
          kecamatan_id: lem.kecamatan_id || '',
          kecamatan_nama: lem.kecamatan_nama || '',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
        insertedCount++;
      }
    });

    saveToStorage('siswa', list);

    const lemList = loadFromStorage<Lembaga[]>('lembaga', INITIAL_LEMBAGA);
    const targetLemIdx = lemList.findIndex((l) => String(l.id) === String(lembagaId));
    if (targetLemIdx !== -1) {
      lemList[targetLemIdx].last_upload = new Date().toISOString();
      saveToStorage('lembaga', lemList);
    }

    const uploadLogs = loadFromStorage<UploadLog[]>('upload_logs', []);
    const newUploadLog: UploadLog = {
      id: `up-${Date.now()}`,
      lembaga_id: lem.id,
      lembaga_nama: lem.nama,
      user_id: user.id,
      user_nama: user.nama,
      nama_file: fileName,
      mode,
      baris_berhasil: validRows.length,
      baris_gagal: invalidCount,
      created_at: new Date().toISOString(),
    };
    uploadLogs.unshift(newUploadLog);
    saveToStorage('upload_logs', uploadLogs);

    await this.addActivityLog(
      'UNGGAH_DATA',
      `Unggah file ${fileName} (${validRows.length} berhasil, ${invalidCount} gagal) untuk ${lem.nama} [Mode: ${mode}]`,
      user
    );

    if (typeof window !== 'undefined' && isUuid(lembagaId)) {
      try {
        await fetch('/api/siswa/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            validRows,
            invalidCount,
            lembagaId,
            mode,
            fileName,
            user,
          }),
        });
      } catch (e) {
        console.warn('Background bulk API sync:', e);
      }
    }

    return {
      successCount: validRows.length,
      insertedCount,
      updatedCount,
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
    const list = loadFromStorage<ActivityLog[]>('activity_logs', []);
    const newLog: ActivityLog = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: user.id,
      user_nama: user.nama,
      user_role: user.role,
      aksi,
      detail,
      created_at: new Date().toISOString(),
    };
    list.unshift(newLog);
    saveToStorage('activity_logs', list.slice(0, 100));

    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient();
        await supabase.from('activity_log').insert({
          user_id: isUuid(user.id) ? user.id : null,
          user_nama: user.nama,
          user_role: user.role,
          aksi,
          detail,
        });
      } catch (e) {
        console.warn('Activity log sync:', e);
      }
    }
  }

  static getStats(user: UserProfile) {
    const role = normalizeRole(user.role);
    let lembagaList = this.getLembagaList();
    let siswaList = this.getSiswaList();

    if (role === 'admin_kecamatan' && user.kecamatan_id) {
      lembagaList = lembagaList.filter(
        (l) => String(l.kecamatan_id) === String(user.kecamatan_id)
      );
      siswaList = siswaList.filter(
        (s) => String(s.kecamatan_id) === String(user.kecamatan_id)
      );
    } else if (role === 'operator_sekolah' && user.lembaga_id) {
      lembagaList = lembagaList.filter(
        (l) => String(l.id) === String(user.lembaga_id)
      );
      siswaList = siswaList.filter(
        (s) => String(s.lembaga_id) === String(user.lembaga_id)
      );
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

    const lembagaSudahUnggah = lembagaList.filter((l) =>
      Boolean(l.last_upload)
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