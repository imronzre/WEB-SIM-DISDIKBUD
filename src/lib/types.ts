export type Role =
  | 'admin_dinas'
  | 'admin_kecamatan'
  | 'operator_sekolah'
  | 'admin'
  | 'kecamatan'
  | 'lembaga';

export type Jenjang = 'TK' | 'KB' | 'SPS' | 'TPA' | 'PAUD' | 'Posyandu';

export type AdminKecamatanJenjangScope = 'tk' | 'kb_sps_tpa';

export const ADMIN_KECAMATAN_SCOPE_LABELS: Record<
  AdminKecamatanJenjangScope,
  string
> = {
  tk: 'TK',
  kb_sps_tpa: 'KB, SPS, TPA',
};

export function normalizeAdminKecamatanScope(
  raw?: unknown
): AdminKecamatanJenjangScope | null {
  const val = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (!val) return null;
  if (val === 'tk' || val === 'tk_only') return 'tk';
  if (
    val === 'kb_sps_tpa' ||
    val === 'kb-sps-tpa' ||
    val === 'kb_sps' ||
    val === 'paud' ||
    val === 'non_tk'
  ) {
    return 'kb_sps_tpa';
  }
  return null;
}

export function getAdminKecamatanScopeLabel(scope?: unknown): string | null {
  const normalized = normalizeAdminKecamatanScope(scope);
  return normalized ? ADMIN_KECAMATAN_SCOPE_LABELS[normalized] : null;
}

export function isJenjangAllowedForScope(
  jenjang?: string | null,
  scope?: AdminKecamatanJenjangScope | null
): boolean {
  // Akun admin_kecamatan lama tanpa pengelompokan tetap diizinkan melihat semua jenjang di kecamatannya
  if (!scope) return true;
  const upper = String(jenjang || '')
    .trim()
    .toUpperCase();
  if (!upper) return false;
  if (scope === 'tk') {
    return upper === 'TK';
  }
  return (
    upper === 'KB' ||
    upper === 'PAUD' ||
    upper === 'SPS' ||
    upper === 'POSYANDU' ||
    upper === 'TPA'
  );
}

export type StatusLembaga = 'Negeri' | 'Swasta';

export function normalizeRole(role: string): 'admin_dinas' | 'admin_kecamatan' | 'operator_sekolah' {
  if (role === 'admin' || role === 'admin_dinas') return 'admin_dinas';
  if (role === 'kecamatan' || role === 'admin_kecamatan') return 'admin_kecamatan';
  return 'operator_sekolah';
}

export interface Kecamatan {
  id: string;
  nama: string;
  created_at?: string;
  total_lembaga?: number;
  total_siswa?: number;
}

export interface Lembaga {
  id: string;
  nama: string;
  npsn?: string | null;
  jenjang: Jenjang;
  kecamatan_id?: string | null;
  kecamatan_nama?: string | null;
  desa: string;
  alamat: string;
  status: StatusLembaga;
  kontak?: string | null;
  aktif: boolean;
  created_at?: string;
  updated_at?: string;
  total_siswa?: number;
  last_upload?: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  nama: string;
  role: Role;
  kecamatan_id?: string | null;
  kecamatan_nama?: string | null;
  lembaga_id?: string | null;
  lembaga_nama?: string | null;
  jenjang_scope?: AdminKecamatanJenjangScope | null;
  aktif?: boolean;
  created_at?: string;
}

export interface Siswa {
  id: string;
  nisn?: string | null;
  nama: string;
  tanggal_lahir: string;
  alamat: string;
  nama_ayah?: string | null;
  nama_ibu: string;
  lembaga_id: string;
  lembaga_nama?: string;
  jenjang?: Jenjang;
  kecamatan_id?: string;
  kecamatan_nama?: string;
  created_at?: string;
  updated_at?: string;
}

export interface PTK {
  id: string;
  nama: string;
  nuptk?: string | null;
  jabatan: 'Kepala Sekolah' | 'Guru' | string;
  alamat: string;
  no_whatsapp: string;
  lembaga_id: string;
  lembaga_nama?: string;
  jenjang?: Jenjang;
  kecamatan_id?: string;
  kecamatan_nama?: string;
  created_at?: string;
  updated_at?: string;
}

export interface UploadLog {
  id: string;
  lembaga_id: string;
  lembaga_nama?: string;
  user_id?: string | null;
  user_nama?: string | null;
  nama_file: string;
  mode: 'perbarui' | 'ganti_semua';
  baris_berhasil: number;
  baris_gagal: number;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  user_id?: string | null;
  user_nama: string;
  user_role: Role;
  aksi: string;
  detail?: string;
  created_at: string;
}

export interface ParsedExcelRow {
  rowNumber: number;
  nisn: string;
  nama: string;
  tanggal_lahir: string;
  alamat: string;
  nama_ayah?: string | null;
  nama_ibu: string;
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface ParsedLembagaExcelRow {
  rowNumber: number;
  nama: string;
  npsn: string;
  jenjang: Jenjang;
  kecamatan_nama: string;
  desa: string;
  alamat: string;
  status: StatusLembaga;
  kontak: string;
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface ParsedKecamatanExcelRow {
  rowNumber: number;
  nama: string;
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface BulkImportResult {
  successCount: number;
  insertedCount: number;
  updatedCount: number;
  skippedExistingCount: number;
  invalidCount: number;
  existingDetails: string[];
}

export interface ParsedUserImportRow {
  rowNumber: number;
  nama: string;
  email: string;
  password: string;
  isDefaultPassword: boolean;
  role: 'admin_dinas' | 'admin_kecamatan' | 'operator_sekolah';
  kecamatan_nama: string;
  kecamatan_id: string | null;
  naungan: AdminKecamatanJenjangScope | null;
  lembaga_nama: string;
  jenjang_lembaga: Jenjang;
  isValid: boolean;
  errors: string[];
  warnings: string[];
}