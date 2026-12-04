import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function toValidUuid(val: unknown): string | null {
    if (typeof val === 'string' && UUID_REGEX.test(val.trim())) {
        return val.trim();
    }
    return null;
}

function getAdminClient() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) return null;
    return createClient(url, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
    });
}

function getAnonClient() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) return null;
    return createClient(url, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
    });
}

export async function GET() {
    try {
        const supabaseAdmin = getAdminClient();
        if (!supabaseAdmin) {
            return NextResponse.json(
                { error: 'SUPABASE_SERVICE_ROLE_KEY belum diatur.' },
                { status: 500 }
            );
        }

        const withStatusQuery = await supabaseAdmin
            .from('profiles')
            .select(`
        id,
        email,
        nama,
        role,
        kecamatan_id,
        lembaga_id,
        password_status,
        created_at,
        kecamatan:kecamatan_id (nama),
        lembaga:lembaga_id (nama)
      `)
            .order('created_at', { ascending: false });

        let profileRows: Record<string, unknown>[] = [];
        let hasPasswordStatusCol = true;

        if (withStatusQuery.error) {
            hasPasswordStatusCol = false;
            const fallbackQuery = await supabaseAdmin
                .from('profiles')
                .select(`
          id,
          email,
          nama,
          role,
          kecamatan_id,
          lembaga_id,
          created_at,
          kecamatan:kecamatan_id (nama),
          lembaga:lembaga_id (nama)
        `)
                .order('created_at', { ascending: false });

            if (fallbackQuery.error) {
                return NextResponse.json({ error: fallbackQuery.error.message }, { status: 400 });
            }
            profileRows = (fallbackQuery.data || []) as Record<string, unknown>[];
        } else {
            profileRows = (withStatusQuery.data || []) as Record<string, unknown>[];
        }

        const { data: authData } = await supabaseAdmin.auth.admin.listUsers({ perPage: 200 });

        const emailById = new Map<string, string>();
        const metaById = new Map<string, Record<string, unknown>>();
        const metaStatusById = new Map<string, 'default' | 'changed'>();

        for (const u of authData?.users || []) {
            if (u.id) {
                if (u.email) emailById.set(u.id, u.email);
                const meta = (u.user_metadata || {}) as Record<string, unknown>;
                metaById.set(u.id, meta);
                const metaStatus = meta.password_status;
                if (metaStatus === 'changed' || metaStatus === 'default') {
                    metaStatusById.set(u.id, metaStatus);
                }
            }
        }

        const users = profileRows.map((row) => {
            const id = String(row.id || '');
            const kec = row.kecamatan as { nama?: string } | null;
            const lem = row.lembaga as { nama?: string } | null;
            const meta = metaById.get(id) || {};
            const dbStatus = hasPasswordStatusCol ? row.password_status : null;
            const resolvedStatus =
                dbStatus === 'changed' || dbStatus === 'default'
                    ? dbStatus
                    : metaStatusById.get(id) || 'default';

            return {
                id,
                email: emailById.get(id) || (typeof row.email === 'string' ? row.email : '') || '',
                nama: row.nama || (typeof meta.nama === 'string' ? meta.nama : ''),
                role: row.role || (typeof meta.role === 'string' ? meta.role : 'operator_sekolah'),
                kecamatan_id:
                    row.kecamatan_id ??
                    (typeof meta.kecamatan_id === 'string' ? meta.kecamatan_id : null),
                kecamatan_nama:
                    kec?.nama ??
                    (typeof meta.kecamatan_nama === 'string' ? meta.kecamatan_nama : null),
                lembaga_id:
                    row.lembaga_id ??
                    (typeof meta.lembaga_id === 'string' ? meta.lembaga_id : null),
                lembaga_nama:
                    lem?.nama ??
                    (typeof meta.lembaga_nama === 'string' ? meta.lembaga_nama : null),
                password_status: resolvedStatus,
                created_at: row.created_at ?? new Date().toISOString(),
            };
        });

        return NextResponse.json({ users });
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Terjadi kesalahan server.';
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const supabaseAdmin = getAdminClient();
        if (!supabaseAdmin) {
            return NextResponse.json(
                { error: 'SUPABASE_SERVICE_ROLE_KEY belum diatur di environment.' },
                { status: 500 }
            );
        }

        const body = await req.json();
        const {
            nama,
            email,
            password,
            role,
            kecamatan_id,
            kecamatan_nama,
            lembaga_id,
            lembaga_nama,
            jenjang,
        } = body;
        const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
        const cleanNama = typeof nama === 'string' ? nama.trim() : '';
        const resolvedPassword =
            typeof password === 'string' && password.trim().length > 0
                ? password.trim()
                : '123456';

        if (!cleanEmail || !cleanNama) {
            return NextResponse.json(
                { error: 'Nama dan email wajib diisi.' },
                { status: 400 }
            );
        }

        if (resolvedPassword.length < 6) {
            return NextResponse.json(
                { error: 'Kata sandi minimal 6 karakter.' },
                { status: 400 }
            );
        }

        let resolvedKecUuid = toValidUuid(kecamatan_id);
        let resolvedKecNama =
            typeof kecamatan_nama === 'string' && kecamatan_nama.trim()
                ? kecamatan_nama.trim()
                : null;

        if (!resolvedKecUuid) {
            const { data: allKec } = await supabaseAdmin
                .from('kecamatan')
                .select('id, nama');
            const slug = String(kecamatan_id || kecamatan_nama || '')
                .trim()
                .toLowerCase()
                .replace(/^kec\.?\s*/i, '')
                .replace(/^kec-/i, '')
                .replace(/[^a-z0-9]/g, '');
            const matchedKec = (allKec || []).find(
                (k) =>
                    String(k.nama || '')
                        .trim()
                        .toLowerCase()
                        .replace(/[^a-z0-9]/g, '') === slug
            );
            if (matchedKec?.id) {
                resolvedKecUuid = String(matchedKec.id);
                resolvedKecNama = String(matchedKec.nama);
            }
        }

        let resolvedLemUuid = role === 'operator_sekolah' ? toValidUuid(lembaga_id) : null;
        let resolvedLemNama =
            role === 'operator_sekolah' && typeof lembaga_nama === 'string' && lembaga_nama.trim()
                ? lembaga_nama.trim()
                : null;

        if (role === 'operator_sekolah' && resolvedLemUuid) {
            const { data: dbLem } = await supabaseAdmin
                .from('lembaga')
                .select('id, nama, kecamatan_id, kecamatan:kecamatan_id (nama)')
                .eq('id', resolvedLemUuid)
                .maybeSingle();

            if (dbLem?.id) {
                resolvedLemUuid = String(dbLem.id);
                resolvedLemNama = String(dbLem.nama || resolvedLemNama || '');
                if (dbLem.kecamatan_id && toValidUuid(dbLem.kecamatan_id)) {
                    resolvedKecUuid = String(dbLem.kecamatan_id);
                }
                const kecRel = dbLem.kecamatan as { nama?: string } | { nama?: string }[] | null;
                const kecRelNama = Array.isArray(kecRel) ? kecRel[0]?.nama : kecRel?.nama;
                if (kecRelNama) {
                    resolvedKecNama = String(kecRelNama);
                }
            }
        }

        if (role === 'operator_sekolah' && !resolvedLemUuid && resolvedLemNama && resolvedKecUuid) {
            const { data: existingLem } = await supabaseAdmin
                .from('lembaga')
                .select('id, nama')
                .eq('kecamatan_id', resolvedKecUuid)
                .ilike('nama', resolvedLemNama)
                .limit(1);

            if (Array.isArray(existingLem) && existingLem.length > 0 && existingLem[0]?.id) {
                resolvedLemUuid = String(existingLem[0].id);
                resolvedLemNama = String(existingLem[0].nama || resolvedLemNama);
            } else {
                const upper = resolvedLemNama.toUpperCase();
                const explicitJenjang =
                    typeof jenjang === 'string' &&
                    ['TK', 'PAUD', 'Posyandu', 'KB', 'SPS', 'TPA'].includes(jenjang)
                        ? jenjang
                        : null;
                const inferredJenjang =
                    explicitJenjang ||
                    (upper.includes('POSYANDU') || upper.includes('SPS')
                        ? 'Posyandu'
                        : upper.includes('PAUD') ||
                            upper.includes('KB ') ||
                            upper.startsWith('KB') ||
                            upper.includes('KELOMPOK BERMAIN')
                          ? 'PAUD'
                          : 'TK');
                let { data: createdLem, error: createLemErr } = await supabaseAdmin
                    .from('lembaga')
                    .insert({
                        nama: resolvedLemNama,
                        jenjang: inferredJenjang,
                        kecamatan_id: resolvedKecUuid,
                        desa: '-',
                        alamat: '-',
                        status: 'Swasta',
                        aktif: true,
                    })
                    .select('id')
                    .single();

                if (createLemErr && !createdLem) {
                    const fallbackJenjang =
                        inferredJenjang === 'KB'
                            ? 'PAUD'
                            : inferredJenjang === 'SPS'
                              ? 'Posyandu'
                              : 'TK';
                    const retry = await supabaseAdmin
                        .from('lembaga')
                        .insert({
                            nama: resolvedLemNama,
                            jenjang: fallbackJenjang,
                            kecamatan_id: resolvedKecUuid,
                            desa: '-',
                            alamat: '-',
                            status: 'Swasta',
                            aktif: true,
                        })
                        .select('id')
                        .single();
                    createdLem = retry.data;
                }

                if (createdLem?.id) {
                    resolvedLemUuid = String(createdLem.id);
                }
            }
        }

        const passwordStatus = resolvedPassword === '123456' ? 'default' : 'changed';

        const { data: created, error: createErr } =
            await supabaseAdmin.auth.admin.createUser({
                email: cleanEmail,
                password: resolvedPassword,
                email_confirm: true,
                user_metadata: {
                    nama: cleanNama,
                    role,
                    password_status: passwordStatus,
                    kecamatan_id: resolvedKecUuid,
                    kecamatan_nama: resolvedKecNama,
                    lembaga_id: resolvedLemUuid,
                    lembaga_nama: resolvedLemNama,
                },
            });

        if (createErr || !created.user) {
            return NextResponse.json(
                { error: createErr?.message || 'Gagal membuat user Auth.' },
                { status: 400 }
            );
        }

        const payloadWithStatus = {
            id: created.user.id,
            email: cleanEmail,
            nama: cleanNama,
            role,
            kecamatan_id: resolvedKecUuid,
            lembaga_id: resolvedLemUuid,
            password_status: passwordStatus,
        };

        const { error: profileErr } = await supabaseAdmin
            .from('profiles')
            .upsert(payloadWithStatus);

        if (profileErr) {
            const { error: fallbackProfileErr } = await supabaseAdmin
                .from('profiles')
                .upsert({
                    id: created.user.id,
                    email: cleanEmail,
                    nama: cleanNama,
                    role,
                    kecamatan_id: resolvedKecUuid,
                    lembaga_id: resolvedLemUuid,
                });

            if (fallbackProfileErr) {
                return NextResponse.json({ error: fallbackProfileErr.message }, { status: 400 });
            }
        }

        return NextResponse.json({
            id: created.user.id,
            password_status: passwordStatus,
            kecamatan_id: resolvedKecUuid,
            kecamatan_nama: resolvedKecNama,
            lembaga_id: resolvedLemUuid,
            lembaga_nama: resolvedLemNama,
        });
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Terjadi kesalahan server.';
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}

export async function PATCH(req: NextRequest) {
    try {
        const supabaseAdmin = getAdminClient();
        if (!supabaseAdmin) {
            return NextResponse.json(
                { error: 'SUPABASE_SERVICE_ROLE_KEY belum diatur.' },
                { status: 500 }
            );
        }

        const { id, password, email, currentPassword } = await req.json();

        if (!id) {
            return NextResponse.json({ error: 'ID pengguna wajib disertakan.' }, { status: 400 });
        }

        const nextPassword =
            typeof password === 'string' && password.trim().length > 0
                ? password.trim()
                : '123456';

        if (nextPassword.length < 6) {
            return NextResponse.json(
                { error: 'Kata sandi baru minimal 6 karakter.' },
                { status: 400 }
            );
        }

        if (email && currentPassword) {
            const anonClient = getAnonClient();
            if (anonClient) {
                const { error: verifyErr } = await anonClient.auth.signInWithPassword({
                    email: String(email).trim().toLowerCase(),
                    password: String(currentPassword),
                });
                if (verifyErr) {
                    return NextResponse.json(
                        { error: 'Kata sandi saat ini tidak sesuai.' },
                        { status: 400 }
                    );
                }
            }
        }

        const nextStatus = nextPassword === '123456' ? 'default' : 'changed';
        const { data: existingUser } = await supabaseAdmin.auth.admin.getUserById(id);
        const mergedMetadata = {
            ...(existingUser?.user?.user_metadata || {}),
            password_status: nextStatus,
        };

        const { error } = await supabaseAdmin.auth.admin.updateUserById(id, {
            password: nextPassword,
            user_metadata: mergedMetadata,
        });

        if (error) {
            return NextResponse.json({ error: error.message }, { status: 400 });
        }

        await supabaseAdmin
            .from('profiles')
            .update({ password_status: nextStatus })
            .eq('id', id);

        return NextResponse.json({ ok: true, password_status: nextStatus });
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Terjadi kesalahan server.';
        return NextResponse.json({ error: msg }, { status: 500 });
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
        let targetId = toValidUuid(body?.id);
        const cleanEmail =
            typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';

        if (!targetId && cleanEmail) {
            const { data: listRes, error: listErr } =
                await supabaseAdmin.auth.admin.listUsers({ perPage: 200 });
            if (listErr) {
                return NextResponse.json({ error: listErr.message }, { status: 400 });
            }
            const matched = (listRes?.users || []).find(
                (u) => (u.email || '').trim().toLowerCase() === cleanEmail
            );
            if (matched?.id) {
                targetId = matched.id;
            }
        }

        if (targetId) {
            const { error: delAuthErr } =
                await supabaseAdmin.auth.admin.deleteUser(targetId);
            if (
                delAuthErr &&
                !delAuthErr.message.toLowerCase().includes('not found')
            ) {
                return NextResponse.json({ error: delAuthErr.message }, { status: 400 });
            }

            await supabaseAdmin.from('profiles').delete().eq('id', targetId);
        }

        return NextResponse.json({ ok: true, id: targetId || null });
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Terjadi kesalahan server.';
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}