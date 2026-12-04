import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  toValidUuid,
  getAdminClient,
  listAllAuthUsers,
  deleteUserAccountEverywhere,
} from '@/lib/supabase/admin';
import { normalizeRole } from '@/lib/types';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const kecamatanId = searchParams.get('kecamatan_id');
    const jenjang = searchParams.get('jenjang');
    const q = searchParams.get('q');

    const supabase = await createServerSupabaseClient();
    let query = supabase
      .from('lembaga')
      .select(`
        *,
        kecamatan:kecamatan_id (nama)
      `)
      .order('nama', { ascending: true });

    if (kecamatanId && kecamatanId !== 'all') {
      query = query.eq('kecamatan_id', kecamatanId);
    }
    if (jenjang && jenjang !== 'all') {
      query = query.eq('jenjang', jenjang);
    }
    if (q) {
      query = query.ilike('nama', `%${q}%`);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const formatted = (data || []).map((l: any) => ({
      ...l,
      kecamatan_nama: l.kecamatan?.nama || '',
    }));

    return NextResponse.json({ data: formatted });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const supabase = await createServerSupabaseClient();

    if (body.id) {
      // Update
      const { data, error } = await supabase
        .from('lembaga')
        .update({
          nama: body.nama,
          npsn: body.npsn || null,
          jenjang: body.jenjang,
          kecamatan_id: body.kecamatan_id,
          desa: body.desa,
          alamat: body.alamat,
          status: body.status,
          kontak: body.kontak || null,
          aktif: body.aktif !== undefined ? body.aktif : true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', body.id)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ data });
    } else {
      // Insert
      const { data, error } = await supabase
        .from('lembaga')
        .insert({
          nama: body.nama,
          npsn: body.npsn || null,
          jenjang: body.jenjang,
          kecamatan_id: body.kecamatan_id,
          desa: body.desa,
          alamat: body.alamat,
          status: body.status || 'Swasta',
          kontak: body.kontak || null,
          aktif: true,
        })
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ data });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabaseAdmin = getAdminClient();
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'SUPABASE_SERVICE_ROLE_KEY belum diatur.' },
        { status: 500 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const cleanId = toValidUuid(body?.id);
    const requesterId = toValidUuid(body?.requesterId);

    if (!cleanId) {
      return NextResponse.json(
        { error: 'ID lembaga tidak valid.' },
        { status: 400 }
      );
    }

    const { data: existingLem } = await supabaseAdmin
      .from('lembaga')
      .select('id, nama')
      .eq('id', cleanId)
      .maybeSingle();

    const [{ data: linkedProfiles, error: linkedProfErr }, allAuthUsers] =
      await Promise.all([
        supabaseAdmin
          .from('profiles')
          .select('id, email, nama, role, lembaga_id')
          .eq('lembaga_id', cleanId),
        listAllAuthUsers(supabaseAdmin),
      ]);

    if (linkedProfErr) {
      return NextResponse.json(
        { error: linkedProfErr.message },
        { status: 400 }
      );
    }

    const accountsMap = new Map<
      string,
      { id: string; email: string; nama: string; role: string }
    >();

    for (const prof of linkedProfiles || []) {
      const pid = String(prof.id || '').trim();
      if (!pid || (requesterId && pid === requesterId)) continue;
      if (normalizeRole(String(prof.role || '')) === 'admin_dinas') continue;

      accountsMap.set(pid, {
        id: pid,
        email: String(prof.email || '').trim().toLowerCase(),
        nama: String(prof.nama || ''),
        role: String(prof.role || ''),
      });
    }

    for (const authUser of allAuthUsers) {
      const uid = String(authUser.id || '').trim();
      if (!uid || (requesterId && uid === requesterId)) continue;

      const meta = (authUser.user_metadata || {}) as Record<string, unknown>;
      const metaLemId = toValidUuid(meta.lembaga_id);
      const isLinked = metaLemId === cleanId || accountsMap.has(uid);
      if (!isLinked) continue;

      const metaRole = typeof meta.role === 'string' ? meta.role : '';
      const existing = accountsMap.get(uid);
      const effectiveRole = existing?.role || metaRole;
      if (normalizeRole(effectiveRole) === 'admin_dinas') {
        accountsMap.delete(uid);
        continue;
      }

      accountsMap.set(uid, {
        id: uid,
        email:
          existing?.email || String(authUser.email || '').trim().toLowerCase(),
        nama:
          existing?.nama ||
          (typeof meta.nama === 'string' ? meta.nama : authUser.email || ''),
        role: effectiveRole,
      });
    }

    const deletedAccounts: Array<{ id: string; email: string; nama: string }> =
      [];
    for (const acc of Array.from(accountsMap.values())) {
      await deleteUserAccountEverywhere(supabaseAdmin, {
        id: acc.id,
        email: acc.email,
      });
      deletedAccounts.push({
        id: acc.id,
        email: acc.email,
        nama: acc.nama,
      });
    }

    // Pastikan tidak ada baris profiles tersisa yang masih mereferensikan lembaga_id ini
    await supabaseAdmin
      .from('profiles')
      .update({ lembaga_id: null, updated_at: new Date().toISOString() })
      .eq('lembaga_id', cleanId);

    await supabaseAdmin.from('siswa').delete().eq('lembaga_id', cleanId);
    await supabaseAdmin.from('ptk').delete().eq('lembaga_id', cleanId);
    await supabaseAdmin.from('upload_log').delete().eq('lembaga_id', cleanId);

    const { error: delLemErr } = await supabaseAdmin
      .from('lembaga')
      .delete()
      .eq('id', cleanId);
    if (delLemErr) {
      return NextResponse.json({ error: delLemErr.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      id: cleanId,
      nama: existingLem?.nama ? String(existingLem.nama) : null,
      deletedAccounts,
    });
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : 'Gagal menghapus lembaga di server.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
