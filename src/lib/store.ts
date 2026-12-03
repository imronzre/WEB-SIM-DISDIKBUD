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
    nama: 'TPA Ceria Ngemplak',
    npsn: '20339012',
    jenjang: 'TPA',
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
];

export const INITIAL_PTK: PTK[] = [
  {
    id: 'ptk-1',
    nama: 'Hj. Sri Hartatik, S.Pd.',
    nuptk: '1234567890123456',
    jabatan: 'Kepala Sekolah',
    alamat: 'Jl. Merbabu No. 14, Siswodipuran, Boyolali',
    no_whatsapp: '081226789001',
    lembaga_id: 'lem-1',
    lembaga_nama: 'TK Negeri Pembina Boyolali',
    jenjang: 'TK',
    kecamatan_id: 'kec-boyolali',
    kecamatan_nama: 'Boyolali',
    created_at: '2026-11-20T08:30:00Z',
    updated_at: '2026-11-20T08:30:00Z',
  },
];

export const DEMO_PROFILES: Record<string, UserProfile> = {
  admin: {
    id: 'usr-admin',
    email: 'admin@boyolali.go.id',
    nama: 'Admin Dinas PAUDNI',
    role: 'admin_dinas',
    kecamatan_id: null,
    kecamatan_nama: null,
    lembaga_id: null,
    lembaga_nama: null,
  },
  kecamatan: {
    id: 'usr-kec-boyolali',
    email: 'kec.boyolali@boyolali.go.id',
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
  const profiles: Record<string, UserProfile> = {};
  for (const kec of INITIAL_KECAMATAN) {
    const slug = kec.nama.trim().toLowerCase().replace(/\s+/g, '');
    const email = `kec.${slug}@boyolali.com`;
    profiles[email] = {
      id: `usr-${kec.id}`,
      email,
      nama: `Petugas Korwil Kec. ${kec.nama}`,
      role: 'admin_kecamatan',
      kecamatan_id: kec.id,
      kecamatan_nama: kec.nama,
      lembaga_id: null,
      lembaga_nama: null,
    };
  }
  return profiles;
}

function isUuid(val?: string | null): boolean {
  if (!val) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(val).trim()
  );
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

function inferJenjangFromName(nama: string): 'TK' | 'KB' | 'SPS' | 'TPA' {
  const upper = nama.toUpperCase();
  if (upper.includes('KB ') || upper.startsWith('KB') || upper.includes('KELOMPOK BERMAIN')) {
    return 'KB';
  }
  if (upper.includes('SPS') || upper.includes('POSYANDU')) {
    return 'SPS';
  }
  if (upper.includes('TPA') || upper.includes('PENITIPAN')) {
    return 'TPA';
  }
  return 'TK';
}

function getSupabaseSafe() {
  if (!isSupabaseConfigured()) return null;
  try {
    return createClient();
  } catch {
    return null;
  }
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

  static getKecamatan(): Kecamatan[] {
    return loadFromStorage<Kecamatan[]>('kecamatan', INITIAL_KECAMATAN);
  }

  static async syncFromSupabase(): Promise<void> {
    const supabase = getSupabaseSafe();
    if (!supabase) return;

    try {
      const kecList = this.getKecamatan();
      const kecByName = new Map(kecList.map((k) => [k.nama.toLowerCase(), k]));
      const kecById = new Map(kecList.map((k) => [String(k.id), k]));

      const { data: sbLembaga, error: errLembaga } = await supabase
        .from('lembaga')
        .select('*');

      let mergedLembaga = loadFromStorage<Lembaga[]>('lembaga', INITIAL_LEMBAGA);
      if (!errLembaga && Array.isArray(sbLembaga)) {
        const mappedLembaga: Lembaga[] = sbLembaga.map((row: any) => {
          const kec =
            (row.kecamatan_id && kecById.get(String(row.kecamatan_id))) ||
            (row.kecamatan_nama &&
              kecByName.get(String(row.kecamatan_nama).toLowerCase())) ||
            (row.kecamatan && kecByName.get(String(row.kecamatan).toLowerCase()));

          const jenjangRaw = String(row.jenjang || '').toUpperCase();
          const jenjang: 'TK' | 'KB' | 'SPS' | 'TPA' =
            jenjangRaw === 'KB' || jenjangRaw === 'SPS' || jenjangRaw === 'TPA'
              ? jenjangRaw
              : inferJenjangFromName(String(row.nama || ''));

          return {
            id: String(row.id),
            nama: String(row.nama || 'Lembaga'),
            npsn: row.npsn ? String(row.npsn) : null,
            jenjang,
            kecamatan_id: kec?.id || (row.kecamatan_id ? String(row.kecamatan_id) : 'kec-boyolali'),
            kecamatan_nama: kec?.nama || row.kecamatan_nama || row.kecamatan || 'Boyolali',
            desa: row.desa || '',
            alamat: row.alamat || '',
            status: row.status === 'Negeri' ? 'Negeri' : 'Swasta',
            kontak: row.kontak ? String(row.kontak) : null,
            aktif: row.aktif !== undefined ? Boolean(row.aktif) : true,
            created_at: row.created_at || new Date().toISOString(),
            updated_at: row.updated_at || new Date().toISOString(),
            total_siswa: Number(row.total_siswa ?? 0),
            last_upload: row.last_upload || null,
          };
        });

        const byIdMap = new Map<string, Lembaga>();
        for (const item of mergedLembaga) byIdMap.set(String(item.id), item);
        for (const item of mappedLembaga) byIdMap.set(String(item.id), item);
        mergedLembaga = Array.from(byIdMap.values());
        saveToStorage('lembaga', mergedLembaga);
      }

      const lembagaById = new Map(mergedLembaga.map((l) => [String(l.id), l]));

      const { data: sbSiswa, error: errSiswa } = await supabase
        .from('siswa')
        .select('*');

      if (!errSiswa && Array.isArray(sbSiswa)) {
        const mappedSiswa: Siswa[] = sbSiswa.map((row: any) => {
          const lem = row.lembaga_id ? lembagaById.get(String(row.lembaga_id)) : undefined;
          const kec =
            (lem?.kecamatan_id && kecById.get(String(lem.kecamatan_id))) ||
            (row.kecamatan_id && kecById.get(String(row.kecamatan_id))) ||
            (row.kecamatan_nama &&
              kecByName.get(String(row.kecamatan_nama).toLowerCase()));

          return {
            id: String(row.id),
            nisn: row.nisn ? String(row.nisn) : null,
            nama: String(row.nama ?? row.nama_lengkap ?? ''),
            tanggal_lahir: String(row.tanggal_lahir ?? ''),
            alamat: String(row.alamat ?? ''),
            nama_ayah: String(row.nama_ayah ?? ''),
            nama_ibu: String(row.nama_ibu ?? ''),
            lembaga_id: lem?.id || (row.lembaga_id ? String(row.lembaga_id) : ''),
            lembaga_nama: lem?.nama || row.lembaga_nama || '',
            jenjang: lem?.jenjang || inferJenjangFromName(lem?.nama || ''),
            kecamatan_id: kec?.id || lem?.kecamatan_id || '',
            kecamatan_nama: kec?.nama || lem?.kecamatan_nama || '',
            created_at: row.created_at || new Date().toISOString(),
            updated_at: row.updated_at || new Date().toISOString(),
          };
        });

        const existingSiswa = loadFromStorage<Siswa[]>('siswa', INITIAL_SISWA);
        const siswaMap = new Map<string, Siswa>();
        for (const s of existingSiswa) siswaMap.set(String(s.id), s);
        for (const s of mappedSiswa) siswaMap.set(String(s.id), s);
        saveToStorage('siswa', Array.from(siswaMap.values()));
      }

      const { data: sbPtk, error: errPtk } = await supabase
        .from('ptk')
        .select('*');

      if (!errPtk && Array.isArray(sbPtk)) {
        const mappedPtk: PTK[] = sbPtk.map((row: any) => {
          const lem = row.lembaga_id ? lembagaById.get(String(row.lembaga_id)) : undefined;
          const kec =
            (lem?.kecamatan_id && kecById.get(String(lem.kecamatan_id))) ||
            (row.kecamatan_id && kecById.get(String(row.kecamatan_id)));

          return {
            id: String(row.id),
            nama: String(row.nama ?? row.nama_lengkap ?? ''),
            nuptk: row.nuptk ? String(row.nuptk) : null,
            jabatan:
              row.jabatan === 'Kepala Sekolah' ? 'Kepala Sekolah' : 'Guru',
            alamat: String(row.alamat ?? row.alamat_rumah ?? ''),
            no_whatsapp: String(row.no_whatsapp ?? ''),
            lembaga_id: lem?.id || (row.lembaga_id ? String(row.lembaga_id) : ''),
            lembaga_nama: lem?.nama || row.lembaga_nama || '',
            jenjang: lem?.jenjang || inferJenjangFromName(lem?.nama || ''),
            kecamatan_id: kec?.id || lem?.kecamatan_id || '',
            kecamatan_nama: kec?.nama || lem?.kecamatan_nama || '',
            created_at: row.created_at || new Date().toISOString(),
            updated_at: row.updated_at || new Date().toISOString(),
          };
        });

        const existingPtk = loadFromStorage<PTK[]>('ptk', INITIAL_PTK);
        const ptkMap = new Map<string, PTK>();
        for (const p of existingPtk) ptkMap.set(String(p.id), p);
        for (const p of mappedPtk) ptkMap.set(String(p.id), p);
        saveToStorage('ptk', Array.from(ptkMap.values()));
      }
    } catch (e) {
      console.warn('Supabase syncFromSupabase warning:', e);
    }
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
      if (filter?.kecamatan_id && String(l.kecamatan_id) !== String(filter.kecamatan_id)) {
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

  static async addLembaga(data: {
    id?: string;
    nama: string;
    kecamatan_id?: string | null;
    kecamatan_nama?: string | null;
    jenjang?: 'TK' | 'KB' | 'SPS' | 'TPA';
    desa?: string;
    alamat?: string;
  }): Promise<Lembaga> {
    const rawList = loadFromStorage<Lembaga[]>('lembaga', INITIAL_LEMBAGA);
    const kecList = this.getKecamatan();

    const matchedById = data.id
      ? rawList.find((l) => String(l.id) === String(data.id))
      : undefined;
    if (matchedById) return matchedById;

    const matchedByName = rawList.find(
      (l) => l.nama.trim().toLowerCase() === data.nama.trim().toLowerCase()
    );
    if (matchedByName) return matchedByName;

    const kecObj = kecList.find(
      (k) =>
        (data.kecamatan_id && String(k.id) === String(data.kecamatan_id)) ||
        (data.kecamatan_nama &&
          k.nama.toLowerCase() === data.kecamatan_nama.trim().toLowerCase())
    );

    const newLembaga: Lembaga = {
      id: data.id || `lem-${Date.now()}`,
      nama: data.nama.trim(),
      npsn: null,
      jenjang: data.jenjang || inferJenjangFromName(data.nama),
      kecamatan_id: kecObj?.id || data.kecamatan_id || 'kec-boyolali',
      kecamatan_nama: kecObj?.nama || data.kecamatan_nama || 'Boyolali',
      desa: data.desa || '-',
      alamat: data.alamat || '-',
      status: 'Swasta',
      kontak: null,
      aktif: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      total_siswa: 0,
      last_upload: null,
    };

    rawList.unshift(newLembaga);
    saveToStorage('lembaga', rawList);

    const supabase = getSupabaseSafe();
    if (supabase) {
      const { data: inserted, error } = await supabase
        .from('lembaga')
        .insert({
          nama: newLembaga.nama,
          npsn: newLembaga.npsn,
          jenjang: newLembaga.jenjang,
          desa: newLembaga.desa,
          alamat: newLembaga.alamat,
          status: newLembaga.status,
          aktif: true,
        })
        .select()
        .single();

      if (!error && inserted?.id) {
        newLembaga.id = String(inserted.id);
        const currentList = loadFromStorage<Lembaga[]>('lembaga', INITIAL_LEMBAGA);
        const updatedList = currentList.map((item) =>
          item.nama.trim().toLowerCase() === newLembaga.nama.trim().toLowerCase()
            ? { ...item, id: String(inserted.id) }
            : item
        );
        saveToStorage('lembaga', updatedList);
      }
    }

    return newLembaga;
  }

  static async saveLembaga(data: Partial<Lembaga>, user: UserProfile): Promise<Lembaga> {
    const list = loadFromStorage<Lembaga[]>('lembaga', INITIAL_LEMBAGA);
    const kecList = this.getKecamatan();
    const kec = kecList.find((k) => String(k.id) === String(data.kecamatan_id));
    const supabase = getSupabaseSafe();

    if (data.id) {
      const index = list.findIndex((l) => String(l.id) === String(data.id));
      if (index !== -1) {
        list[index] = {
          ...list[index],
          ...data,
          kecamatan_nama: kec ? kec.nama : list[index].kecamatan_nama,
          updated_at: new Date().toISOString(),
        };
        saveToStorage('lembaga', list);

        if (supabase && isUuid(String(data.id))) {
          await supabase
            .from('lembaga')
            .update({
              nama: list[index].nama,
              npsn: list[index].npsn,
              jenjang: list[index].jenjang,
              desa: list[index].desa,
              alamat: list[index].alamat,
              status: list[index].status,
              kontak: list[index].kontak,
              aktif: list[index].aktif,
            })
            .eq('id', String(data.id));
        }

        await this.addActivityLog(
          'UBAH_LEMBAGA',
          `Memperbarui data lembaga: ${list[index].nama}`,
          user
        );
        return list[index];
      }
    }

    const newLembaga: Lembaga = {
      id: `lem-${Date.now()}`,
      nama: data.nama || 'Lembaga Baru',
      npsn: data.npsn || null,
      jenjang: data.jenjang || 'TK',
      kecamatan_id: data.kecamatan_id || 'kec-boyolali',
      kecamatan_nama: kec?.nama || 'Boyolali',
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

    if (supabase) {
      const { data: inserted, error } = await supabase
        .from('lembaga')
        .insert({
          nama: newLembaga.nama,
          npsn: newLembaga.npsn,
          jenjang: newLembaga.jenjang,
          desa: newLembaga.desa,
          alamat: newLembaga.alamat,
          status: newLembaga.status,
          kontak: newLembaga.kontak,
          aktif: newLembaga.aktif,
        })
        .select()
        .single();

      if (!error && inserted?.id) {
        newLembaga.id = String(inserted.id);
        const currentList = loadFromStorage<Lembaga[]>('lembaga', INITIAL_LEMBAGA);
        const updatedList = currentList.map((item) =>
          item.nama.trim().toLowerCase() === newLembaga.nama.trim().toLowerCase()
            ? { ...item, id: String(inserted.id) }
            : item
        );
        saveToStorage('lembaga', updatedList);
      }
    }

    await this.addActivityLog(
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
      list = list.filter((s) => String(s.kecamatan_id) === String(filter.kecamatan_id));
    }
    if (filter?.lembaga_id) {
      list = list.filter((s) => String(s.lembaga_id) === String(filter.lembaga_id));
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

  static async saveSiswa(data: Partial<Siswa>, user: UserProfile): Promise<Siswa> {
    const list = loadFromStorage<Siswa[]>('siswa', INITIAL_SISWA);
    let lem = data.lembaga_id ? this.getLembagaById(String(data.lembaga_id)) : undefined;

    if (!lem && normalizeRole(user.role) === 'operator_sekolah' && user.lembaga_nama) {
      lem = await this.addLembaga({
        id: data.lembaga_id || user.lembaga_id || undefined,
        nama: user.lembaga_nama,
        kecamatan_id: user.kecamatan_id,
        kecamatan_nama: user.kecamatan_nama,
      });
    }

    const supabase = getSupabaseSafe();

    if (data.id) {
      const idx = list.findIndex((s) => String(s.id) === String(data.id));
      if (idx !== -1) {
        list[idx] = {
          ...list[idx],
          ...data,
          lembaga_id: lem?.id || data.lembaga_id || list[idx].lembaga_id,
          lembaga_nama: lem?.nama || data.lembaga_nama || list[idx].lembaga_nama,
          jenjang: lem?.jenjang || data.jenjang || list[idx].jenjang,
          kecamatan_id: lem?.kecamatan_id || data.kecamatan_id || list[idx].kecamatan_id,
          kecamatan_nama: lem?.kecamatan_nama || data.kecamatan_nama || list[idx].kecamatan_nama,
          updated_at: new Date().toISOString(),
        };
        saveToStorage('siswa', list);

        if (supabase && isUuid(String(data.id))) {
          await supabase
            .from('siswa')
            .update({
              nisn: list[idx].nisn,
              nama: list[idx].nama,
              tanggal_lahir: list[idx].tanggal_lahir,
              alamat: list[idx].alamat,
              nama_ayah: list[idx].nama_ayah,
              nama_ibu: list[idx].nama_ibu,
              lembaga_id: isUuid(String(list[idx].lembaga_id))
                ? String(list[idx].lembaga_id)
                : null,
            })
            .eq('id', String(data.id));
        }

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
      nama: data.nama || '',
      tanggal_lahir: data.tanggal_lahir || '',
      alamat: data.alamat || '',
      nama_ayah: data.nama_ayah || '',
      nama_ibu: data.nama_ibu || '',
      lembaga_id: lem?.id || data.lembaga_id || '',
      lembaga_nama: lem?.nama || data.lembaga_nama || '',
      jenjang: lem?.jenjang || data.jenjang || 'TK',
      kecamatan_id: lem?.kecamatan_id || user.kecamatan_id || data.kecamatan_id || '',
      kecamatan_nama: lem?.kecamatan_nama || user.kecamatan_nama || data.kecamatan_nama || '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    list.unshift(newSiswa);
    saveToStorage('siswa', list);

    if (supabase) {
      const { data: inserted, error } = await supabase
        .from('siswa')
        .insert({
          nisn: newSiswa.nisn,
          nama: newSiswa.nama,
          tanggal_lahir: newSiswa.tanggal_lahir,
          alamat: newSiswa.alamat,
          nama_ayah: newSiswa.nama_ayah,
          nama_ibu: newSiswa.nama_ibu,
          lembaga_id: isUuid(String(newSiswa.lembaga_id))
            ? String(newSiswa.lembaga_id)
            : null,
        })
        .select()
        .single();

      if (!error && inserted?.id) {
        newSiswa.id = String(inserted.id);
        const currentList = loadFromStorage<Siswa[]>('siswa', INITIAL_SISWA);
        const updatedList = currentList.map((item) =>
          item.nama === newSiswa.nama && item.tanggal_lahir === newSiswa.tanggal_lahir
            ? { ...item, id: String(inserted.id) }
            : item
        );
        saveToStorage('siswa', updatedList);
      }
    }

    await this.addActivityLog(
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

    const remaining = list.filter((s) => String(s.id) !== String(id));
    saveToStorage('siswa', remaining);

    const supabase = getSupabaseSafe();
    if (supabase && isUuid(id)) {
      await supabase.from('siswa').delete().eq('id', id);
    }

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
    let list = loadFromStorage<PTK[]>('ptk', INITIAL_PTK);

    if (filter?.kecamatan_id) {
      list = list.filter((p) => String(p.kecamatan_id) === String(filter.kecamatan_id));
    }
    if (filter?.lembaga_id) {
      list = list.filter((p) => String(p.lembaga_id) === String(filter.lembaga_id));
    }
    if (filter?.jabatan && filter.jabatan !== 'all') {
      list = list.filter(
        (p) => (p.jabatan ?? '').toLowerCase() === filter.jabatan!.toLowerCase()
      );
    }
    if (filter?.q) {
      const q = filter.q.toLowerCase().trim();
      list = list.filter(
        (p) =>
          (p.nama ?? '').toLowerCase().includes(q) ||
          (p.nuptk ? p.nuptk.includes(q) : false) ||
          (p.jabatan ?? '').toLowerCase().includes(q) ||
          (p.alamat ?? '').toLowerCase().includes(q) ||
          (p.no_whatsapp ?? '').includes(q)
      );
    }

    return list;
  }

  static async savePTK(data: Partial<PTK>, user: UserProfile): Promise<PTK> {
    const list = loadFromStorage<PTK[]>('ptk', INITIAL_PTK);
    let lem = data.lembaga_id ? this.getLembagaById(String(data.lembaga_id)) : undefined;

    if (!lem && normalizeRole(user.role) === 'operator_sekolah' && user.lembaga_nama) {
      lem = await this.addLembaga({
        id: data.lembaga_id || user.lembaga_id || undefined,
        nama: user.lembaga_nama,
        kecamatan_id: user.kecamatan_id,
        kecamatan_nama: user.kecamatan_nama,
      });
    }

    const cleanWa = (data.no_whatsapp ?? '').replace(/[^0-9]/g, '');
    const cleanNuptk = (data.nuptk ?? '').replace(/[^0-9]/g, '').trim();
    const supabase = getSupabaseSafe();

    if (data.id) {
      const idx = list.findIndex((p) => String(p.id) === String(data.id));
      if (idx !== -1) {
        list[idx] = {
          ...list[idx],
          nama: (data.nama ?? list[idx].nama).trim(),
          nuptk: cleanNuptk ? cleanNuptk : null,
          jabatan: data.jabatan || list[idx].jabatan || 'Guru',
          alamat: (data.alamat ?? list[idx].alamat).trim(),
          no_whatsapp: cleanWa || list[idx].no_whatsapp,
          lembaga_id: lem?.id || data.lembaga_id || list[idx].lembaga_id,
          lembaga_nama: lem?.nama || data.lembaga_nama || list[idx].lembaga_nama,
          jenjang: lem?.jenjang || data.jenjang || list[idx].jenjang,
          kecamatan_id: lem?.kecamatan_id || data.kecamatan_id || list[idx].kecamatan_id,
          kecamatan_nama: lem?.kecamatan_nama || data.kecamatan_nama || list[idx].kecamatan_nama,
          updated_at: new Date().toISOString(),
        };
        saveToStorage('ptk', list);

        if (supabase && isUuid(String(data.id))) {
          await supabase
            .from('ptk')
            .update({
              nama: list[idx].nama,
              nuptk: list[idx].nuptk,
              jabatan: list[idx].jabatan,
              alamat: list[idx].alamat,
              no_whatsapp: list[idx].no_whatsapp,
              lembaga_id: isUuid(String(list[idx].lembaga_id))
                ? String(list[idx].lembaga_id)
                : null,
            })
            .eq('id', String(data.id));
        }

        await this.addActivityLog(
          'UBAH_PTK',
          `Memperbarui data PTK: ${list[idx].nama} (${list[idx].jabatan})`,
          user
        );
        return list[idx];
      }
    }

    const newPTK: PTK = {
      id: `ptk-${Date.now()}`,
      nama: (data.nama ?? '').trim(),
      nuptk: cleanNuptk ? cleanNuptk : null,
      jabatan: data.jabatan || 'Guru',
      alamat: (data.alamat ?? '').trim(),
      no_whatsapp: cleanWa,
      lembaga_id: lem?.id || data.lembaga_id || '',
      lembaga_nama: lem?.nama || data.lembaga_nama || '',
      jenjang: lem?.jenjang || data.jenjang || 'TK',
      kecamatan_id: lem?.kecamatan_id || user.kecamatan_id || data.kecamatan_id || '',
      kecamatan_nama: lem?.kecamatan_nama || user.kecamatan_nama || data.kecamatan_nama || '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    list.unshift(newPTK);
    saveToStorage('ptk', list);

    if (supabase) {
      const { data: inserted, error } = await supabase
        .from('ptk')
        .insert({
          nama: newPTK.nama,
          nuptk: newPTK.nuptk,
          jabatan: newPTK.jabatan,
          alamat: newPTK.alamat,
          no_whatsapp: newPTK.no_whatsapp,
          lembaga_id: isUuid(String(newPTK.lembaga_id))
            ? String(newPTK.lembaga_id)
            : null,
        })
        .select()
        .single();

      if (!error && inserted?.id) {
        newPTK.id = String(inserted.id);
        const currentList = loadFromStorage<PTK[]>('ptk', INITIAL_PTK);
        const updatedList = currentList.map((item) =>
          item.nama === newPTK.nama && item.no_whatsapp === newPTK.no_whatsapp
            ? { ...item, id: String(inserted.id) }
            : item
        );
        saveToStorage('ptk', updatedList);
      }
    }

    await this.addActivityLog(
      'TAMBAH_PTK',
      `Menambahkan PTK: ${newPTK.nama} (${newPTK.jabatan})`,
      user
    );
    return newPTK;
  }

  static async deletePTK(id: string, user: UserProfile): Promise<boolean> {
    const list = loadFromStorage<PTK[]>('ptk', INITIAL_PTK);
    const item = list.find((p) => String(p.id) === String(id));
    if (!item) return false;

    const remaining = list.filter((p) => String(p.id) !== String(id));
    saveToStorage('ptk', remaining);

    const supabase = getSupabaseSafe();
    if (supabase && isUuid(id)) {
      await supabase.from('ptk').delete().eq('id', id);
    }

    await this.addActivityLog(
      'HAPUS_PTK',
      `Menghapus PTK: ${item.nama} (${item.jabatan})`,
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
    if (!Array.isArray(validRows) || validRows.length === 0) {
      throw new Error('Tidak ada baris siswa valid untuk disimpan');
    }

    let list = loadFromStorage<Siswa[]>('siswa', INITIAL_SISWA);
    let lem = lembagaId ? this.getLembagaById(String(lembagaId)) : undefined;

    if (!lem && user.lembaga_nama) {
      lem = await this.addLembaga({
        id: lembagaId || user.lembaga_id || undefined,
        nama: user.lembaga_nama,
        kecamatan_id: user.kecamatan_id,
        kecamatan_nama: user.kecamatan_nama,
      });
    }

    if (!lem) {
      throw new Error('Lembaga tujuan tidak ditemukan. Silakan pilih lembaga terlebih dahulu.');
    }

    const effectiveLembagaId = String(lem.id);
    const effectiveKecamatanId = String(lem.kecamatan_id || user.kecamatan_id || '');
    const effectiveKecamatanNama = lem.kecamatan_nama || user.kecamatan_nama || '';
    const nowIso = new Date().toISOString();

    let insertedCount = 0;
    let updatedCount = 0;

    if (mode === 'ganti_semua') {
      list = list.filter((s) => String(s.lembaga_id) !== effectiveLembagaId);
    }

    const insertedSiswaPayloads: Array<{
      nisn: string | null;
      nama: string;
      tanggal_lahir: string;
      alamat: string;
      nama_ayah: string;
      nama_ibu: string;
      lembaga_id: string | null;
    }> = [];

    validRows.forEach((row, index) => {
      const cleanNisn = row.nisn ? String(row.nisn).replace(/[^0-9]/g, '').trim() : '';
      const cleanNama = String(row.nama || '').trim();
      const cleanTgl = String(row.tanggal_lahir || '').trim();
      const cleanAlamat = String(row.alamat || '').trim();
      const cleanAyah = String(row.nama_ayah || '').trim();
      const cleanIbu = String(row.nama_ibu || '').trim();

      let existingIdx = -1;
      if (cleanNisn) {
        existingIdx = list.findIndex(
          (s) => String(s.lembaga_id) === effectiveLembagaId && s.nisn === cleanNisn
        );
      } else {
        existingIdx = list.findIndex(
          (s) =>
            String(s.lembaga_id) === effectiveLembagaId &&
            s.nama.toLowerCase().trim() === cleanNama.toLowerCase() &&
            s.tanggal_lahir === cleanTgl
        );
      }

      if (existingIdx !== -1 && mode !== 'ganti_semua') {
        list[existingIdx] = {
          ...list[existingIdx],
          nisn: cleanNisn || null,
          nama: cleanNama,
          tanggal_lahir: cleanTgl,
          alamat: cleanAlamat,
          nama_ayah: cleanAyah,
          nama_ibu: cleanIbu,
          lembaga_id: effectiveLembagaId,
          lembaga_nama: lem!.nama,
          jenjang: lem!.jenjang,
          kecamatan_id: effectiveKecamatanId,
          kecamatan_nama: effectiveKecamatanNama,
          updated_at: nowIso,
        };
        updatedCount++;
      } else {
        list.unshift({
          id: `sis-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
          nisn: cleanNisn || null,
          nama: cleanNama,
          tanggal_lahir: cleanTgl,
          alamat: cleanAlamat,
          nama_ayah: cleanAyah,
          nama_ibu: cleanIbu,
          lembaga_id: effectiveLembagaId,
          lembaga_nama: lem!.nama,
          jenjang: lem!.jenjang,
          kecamatan_id: effectiveKecamatanId,
          kecamatan_nama: effectiveKecamatanNama,
          created_at: nowIso,
          updated_at: nowIso,
        });
        insertedCount++;
      }

      insertedSiswaPayloads.push({
        nisn: cleanNisn || null,
        nama: cleanNama,
        tanggal_lahir: cleanTgl,
        alamat: cleanAlamat,
        nama_ayah: cleanAyah,
        nama_ibu: cleanIbu,
        lembaga_id: isUuid(effectiveLembagaId) ? effectiveLembagaId : null,
      });
    });

    saveToStorage('siswa', list);

    const lemList = loadFromStorage<Lembaga[]>('lembaga', INITIAL_LEMBAGA);
    const targetLemIdx = lemList.findIndex((l) => String(l.id) === effectiveLembagaId);
    if (targetLemIdx !== -1) {
      lemList[targetLemIdx] = {
        ...lemList[targetLemIdx],
        last_upload: nowIso,
        total_siswa: list.filter((s) => String(s.lembaga_id) === effectiveLembagaId).length,
        updated_at: nowIso,
      };
      saveToStorage('lembaga', lemList);
    }

    const uploadLogs = loadFromStorage<UploadLog[]>('upload_logs', []);
    uploadLogs.unshift({
      id: `up-${Date.now()}`,
      lembaga_id: effectiveLembagaId,
      lembaga_nama: lem.nama,
      user_id: user.id,
      user_nama: user.nama,
      nama_file: fileName,
      mode,
      baris_berhasil: validRows.length,
      baris_gagal: invalidCount,
      created_at: nowIso,
    });
    saveToStorage('upload_logs', uploadLogs);

    const supabase = getSupabaseSafe();
    if (supabase && insertedSiswaPayloads.length > 0) {
      await supabase.from('siswa').insert(insertedSiswaPayloads);
    }

    await this.addActivityLog(
      'UNGGAH_DATA',
      `Unggah file ${fileName} (${validRows.length} berhasil, ${invalidCount} gagal) untuk ${lem.nama} (${effectiveKecamatanNama}) [Mode: ${mode}]`,
      user
    );

    if (typeof window !== 'undefined') {
      fetch('/api/siswa/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          validRows,
          invalidCount,
          lembagaId: effectiveLembagaId,
          kecamatanId: effectiveKecamatanId,
          kecamatanNama: effectiveKecamatanNama,
          mode,
          fileName,
          user,
        }),
      }).catch((e) => console.warn('Background bulk API sync:', e));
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

  static async addActivityLog(aksi: string, detail: string, user: UserProfile): Promise<void> {
    const list = loadFromStorage<ActivityLog[]>('activity_logs', []);
    const newLog: ActivityLog = {
      id: `act-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      user_id: user.id,
      user_nama: user.nama,
      user_role: user.role,
      aksi,
      detail,
      created_at: new Date().toISOString(),
    };
    list.unshift(newLog);
    saveToStorage('activity_logs', list.slice(0, 100));

    const supabase = getSupabaseSafe();
    if (supabase) {
      await supabase.from('activity_log').insert({
        user_id: isUuid(user.id) ? user.id : null,
        user_nama: user.nama,
        user_role: user.role,
        aksi,
        detail,
      });
    }
  }

  static getStats(user: UserProfile) {
    const role = normalizeRole(user.role);
    let lembagaList = this.getLembagaList();
    let siswaList = this.getSiswaList();

    if (role === 'admin_kecamatan') {
      const kecId = user.kecamatan_id ? String(user.kecamatan_id) : '';
      const kecName = (user.kecamatan_nama ?? '').trim().toLowerCase();
      lembagaList = lembagaList.filter(
        (l) =>
          (kecId && String(l.kecamatan_id) === kecId) ||
          (kecName && (l.kecamatan_nama ?? '').trim().toLowerCase() === kecName)
      );
      const allowedIds = new Set(lembagaList.map((l) => String(l.id)));
      siswaList = siswaList.filter(
        (s) =>
          (kecId && String(s.kecamatan_id) === kecId) ||
          (kecName && (s.kecamatan_nama ?? '').trim().toLowerCase() === kecName) ||
          allowedIds.has(String(s.lembaga_id))
      );
    } else if (role === 'operator_sekolah') {
      const lemId = user.lembaga_id ? String(user.lembaga_id) : '';
      const email = (user.email ?? '').trim().toLowerCase();
      const rawName = (user.lembaga_nama ?? user.nama ?? '').trim();
      const lemName = (
        rawName ||
        (email.includes('suroteleng')
          ? 'TK Pertiwi Suroteleng 2'
          : email.includes('ampel')
            ? 'TK Negeri Pembina Ampel'
            : '')
      ).toLowerCase();

      lembagaList = lembagaList.filter(
        (l) =>
          (lemId && String(l.id) === lemId) ||
          (lemName && (l.nama ?? '').trim().toLowerCase() === lemName)
      );
      const allowedIds = new Set(lembagaList.map((l) => String(l.id)));
      siswaList = siswaList.filter(
        (s) =>
          (lemId && String(s.lembaga_id) === lemId) ||
          (lemName && (s.lembaga_nama ?? '').trim().toLowerCase() === lemName) ||
          allowedIds.has(String(s.lembaga_id))
      );
    }

    const totalLembaga = lembagaList.length;
    const totalSiswa = siswaList.length;
    const siswaTK = siswaList.filter((s) => s.jenjang === 'TK').length;
    const siswaKB = siswaList.filter((s) => s.jenjang === 'KB').length;
    const siswaSPS = siswaList.filter((s) => s.jenjang === 'SPS').length;
    const siswaTPA = siswaList.filter((s) => s.jenjang === 'TPA').length;

    const lembagaSudahUnggah = lembagaList.filter((l) => Boolean(l.last_upload)).length;
    const lembagaBelumUnggah = totalLembaga - lembagaSudahUnggah;

    return {
      totalLembaga,
      totalSiswa,
      siswaTK,
      siswaKB,
      siswaSPS,
      siswaTPA,
      lembagaSudahUnggah,
      lembagaBelumUnggah,
      persenSudahUnggah:
        totalLembaga > 0
          ? Math.round((lembagaSudahUnggah / totalLembaga) * 100)
          : 0,
    };
  }
}