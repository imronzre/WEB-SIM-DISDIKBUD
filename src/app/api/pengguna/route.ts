import { NextRequest, NextResponse } from 'next/server';
import {
    AdminSupabaseClient,
    toValidUuid,
    isValidEmail,
    getAdminClient,
    getAnonClient,
    listAllAuthUsers,
    deleteUserAccountEverywhere,
} from '@/lib/supabase/admin';
import {
    AdminKecamatanJenjangScope,
    normalizeAdminKecamatanScope,
    normalizeRole,
} from '@/lib/types';

async function resolveAccountScope(
    supabaseAdmin: AdminSupabaseClient,
    input: {
        role?: unknown;
        kecamatan_id?: unknown;
        kecamatan_nama?: unknown;
        lembaga_id?: unknown;
        lembaga_nama?: unknown;
        jenjang?: unknown;
        jenjang_scope?: unknown;
    }
) {
    const normalizedRole = normalizeRole(String(input.role || 'operator_sekolah'));

    if (normalizedRole === 'admin_dinas') {
        return {
            role: normalizedRole,
            kecamatan_id: null as string | null,
            kecamatan_nama: null as string | null,
            lembaga_id: null as string | null,
            lembaga_nama: null as string | null,
            jenjang_scope: null as AdminKecamatanJenjangScope | null,
        };
    }

    let resolvedKecUuid = toValidUuid(input.kecamatan_id);
    let resolvedKecNama =
        typeof input.kecamatan_nama === 'string' && input.kecamatan_nama.trim()
            ? input.kecamatan_nama.trim()
            : null;

    if (!resolvedKecUuid) {
        const { data: allKec } = await supabaseAdmin
            .from('kecamatan')
            .select('id, nama');
        const slug = String(input.kecamatan_id || input.kecamatan_nama || '')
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

    if (normalizedRole === 'admin_kecamatan') {
        if (resolvedKecUuid && !resolvedKecNama) {
            const { data: kecRow } = await supabaseAdmin
                .from('kecamatan')
                .select('nama')
                .eq('id', resolvedKecUuid)
                .maybeSingle();
            if (kecRow?.nama) resolvedKecNama = String(kecRow.nama);
        }
        return {
            role: normalizedRole,
            kecamatan_id: resolvedKecUuid,
            kecamatan_nama: resolvedKecNama,
            lembaga_id: null as string | null,
            lembaga_nama: null as string | null,
            jenjang_scope: normalizeAdminKecamatanScope(input.jenjang_scope),
        };
    }

    let resolvedLemUuid = toValidUuid(input.lembaga_id);
    let resolvedLemNama =
        typeof input.lembaga_nama === 'string' && input.lembaga_nama.trim()
            ? input.lembaga_nama.trim()
            : null;

    if (resolvedLemUuid) {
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

    if (!resolvedLemUuid && resolvedLemNama && resolvedKecUuid) {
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
                typeof input.jenjang === 'string' &&
                ['TK', 'PAUD', 'Posyandu', 'KB', 'SPS', 'TPA'].includes(input.jenjang)
                    ? input.jenjang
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

    return {
        role: normalizedRole,
        kecamatan_id: resolvedKecUuid,
        kecamatan_nama: resolvedKecNama,
        lembaga_id: resolvedLemUuid,
        lembaga_nama: resolvedLemNama,
        jenjang_scope: null as AdminKecamatanJenjangScope | null,
    };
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
        aktif,
        created_at,
        kecamatan:kecamatan_id (nama),
        lembaga:lembaga_id (nama, kecamatan_id)
      `)
            .order('created_at', { ascending: false });

        let profileRows: Record<string, unknown>[] = [];
        let hasPasswordStatusCol = true;
        let hasAktifCol = true;

        if (withStatusQuery.error) {
            hasAktifCol = false;
            const statusOnlyQuery = await supabaseAdmin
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
          lembaga:lembaga_id (nama, kecamatan_id)
        `)
                .order('created_at', { ascending: false });

            if (!statusOnlyQuery.error) {
                profileRows = (statusOnlyQuery.data || []) as Record<string, unknown>[];
            } else {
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
          lembaga:lembaga_id (nama, kecamatan_id)
        `)
                    .order('created_at', { ascending: false });

                if (fallbackQuery.error) {
                    return NextResponse.json({ error: fallbackQuery.error.message }, { status: 400 });
                }
                profileRows = (fallbackQuery.data || []) as Record<string, unknown>[];
            }
        } else {
            profileRows = (withStatusQuery.data || []) as Record<string, unknown>[];
        }

        const [{ data: kecRows }, { data: lemRows }, { data: scopeRows, error: scopeErr }, allAuthUsers] = await Promise.all([
            supabaseAdmin.from('kecamatan').select('id, nama'),
            supabaseAdmin.from('lembaga').select('id, nama, kecamatan_id'),
            supabaseAdmin.from('profiles').select('id, jenjang_scope'),
            listAllAuthUsers(supabaseAdmin),
        ]);

        const scopeById = new Map<string, AdminKecamatanJenjangScope>();
        if (!scopeErr && Array.isArray(scopeRows)) {
            for (const sr of scopeRows as Array<{ id?: unknown; jenjang_scope?: unknown }>) {
                const parsedScope = normalizeAdminKecamatanScope(sr?.jenjang_scope);
                if (sr?.id && parsedScope) {
                    scopeById.set(String(sr.id), parsedScope);
                }
            }
        }

        const kecNamaById = new Map<string, string>(
            (kecRows || []).map((k) => [String(k.id), String(k.nama || '')])
        );
        const lemById = new Map<string, { nama: string; kecamatan_id: string }>(
            (lemRows || []).map((l) => [
                String(l.id),
                { nama: String(l.nama || ''), kecamatan_id: String(l.kecamatan_id || '') },
            ])
        );

        const profileIds = new Set(profileRows.map((p) => String(p.id || '')));
        const missingAuthUsers = allAuthUsers.filter((u) => u.id && !profileIds.has(String(u.id)));

        // Auto-sinkronkan jika ada user auth.users yang belum masuk tabel profiles
        if (missingAuthUsers.length > 0) {
            for (const u of missingAuthUsers) {
                const meta = (u.user_metadata || {}) as Record<string, unknown>;
                const metaLemId = toValidUuid(meta.lembaga_id);
                const lemObj = metaLemId ? lemById.get(metaLemId) : undefined;
                const metaKecId =
                    toValidUuid(meta.kecamatan_id) ||
                    (lemObj?.kecamatan_id ? toValidUuid(lemObj.kecamatan_id) : null);
                const syncedRole =
                    typeof meta.role === 'string' && meta.role.trim()
                        ? meta.role.trim()
                        : 'operator_sekolah';
                const syncedNama =
                    typeof meta.nama === 'string' && meta.nama.trim()
                        ? meta.nama.trim()
                        : u.email || 'Pengguna';
                const syncedStatus =
                    meta.password_status === 'changed' || meta.password_status === 'default'
                        ? meta.password_status
                        : 'default';

                const insertPayload: Record<string, unknown> = {
                    id: u.id,
                    email: u.email || null,
                    nama: syncedNama,
                    role: syncedRole,
                    kecamatan_id: metaKecId,
                    lembaga_id: syncedRole === 'operator_sekolah' ? metaLemId : null,
                };
                if (hasPasswordStatusCol) {
                    insertPayload.password_status = syncedStatus;
                }

                const { error: syncErr } = await supabaseAdmin
                    .from('profiles')
                    .upsert(insertPayload);
                if (!syncErr) {
                    profileRows.unshift({
                        ...insertPayload,
                        password_status: syncedStatus,
                        created_at: u.created_at || new Date().toISOString(),
                        kecamatan: metaKecId ? { nama: kecNamaById.get(metaKecId) || '' } : null,
                        lembaga: metaLemId
                            ? { nama: lemObj?.nama || '', kecamatan_id: lemObj?.kecamatan_id || '' }
                            : null,
                    });
                }
            }
        }

        const authById = new Map<string, (typeof allAuthUsers)[number]>();
        for (const u of allAuthUsers) {
            if (u.id) authById.set(String(u.id), u);
        }

        const users = profileRows.map((row) => {
            const id = String(row.id || '');
            const authUser = authById.get(id);
            const meta = (authUser?.user_metadata || {}) as Record<string, unknown>;
            const kec = row.kecamatan as { nama?: string } | null;
            const lem = row.lembaga as { nama?: string; kecamatan_id?: string } | null;

            const resolvedLemId =
                (row.lembaga_id ? String(row.lembaga_id) : null) ??
                (typeof meta.lembaga_id === 'string' ? meta.lembaga_id : null);
            const fallbackLemObj = resolvedLemId ? lemById.get(String(resolvedLemId)) : undefined;

            const resolvedKecId =
                (row.kecamatan_id ? String(row.kecamatan_id) : null) ??
                (lem?.kecamatan_id ? String(lem.kecamatan_id) : null) ??
                (fallbackLemObj?.kecamatan_id || null) ??
                (typeof meta.kecamatan_id === 'string' ? meta.kecamatan_id : null);

            const dbStatus = hasPasswordStatusCol ? row.password_status : null;
            const metaStatus = meta.password_status;
            const resolvedStatus =
                dbStatus === 'changed' || dbStatus === 'default'
                    ? dbStatus
                    : metaStatus === 'changed' || metaStatus === 'default'
                      ? metaStatus
                      : 'default';

            const isBanned = Boolean(
                authUser?.banned_until &&
                    new Date(authUser.banned_until).getTime() > Date.now()
            );
            const resolvedAktif = isBanned
                ? false
                : hasAktifCol && typeof row.aktif === 'boolean'
                  ? row.aktif
                  : meta.aktif === false
                    ? false
                    : true;

            const resolvedRoleValue =
                row.role || (typeof meta.role === 'string' ? meta.role : 'operator_sekolah');
            const resolvedJenjangScope =
                normalizeRole(String(resolvedRoleValue)) === 'admin_kecamatan'
                    ? scopeById.get(id) || normalizeAdminKecamatanScope(meta.jenjang_scope)
                    : null;

            return {
                id,
                email: authUser?.email || (typeof row.email === 'string' ? row.email : '') || '',
                nama: row.nama || (typeof meta.nama === 'string' ? meta.nama : ''),
                role: resolvedRoleValue,
                kecamatan_id: resolvedKecId,
                kecamatan_nama:
                    kec?.nama ||
                    (resolvedKecId ? kecNamaById.get(String(resolvedKecId)) : null) ||
                    (typeof meta.kecamatan_nama === 'string' ? meta.kecamatan_nama : null),
                lembaga_id: resolvedLemId,
                lembaga_nama:
                    lem?.nama ||
                    fallbackLemObj?.nama ||
                    (typeof meta.lembaga_nama === 'string' ? meta.lembaga_nama : null),
                jenjang_scope: resolvedJenjangScope,
                password_status: resolvedStatus,
                aktif: resolvedAktif,
                created_at: row.created_at ?? authUser?.created_at ?? new Date().toISOString(),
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
            jenjang_scope,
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

        if (!isValidEmail(cleanEmail)) {
            return NextResponse.json(
                { error: 'Format email tidak valid.' },
                { status: 400 }
            );
        }

        if (resolvedPassword.length < 6) {
            return NextResponse.json(
                { error: 'Kata sandi minimal 6 karakter.' },
                { status: 400 }
            );
        }

        const scope = await resolveAccountScope(supabaseAdmin, {
            role,
            kecamatan_id,
            kecamatan_nama,
            lembaga_id,
            lembaga_nama,
            jenjang,
            jenjang_scope,
        });

        const passwordStatus = resolvedPassword === '123456' ? 'default' : 'changed';

        const { data: created, error: createErr } =
            await supabaseAdmin.auth.admin.createUser({
                email: cleanEmail,
                password: resolvedPassword,
                email_confirm: true,
                user_metadata: {
                    nama: cleanNama,
                    role: scope.role,
                    password_status: passwordStatus,
                    aktif: true,
                    kecamatan_id: scope.kecamatan_id,
                    kecamatan_nama: scope.kecamatan_nama,
                    lembaga_id: scope.lembaga_id,
                    lembaga_nama: scope.lembaga_nama,
                    jenjang_scope: scope.jenjang_scope,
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
            role: scope.role,
            kecamatan_id: scope.kecamatan_id,
            lembaga_id: scope.lembaga_id,
            password_status: passwordStatus,
            aktif: true,
        };

        const { error: profileScopeErr } = await supabaseAdmin
            .from('profiles')
            .upsert({
                ...payloadWithStatus,
                jenjang_scope: scope.jenjang_scope,
            });

        if (profileScopeErr) {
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
                        role: scope.role,
                        kecamatan_id: scope.kecamatan_id,
                        lembaga_id: scope.lembaga_id,
                    });

                if (fallbackProfileErr) {
                    return NextResponse.json({ error: fallbackProfileErr.message }, { status: 400 });
                }
            }
        }

        return NextResponse.json({
            id: created.user.id,
            password_status: passwordStatus,
            aktif: true,
            kecamatan_id: scope.kecamatan_id,
            kecamatan_nama: scope.kecamatan_nama,
            lembaga_id: scope.lembaga_id,
            lembaga_nama: scope.lembaga_nama,
            jenjang_scope: scope.jenjang_scope,
        });
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Terjadi kesalahan server.';
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}

export async function PUT(req: NextRequest) {
    try {
        const supabaseAdmin = getAdminClient();
        if (!supabaseAdmin) {
            return NextResponse.json(
                { error: 'SUPABASE_SERVICE_ROLE_KEY belum diatur di environment.' },
                { status: 500 }
            );
        }

        const body = await req.json().catch(() => ({}));
        const cleanId = toValidUuid(body?.id);
        const requesterId = toValidUuid(body?.requesterId);
        const cleanNama = typeof body?.nama === 'string' ? body.nama.trim() : '';
        const cleanEmail =
            typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
        const cleanPassword =
            typeof body?.password === 'string' ? body.password.trim() : '';
        const nextAktif = body?.aktif !== false;

        if (!cleanId) {
            return NextResponse.json(
                { error: 'ID akun tidak valid untuk diperbarui di server.' },
                { status: 400 }
            );
        }
        if (!cleanNama) {
            return NextResponse.json(
                { error: 'Nama lengkap wajib diisi.' },
                { status: 400 }
            );
        }
        if (!cleanEmail || !isValidEmail(cleanEmail)) {
            return NextResponse.json(
                { error: 'Format email tidak valid.' },
                { status: 400 }
            );
        }
        if (cleanPassword && cleanPassword.length < 6) {
            return NextResponse.json(
                { error: 'Kata sandi baru minimal 6 karakter.' },
                { status: 400 }
            );
        }

        const scope = await resolveAccountScope(supabaseAdmin, {
            role: body?.role,
            kecamatan_id: body?.kecamatan_id,
            kecamatan_nama: body?.kecamatan_nama,
            lembaga_id: body?.lembaga_id,
            lembaga_nama: body?.lembaga_nama,
            jenjang: body?.jenjang,
            jenjang_scope: body?.jenjang_scope,
        });

        if (requesterId && requesterId === cleanId) {
            if (scope.role !== 'admin_dinas' || !nextAktif) {
                return NextResponse.json(
                    {
                        error: 'Anda tidak dapat menurunkan peran atau menonaktifkan akun yang sedang login.',
                    },
                    { status: 400 }
                );
            }
        }

        if (scope.role === 'admin_kecamatan' && !scope.kecamatan_id) {
            return NextResponse.json(
                { error: 'Kecamatan wajib dipilih untuk peran Admin Kecamatan.' },
                { status: 400 }
            );
        }

        if (
            scope.role === 'operator_sekolah' &&
            (!scope.lembaga_id || !scope.kecamatan_id)
        ) {
            return NextResponse.json(
                {
                    error: 'Lembaga / sekolah dan kecamatan wajib terhubung untuk peran Operator Sekolah.',
                },
                { status: 400 }
            );
        }

        const allAuthUsers = await listAllAuthUsers(supabaseAdmin);
        const emailConflict = allAuthUsers.find(
            (u) =>
                String(u.id) !== cleanId &&
                String(u.email || '').trim().toLowerCase() === cleanEmail
        );
        if (emailConflict) {
            return NextResponse.json(
                { error: 'Email tersebut sudah digunakan oleh akun lain.' },
                { status: 400 }
            );
        }

        const existingAuth = allAuthUsers.find((u) => String(u.id) === cleanId);
        const existingMeta = (existingAuth?.user_metadata || {}) as Record<string, unknown>;
        const nextPasswordStatus = cleanPassword
            ? cleanPassword === '123456'
                ? 'default'
                : 'changed'
            : typeof existingMeta.password_status === 'string'
              ? existingMeta.password_status
              : 'default';

        const mergedMeta = {
            ...existingMeta,
            nama: cleanNama,
            role: scope.role,
            kecamatan_id: scope.kecamatan_id,
            kecamatan_nama: scope.kecamatan_nama,
            lembaga_id: scope.lembaga_id,
            lembaga_nama: scope.lembaga_nama,
            jenjang_scope: scope.jenjang_scope,
            password_status: nextPasswordStatus,
            aktif: nextAktif,
        };

        const authUpdatePayload: {
            email: string;
            email_confirm: boolean;
            ban_duration: string;
            user_metadata: Record<string, unknown>;
            password?: string;
        } = {
            email: cleanEmail,
            email_confirm: true,
            ban_duration: nextAktif ? 'none' : '876000h',
            user_metadata: mergedMeta,
        };
        if (cleanPassword) {
            authUpdatePayload.password = cleanPassword;
        }

        const { error: authErr } = await supabaseAdmin.auth.admin.updateUserById(
            cleanId,
            authUpdatePayload
        );

        if (authErr) {
            return NextResponse.json({ error: authErr.message }, { status: 400 });
        }

        const nowIso = new Date().toISOString();
        const baseProfilePayload = {
            id: cleanId,
            email: cleanEmail,
            nama: cleanNama,
            role: scope.role,
            kecamatan_id: scope.kecamatan_id,
            lembaga_id: scope.lembaga_id,
        };

        const { error: profScopeErr } = await supabaseAdmin
            .from('profiles')
            .upsert({
                ...baseProfilePayload,
                password_status: nextPasswordStatus,
                aktif: nextAktif,
                jenjang_scope: scope.jenjang_scope,
                updated_at: nowIso,
            });

        if (profScopeErr) {
            const { error: profErr } = await supabaseAdmin
                .from('profiles')
                .upsert({
                    ...baseProfilePayload,
                    password_status: nextPasswordStatus,
                    aktif: nextAktif,
                    updated_at: nowIso,
                });

            if (profErr) {
                const { error: fallbackProfErr } = await supabaseAdmin
                    .from('profiles')
                    .upsert(baseProfilePayload);
                if (fallbackProfErr) {
                    return NextResponse.json(
                        { error: fallbackProfErr.message },
                        { status: 400 }
                    );
                }
            }
        }

        return NextResponse.json({
            ok: true,
            passwordChanged: Boolean(cleanPassword),
            user: {
                id: cleanId,
                nama: cleanNama,
                email: cleanEmail,
                role: scope.role,
                kecamatan_id: scope.kecamatan_id,
                kecamatan_nama: scope.kecamatan_nama,
                lembaga_id: scope.lembaga_id,
                lembaga_nama: scope.lembaga_nama,
                jenjang_scope: scope.jenjang_scope,
                password_status: nextPasswordStatus,
                aktif: nextAktif,
            },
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
        const result = await deleteUserAccountEverywhere(supabaseAdmin, {
            id: typeof body?.id === 'string' ? body.id : null,
            email: typeof body?.email === 'string' ? body.email : null,
        });

        return NextResponse.json({ ok: true, id: result.id });
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Terjadi kesalahan server.';
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}