import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { normalizeOptionalText } from '@/lib/excel';

export async function POST(req: NextRequest) {
  try {
    const { validRows, invalidCount, lembagaId, mode, fileName, user } = await req.json();

    if (!lembagaId) {
      return NextResponse.json({ error: 'Lembaga ID diperlukan' }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();

    // 1. Jika mode = 'ganti_semua', hapus data lama
    if (mode === 'ganti_semua') {
      await supabase.from('siswa').delete().eq('lembaga_id', lembagaId);
    }

    // 2. Ambil siswa yang sudah ada untuk matching
    const { data: existingSiswa } = await supabase
      .from('siswa')
      .select('id, nisn, nama, tanggal_lahir')
      .eq('lembaga_id', lembagaId);

    const existing = existingSiswa || [];
    let inserted = 0;
    let updated = 0;
    let skippedExisting = 0;
    const existingDetails: string[] = [];
    const seenBatchKeys = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const row of validRows) {
      const cleanNisn = row.nisn ? String(row.nisn).trim() : '';
      const cleanNama = String(row.nama || '').trim();
      const cleanTgl = String(row.tanggal_lahir || '').trim();
      const batchKey = cleanNisn
        ? `nisn::${cleanNisn.toLowerCase()}`
        : `nama::${cleanNama.toLowerCase()}|tgl::${cleanTgl}`;

      if (seenBatchKeys.has(batchKey)) {
        skippedExisting++;
        existingDetails.push(
          `${cleanNama}${cleanNisn ? ` (NISN: ${cleanNisn})` : ` (Lahir: ${cleanTgl})`} — Duplikat dalam file yang sama, otomatis dilewati.`
        );
        continue;
      }
      seenBatchKeys.add(batchKey);

      let matchId: string | null = null;

      if (mode !== 'ganti_semua') {
        if (cleanNisn) {
          const found = existing.find(
            (s) => String(s.nisn || '').trim().toLowerCase() === cleanNisn.toLowerCase()
          );
          if (found) matchId = found.id;
        } else {
          const found = existing.find(
            (s) =>
              String(s.nama || '').toLowerCase().trim() === cleanNama.toLowerCase() &&
              String(s.tanggal_lahir || '').trim() === cleanTgl
          );
          if (found) matchId = found.id;
        }
      }

      const cleanNamaAyah = normalizeOptionalText(row.nama_ayah);
      const cleanNamaIbu = normalizeOptionalText(row.nama_ibu);
      if (!cleanNamaIbu) {
        return NextResponse.json(
          { error: `Nama Ibu wajib diisi untuk siswa ${cleanNama || '-'}.` },
          { status: 400 }
        );
      }

      if (matchId) {
        const updatePayload = {
          nisn: cleanNisn || null,
          nama: cleanNama,
          tanggal_lahir: cleanTgl,
          alamat: String(row.alamat || '').trim(),
          nama_ayah: cleanNamaAyah || null,
          nama_ibu: cleanNamaIbu,
          updated_at: nowIso,
        };
        const { error: updErr } = await supabase
          .from('siswa')
          .update(updatePayload)
          .eq('id', matchId);
        if (
          updErr &&
          !cleanNamaAyah &&
          (updErr.code === '23502' ||
            updErr.message.toLowerCase().includes('nama_ayah'))
        ) {
          await supabase
            .from('siswa')
            .update({ ...updatePayload, nama_ayah: '' })
            .eq('id', matchId);
        }
        updated++;
        existingDetails.push(
          `${cleanNama}${cleanNisn ? ` (NISN: ${cleanNisn})` : ` (Lahir: ${cleanTgl})`} — Sudah ada di sistem, otomatis disesuaikan.`
        );
      } else {
        const insertPayload = {
          nisn: cleanNisn || null,
          nama: cleanNama,
          tanggal_lahir: cleanTgl,
          alamat: String(row.alamat || '').trim(),
          nama_ayah: cleanNamaAyah || null,
          nama_ibu: cleanNamaIbu,
          lembaga_id: lembagaId,
        };
        const { error: insErr } = await supabase.from('siswa').insert(insertPayload);
        if (
          insErr &&
          !cleanNamaAyah &&
          (insErr.code === '23502' ||
            insErr.message.toLowerCase().includes('nama_ayah'))
        ) {
          await supabase.from('siswa').insert({ ...insertPayload, nama_ayah: '' });
        }
        inserted++;
      }
    }

    const { count: latestTotalSiswa } = await supabase
      .from('siswa')
      .select('id', { count: 'exact', head: true })
      .eq('lembaga_id', lembagaId);

    await supabase
      .from('lembaga')
      .update({
        total_siswa: typeof latestTotalSiswa === 'number' ? latestTotalSiswa : inserted + updated,
        last_upload: nowIso,
        updated_at: nowIso,
      })
      .eq('id', lembagaId);

    const processedCount = inserted + updated;

    // 3. Catat upload_log
    await supabase.from('upload_log').insert({
      lembaga_id: lembagaId,
      user_id: user?.id || null,
      user_nama: user?.nama || 'Petugas',
      nama_file: fileName,
      mode: mode || 'perbarui',
      baris_berhasil: processedCount,
      baris_gagal: invalidCount || 0,
    });

    // 4. Catat activity_log
    await supabase.from('activity_log').insert({
      user_id: user?.id || null,
      user_nama: user?.nama || 'Petugas',
      user_role: user?.role || 'lembaga',
      aksi: 'UNGGAH_DATA',
      detail: `Unggah berkas ${fileName}: ${inserted} baru, ${updated + skippedExisting} sudah ada/dilewati, ${invalidCount || 0} gagal [Mode: ${mode}]`,
    });

    return NextResponse.json({
      success: true,
      successCount: processedCount,
      insertedCount: inserted,
      updatedCount: updated,
      skippedExistingCount: skippedExisting,
      invalidCount: invalidCount || 0,
      existingDetails,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
