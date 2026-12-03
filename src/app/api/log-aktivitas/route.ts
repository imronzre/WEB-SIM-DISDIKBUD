import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function GET() {
  try {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { error: 'Konfigurasi Supabase tidak tersedia.' },
        { status: 500 }
      );
    }

    const [actRes, profRes, lemRes, kecRes] = await Promise.all([
      supabase
        .from('activity_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500),
      supabase
        .from('profiles')
        .select('id, email, nama, role, kecamatan_id, lembaga_id'),
      supabase.from('lembaga').select('id, nama, kecamatan_id'),
      supabase.from('kecamatan').select('id, nama'),
    ]);

    if (actRes.error) {
      return NextResponse.json(
        { error: actRes.error.message },
        { status: 400 }
      );
    }

    const kecMap = new Map<string, string>(
      (kecRes.data || []).map((k: any) => [String(k.id), String(k.nama || '')])
    );
    const lemList = (lemRes.data || []).map((l: any) => ({
      id: String(l.id),
      nama: String(l.nama || ''),
      kecamatan_id: l.kecamatan_id ? String(l.kecamatan_id) : null,
      kecamatan_nama: l.kecamatan_id
        ? kecMap.get(String(l.kecamatan_id)) || null
        : null,
    }));
    const lemById = new Map(lemList.map((l) => [l.id, l]));

    const profById = new Map<string, any>();
    const profByName = new Map<string, any>();
    for (const p of profRes.data || []) {
      profById.set(String(p.id), p);
      if (p.nama) {
        profByName.set(String(p.nama).trim().toLowerCase(), p);
      }
    }

    // Urutkan nama lembaga terpanjang dulu agar pencocokan substring di detail lebih spesifik
    const lemSortedByLen = [...lemList].sort(
      (a, b) => b.nama.length - a.nama.length
    );
    const kecList = Array.from(kecMap.entries()).map(([id, nama]) => ({
      id,
      nama,
    }));

    const logs = (actRes.data || []).map((log: any) => {
      const uid = log.user_id ? String(log.user_id) : '';
      const uname = String(log.user_nama || '').trim().toLowerCase();
      const prof =
        (uid && profById.get(uid)) || (uname && profByName.get(uname)) || null;
      const detailStr = String(log.detail || '');
      const detailLower = detailStr.toLowerCase();

      let lembagaId: string | null = prof?.lembaga_id
        ? String(prof.lembaga_id)
        : null;
      let lembagaNama: string | null = lembagaId
        ? lemById.get(lembagaId)?.nama || null
        : null;

      // Cari kecocokan nama lembaga dalam teks detail jika belum ada atau aksi mengarah ke lembaga tertentu
      const matchedLemInDetail = lemSortedByLen.find(
        (l) => l.nama && detailLower.includes(l.nama.toLowerCase())
      );
      if (matchedLemInDetail) {
        lembagaId = matchedLemInDetail.id;
        lembagaNama = matchedLemInDetail.nama;
      }

      let kecamatanId: string | null =
        (lembagaId && lemById.get(lembagaId)?.kecamatan_id) ||
        (prof?.kecamatan_id ? String(prof.kecamatan_id) : null);
      let kecamatanNama: string | null = kecamatanId
        ? kecMap.get(kecamatanId) || null
        : null;

      if (!kecamatanId && detailLower) {
        const matchedKec = kecList.find(
          (k) =>
            detailLower.includes(`kec. ${k.nama.toLowerCase()}`) ||
            detailLower.includes(`kecamatan ${k.nama.toLowerCase()}`)
        );
        if (matchedKec) {
          kecamatanId = matchedKec.id;
          kecamatanNama = matchedKec.nama;
        }
      }

      return {
        id: String(log.id),
        user_id: log.user_id ? String(log.user_id) : null,
        user_email: prof?.email || null,
        user_nama: String(log.user_nama || prof?.nama || 'Pengguna'),
        user_role: String(log.user_role || prof?.role || 'operator_sekolah'),
        aksi: String(log.aksi || ''),
        detail: detailStr,
        created_at: String(log.created_at || ''),
        kecamatan_id: kecamatanId,
        kecamatan_nama: kecamatanNama,
        lembaga_id: lembagaId,
        lembaga_nama: lembagaNama,
      };
    });

    return NextResponse.json({ logs });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Gagal memuat log aktivitas.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
