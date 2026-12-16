'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
    UserCheck,
    Search,
    Plus,
    Pencil,
    Trash2,
    Phone,
    Download,
    UploadCloud,
    CheckCircle2,
    AlertCircle,
    Printer,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, JenjangBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ImportResultModal } from '@/components/ui/ImportResultModal';
import {
    TablePaginationControls,
    TableRowLimitBar,
} from '@/components/ui/TablePaginationControls';
import { AppDataStore } from '@/lib/store';
import {
    PTK,
    Lembaga,
    Kecamatan,
    UserProfile,
    Jenjang,
    BulkImportResult,
    normalizeRole,
    normalizeAdminKecamatanScope,
    getAdminKecamatanScopeLabel,
    isJenjangAllowedForScope,
} from '@/lib/types';
import {
    generatePTKTemplate,
    parseAndValidatePTKExcel,
    generatePTKErrorReport,
    exportPTKToExcel,
    normalizeOptionalNuptk,
    ParsedPTKExcelRow,
} from '@/lib/excel';

function toValidJenjang(val?: string | null): Jenjang {
    const upper = (val ?? '').toUpperCase();
    if (upper === 'KB' || upper === 'TK' || upper === 'SPS' || upper === 'TPA') {
        return upper;
    }
    return 'TK';
}

async function resolveOperatorSchool(
    user: UserProfile
): Promise<{ user: UserProfile; school: Lembaga | undefined }> {
    const syncedUser = await AppDataStore.ensureOperatorLembaga(user);
    const allLembaga = AppDataStore.getLembagaList();

    let school: Lembaga | undefined;
    if (syncedUser.lembaga_id) {
        school = allLembaga.find(
            (item) => String(item.id) === String(syncedUser.lembaga_id)
        );
    }
    if (!school && !syncedUser.lembaga_id && syncedUser.lembaga_nama) {
        const targetName = syncedUser.lembaga_nama.trim().toLowerCase();
        const targetKecId = syncedUser.kecamatan_id
            ? String(syncedUser.kecamatan_id)
            : '';
        school = allLembaga.find(
            (item) =>
                (item.nama ?? '').trim().toLowerCase() === targetName &&
                (!targetKecId || String(item.kecamatan_id) === targetKecId)
        );
    }

    return { user: syncedUser, school };
}

function formatWaLink(rawPhone: string): string {
    const digits = (rawPhone ?? '').replace(/[^0-9]/g, '');
    if (!digits) return '#';
    if (digits.startsWith('0')) {
        return `https://wa.me/62${digits.slice(1)}`;
    }
    if (digits.startsWith('62')) {
        return `https://wa.me/${digits}`;
    }
    return `https://wa.me/62${digits}`;
}

function PTKContent() {
    const searchParams = useSearchParams();
    const preselectedLembaga = searchParams?.get('lembaga_id') || 'all';
    const preselectedKecamatan = searchParams?.get('kecamatan_id') || 'all';

    const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
    const [ptkList, setPtkList] = useState<PTK[]>([]);
    const [lembagaList, setLembagaList] = useState<Lembaga[]>([]);
    const [kecamatanList, setKecamatanList] = useState<Kecamatan[]>([]);

    // Filters
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedKecamatan, setSelectedKecamatan] = useState('all');
    const [selectedLembaga, setSelectedLembaga] = useState('all');
    const [selectedJabatan, setSelectedJabatan] = useState('all');

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(8);

    // Modal Tambah/Edit & Hapus
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingPTK, setEditingPTK] = useState<PTK | null>(null);
    const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

    // Modal Unggah Excel PTK
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [uploadFileName, setUploadFileName] = useState('');
    const [uploadTargetLembagaId, setUploadTargetLembagaId] = useState('');
    const [uploadMode, setUploadMode] = useState<'perbarui' | 'ganti_semua'>('perbarui');
    const [parsedPtkRows, setParsedPtkRows] = useState<ParsedPTKExcelRow[]>([]);
    const [isParsingFile, setIsParsingFile] = useState(false);
    const [isSavingUpload, setIsSavingUpload] = useState(false);
    const [uploadFeedback, setUploadFeedback] = useState('');
    const [importResult, setImportResult] = useState<BulkImportResult | null>(null);
    const [isImportResultOpen, setIsImportResultOpen] = useState(false);

    // Form Fields
    const [formNama, setFormNama] = useState('');
    const [formNuptk, setFormNuptk] = useState('');
    const [formJabatan, setFormJabatan] = useState<'Kepala Sekolah' | 'Guru'>('Guru');
    const [formAlamat, setFormAlamat] = useState('');
    const [formNoWa, setFormNoWa] = useState('');
    const [formLembagaId, setFormLembagaId] = useState('');
    const [formError, setFormError] = useState('');
    const [isSavingForm, setIsSavingForm] = useState(false);

    const loadData = async () => {
        let user = AppDataStore.getCurrentUser();
        const role = normalizeRole(user.role);

        const allLembaga = AppDataStore.getLembagaList();
        const allKecamatan = AppDataStore.getKecamatan();
        const allPTK = AppDataStore.getPTKList();

        if (role === 'operator_sekolah') {
            const { user: ensuredUser, school: resolvedSchool } = await resolveOperatorSchool(user);
            user = ensuredUser;
            const ownLembagaId = resolvedSchool
                ? String(resolvedSchool.id)
                : user.lembaga_id
                    ? String(user.lembaga_id)
                    : '';

            setCurrentUser(user);

            const refreshedLembaga = AppDataStore.getLembagaList();
            const ownLembaga = resolvedSchool
                ? refreshedLembaga.filter(
                    (item) => String(item.id) === String(resolvedSchool.id)
                )
                : ownLembagaId
                    ? refreshedLembaga.filter((item) => String(item.id) === ownLembagaId)
                    : [];
            const ownKecId = resolvedSchool?.kecamatan_id
                ? String(resolvedSchool.kecamatan_id)
                : user.kecamatan_id
                    ? String(user.kecamatan_id)
                    : '';

            setLembagaList(ownLembaga);
            setUploadTargetLembagaId(ownLembagaId || String(ownLembaga[0]?.id || ''));
            setKecamatanList(
                ownKecId
                    ? allKecamatan.filter((k) => String(k.id) === ownKecId)
                    : []
            );
            setPtkList(
                ownLembagaId
                    ? allPTK.filter((p) => String(p.lembaga_id) === ownLembagaId)
                    : []
            );
            setSelectedKecamatan('all');
            setSelectedLembaga(ownLembagaId || 'none');
        } else if (role === 'admin_kecamatan') {
            user = await AppDataStore.ensureOperatorLembaga(user);
            setCurrentUser(user);
            const ownKecId = user.kecamatan_id ? String(user.kecamatan_id) : '';
            const ownKecName = (user.kecamatan_nama ?? '').trim().toLowerCase();
            const adminScope = normalizeAdminKecamatanScope(user.jenjang_scope);
            const allLembagaById = new Map(
                allLembaga.map((item) => [String(item.id), item])
            );
            const kecLembaga = allLembaga.filter(
                (item) =>
                    ((ownKecId && String(item.kecamatan_id) === ownKecId) ||
                        (ownKecName &&
                            (item.kecamatan_nama ?? '').trim().toLowerCase() === ownKecName)) &&
                    isJenjangAllowedForScope(item.jenjang, adminScope)
            );
            const allowedLembagaIds = new Set(
                kecLembaga.map((item) => String(item.id))
            );

            setLembagaList(kecLembaga);
            setUploadTargetLembagaId((prev) => prev || String(kecLembaga[0]?.id || ''));
            setKecamatanList(
                ownKecId
                    ? allKecamatan.filter((k) => String(k.id) === ownKecId)
                    : []
            );
            setPtkList(
                allPTK.filter((p) => {
                    const matchKec =
                        (ownKecId && String(p.kecamatan_id) === ownKecId) ||
                        (ownKecName &&
                            (p.kecamatan_nama ?? '').trim().toLowerCase() === ownKecName) ||
                        allowedLembagaIds.has(String(p.lembaga_id));
                    if (!matchKec) return false;
                    if (!adminScope) return true;
                    const resolvedJenjang =
                        p.jenjang || allLembagaById.get(String(p.lembaga_id))?.jenjang;
                    return resolvedJenjang
                        ? isJenjangAllowedForScope(resolvedJenjang, adminScope)
                        : allowedLembagaIds.has(String(p.lembaga_id));
                })
            );
            setSelectedKecamatan(ownKecId || 'none');
            if (
                preselectedLembaga !== 'all' &&
                allowedLembagaIds.has(String(preselectedLembaga))
            ) {
                setSelectedLembaga(String(preselectedLembaga));
            } else {
                setSelectedLembaga('all');
            }
        } else {
            // Admin Dinas
            setCurrentUser(user);
            setLembagaList(allLembaga);
            setKecamatanList(allKecamatan);
            setPtkList(allPTK);
            if (allLembaga.length > 0) {
                setUploadTargetLembagaId((prev) => prev || String(allLembaga[0].id));
            }

            if (preselectedLembaga !== 'all') {
                const targetLembaga = allLembaga.find(
                    (item) => String(item.id) === String(preselectedLembaga)
                );
                if (targetLembaga) {
                    setSelectedKecamatan(String(targetLembaga.kecamatan_id));
                    setSelectedLembaga(String(targetLembaga.id));
                    setUploadTargetLembagaId(String(targetLembaga.id));
                }
            } else {
                setSelectedKecamatan(preselectedKecamatan);
                setSelectedLembaga('all');
            }
        }
    };

    useEffect(() => {
        const init = async () => {
            await loadData();
            await AppDataStore.syncFromSupabase();
            await loadData();
        };
        void init();
    }, [preselectedLembaga, preselectedKecamatan]);

    if (!currentUser) return null;

    const role = normalizeRole(currentUser.role);
    const adminKecScope =
        role === 'admin_kecamatan'
            ? normalizeAdminKecamatanScope(currentUser.jenjang_scope)
            : null;
    const adminKecScopeLabel = getAdminKecamatanScopeLabel(adminKecScope);
    const ownSchool = role === 'operator_sekolah' ? lembagaList[0] : undefined;
    const effectiveOperatorLembagaId =
        ownSchool?.id || currentUser.lembaga_id || '';
    const lembagaJenjangById = new Map(
        lembagaList.map((l) => [String(l.id), l.jenjang])
    );

    const filteredPTK = ptkList.filter((p) => {
        if (role === 'operator_sekolah') {
            if (
                !effectiveOperatorLembagaId ||
                String(p.lembaga_id) !== String(effectiveOperatorLembagaId)
            ) {
                return false;
            }
        }

        if (role === 'admin_kecamatan') {
            const ownKecId = currentUser.kecamatan_id
                ? String(currentUser.kecamatan_id)
                : '';
            const allowedLembagaIds = new Set(lembagaList.map((l) => String(l.id)));
            const matchKec =
                (ownKecId && String(p.kecamatan_id) === ownKecId) ||
                allowedLembagaIds.has(String(p.lembaga_id));
            if (!matchKec) return false;
            if (adminKecScope) {
                const resolvedJenjang =
                    p.jenjang || lembagaJenjangById.get(String(p.lembaga_id));
                const matchScope = resolvedJenjang
                    ? isJenjangAllowedForScope(resolvedJenjang, adminKecScope)
                    : allowedLembagaIds.has(String(p.lembaga_id));
                if (!matchScope) return false;
            }
        }

        if (
            role === 'admin_dinas' &&
            selectedKecamatan !== 'all' &&
            String(p.kecamatan_id) !== String(selectedKecamatan)
        ) {
            return false;
        }

        if (
            role !== 'operator_sekolah' &&
            selectedLembaga !== 'all' &&
            String(p.lembaga_id) !== String(selectedLembaga)
        ) {
            return false;
        }

        if (
            selectedJabatan !== 'all' &&
            (p.jabatan ?? '').toLowerCase() !== selectedJabatan.toLowerCase()
        ) {
            return false;
        }

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            const matchNama = (p.nama ?? '').toLowerCase().includes(q);
            const matchNuptk = p.nuptk ? p.nuptk.includes(q) : false;
            const matchJabatan = (p.jabatan ?? '').toLowerCase().includes(q);
            const matchAlamat = (p.alamat ?? '').toLowerCase().includes(q);
            const matchWa = (p.no_whatsapp ?? '').includes(q);
            return matchNama || matchNuptk || matchJabatan || matchAlamat || matchWa;
        }

        return true;
    });

    const totalPages = Math.ceil(filteredPTK.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const paginatedPTK = filteredPTK.slice(
        (safePage - 1) * itemsPerPage,
        safePage * itemsPerPage
    );

    const canModify = role === 'admin_dinas' || role === 'operator_sekolah';

    const handleDownloadTemplate = () => {
        const bytes = generatePTKTemplate();
        const blob = new Blob([bytes as unknown as BlobPart], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Template_Data_PTK_PAUDNI_Boyolali.xlsx';
        a.click();
        URL.revokeObjectURL(url);
    };

    const ptkScopeLabel = (() => {
        const baseScope =
            role === 'operator_sekolah'
                ? ownSchool?.nama || currentUser.lembaga_nama || 'Lembaga'
                : role === 'admin_kecamatan'
                    ? `Kecamatan ${currentUser.kecamatan_nama || '-'}${
                          adminKecScopeLabel ? ` (${adminKecScopeLabel})` : ''
                      }`
                    : selectedLembaga !== 'all'
                        ? lembagaList.find((l) => String(l.id) === String(selectedLembaga))
                              ?.nama || 'Lembaga Terpilih'
                        : selectedKecamatan !== 'all'
                            ? `Kecamatan ${
                                  kecamatanList.find(
                                      (k) => String(k.id) === String(selectedKecamatan)
                                  )?.nama || '-'
                              }`
                            : 'Kabupaten Boyolali';
        return `${baseScope}${selectedJabatan !== 'all' ? ` (${selectedJabatan})` : ''}`;
    })();
    const ptkExportTitle = `DATA PENDIDIK & TENAGA KEPENDIDIKAN (PTK) PAUDNI — ${ptkScopeLabel}`;

    const handleExportExcel = () => {
        const bytes = exportPTKToExcel(filteredPTK, { title: ptkExportTitle });
        const blob = new Blob([bytes as unknown as BlobPart], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Data_PTK_PAUDNI_Boyolali_${new Date().toISOString().slice(0, 10)}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleOpenUploadModal = async () => {
        await loadData();
        setUploadMode('perbarui');
        setUploadFeedback('');
        setParsedPtkRows([]);
        setUploadFileName('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        setUploadTargetLembagaId(
            role === 'operator_sekolah'
                ? String(effectiveOperatorLembagaId || lembagaList[0]?.id || '')
                : String(uploadTargetLembagaId || lembagaList[0]?.id || '')
        );
        setIsUploadModalOpen(true);
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadFeedback('');
        setUploadFileName(file.name);
        setIsParsingFile(true);

        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const buffer = ev.target?.result as ArrayBuffer;
                const res = parseAndValidatePTKExcel(buffer);
                setParsedPtkRows(res.rows);
            } catch (err: any) {
                setUploadFeedback(`Gagal membaca file Excel: ${err.message}`);
            } finally {
                setIsParsingFile(false);
            }
        };
        reader.readAsArrayBuffer(file);
    };

    const handleDownloadUploadErrors = () => {
        const failed = parsedPtkRows.filter((r) => !r.isValid);
        if (failed.length === 0) return;
        const bytes = generatePTKErrorReport(failed);
        const blob = new Blob([bytes as unknown as BlobPart], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Laporan_Error_PTK_${new Date().toISOString().slice(0, 10)}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleSaveUploadedPTK = async () => {
        setUploadFeedback('');

        let targetId =
            role === 'operator_sekolah'
                ? String(
                    effectiveOperatorLembagaId ||
                    lembagaList[0]?.id ||
                    uploadTargetLembagaId ||
                    ''
                ).trim()
                : String(uploadTargetLembagaId || lembagaList[0]?.id || '').trim();

        if (!targetId && role === 'operator_sekolah') {
            const { school: ensuredSchool } = await resolveOperatorSchool(currentUser);
            if (ensuredSchool) {
                targetId = String(ensuredSchool.id);
            }
        }

        if (!targetId) {
            setUploadFeedback(
                'Lembaga tujuan belum terhubung. Silakan pilih lembaga terlebih dahulu.'
            );
            return;
        }

        const validRows = parsedPtkRows.filter((r) => r.isValid);
        const invalidCount = parsedPtkRows.filter((r) => !r.isValid).length;
        if (validRows.length === 0) {
            setUploadFeedback('Tidak ada baris PTK valid untuk disimpan.');
            return;
        }

        setIsSavingUpload(true);
        try {
            const res = await AppDataStore.bulkUpsertPTK(
                validRows,
                invalidCount,
                targetId,
                uploadMode,
                uploadFileName || 'Data_PTK_PAUDNI_Boyolali.xlsx',
                currentUser
            );

            setIsUploadModalOpen(false);
            setParsedPtkRows([]);
            setUploadFileName('');
            setUploadFeedback('');
            setCurrentPage(1);
            await loadData();
            setImportResult(res);
            setIsImportResultOpen(true);
        } catch (err: any) {
            setUploadFeedback(err?.message || 'Gagal menyimpan data Excel PTK.');
        } finally {
            setIsSavingUpload(false);
        }
    };

    const handleOpenAdd = async () => {
        await loadData();
        setEditingPTK(null);
        setFormNama('');
        setFormNuptk('');
        setFormJabatan('Guru');
        setFormAlamat('');
        setFormNoWa('');
        setFormLembagaId(
            role === 'operator_sekolah'
                ? String(effectiveOperatorLembagaId || lembagaList[0]?.id || '')
                : lembagaList[0]?.id || ''
        );
        setFormError('');
        setIsModalOpen(true);
    };

    const handleOpenEdit = (item: PTK) => {
        if (
            role === 'operator_sekolah' &&
            (!effectiveOperatorLembagaId ||
                String(item.lembaga_id) !== String(effectiveOperatorLembagaId))
        ) {
            return;
        }
        setEditingPTK(item);
        setFormNama(item.nama);
        setFormNuptk(item.nuptk || '');
        setFormJabatan(
            item.jabatan === 'Kepala Sekolah' ? 'Kepala Sekolah' : 'Guru'
        );
        setFormAlamat(item.alamat);
        setFormNoWa(item.no_whatsapp);
        setFormLembagaId(
            role === 'operator_sekolah' && effectiveOperatorLembagaId
                ? String(effectiveOperatorLembagaId)
                : item.lembaga_id
        );
        setFormError('');
        setIsModalOpen(true);
    };

    const handleSavePTK = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError('');

        let targetLembagaId =
            role === 'operator_sekolah'
                ? String(
                    effectiveOperatorLembagaId ||
                    lembagaList[0]?.id ||
                    formLembagaId ||
                    ''
                ).trim()
                : String(formLembagaId || '').trim();

        if (!targetLembagaId && role === 'operator_sekolah') {
            const { school: ensuredSchool } = await resolveOperatorSchool(currentUser);
            if (ensuredSchool) {
                targetLembagaId = String(ensuredSchool.id);
            }
        }

        const cleanWa = formNoWa.replace(/[^0-9]/g, '').trim();
        const { isProvided: hasNuptk, digits: cleanNuptk } =
            normalizeOptionalNuptk(formNuptk);

        if (!targetLembagaId) {
            setFormError('Akun Anda belum terhubung dengan lembaga sekolah.');
            return;
        }
        if (!formNama.trim()) {
            setFormError('Nama lengkap PTK wajib diisi.');
            return;
        }
        if (hasNuptk && cleanNuptk.length !== 16) {
            setFormError('Jika diisi, NUPTK harus berupa 16 digit angka.');
            return;
        }
        if (!formAlamat.trim()) {
            setFormError('Alamat rumah wajib diisi.');
            return;
        }
        if (!cleanWa || cleanWa.length < 9) {
            setFormError(
                'Nomor WhatsApp aktif wajib diisi (minimal 9 digit angka).'
            );
            return;
        }

        setIsSavingForm(true);
        try {
            await AppDataStore.savePTK(
                {
                    id: editingPTK ? editingPTK.id : undefined,
                    nama: formNama.trim(),
                    nuptk: cleanNuptk || null,
                    jabatan: formJabatan,
                    alamat: formAlamat.trim(),
                    no_whatsapp: cleanWa,
                    lembaga_id: targetLembagaId,
                },
                currentUser
            );

            setIsModalOpen(false);
            await loadData();
        } catch (err: any) {
            setFormError(err.message || 'Gagal menyimpan data PTK.');
        } finally {
            setIsSavingForm(false);
        }
    };

    const handleDeletePTK = async (id: string) => {
        try {
            if (await AppDataStore.deletePTK(id, currentUser)) {
                setDeleteConfirmId(null);
                await loadData();
            }
        } catch (err: any) {
            alert(err?.message || 'Gagal menghapus data PTK.');
            setDeleteConfirmId(null);
        }
    };

    const validUploadCount = parsedPtkRows.filter((r) => r.isValid).length;
    const invalidUploadCount = parsedPtkRows.filter((r) => !r.isValid).length;
    const effectiveUploadLembagaId =
        role === 'operator_sekolah'
            ? String(effectiveOperatorLembagaId || lembagaList[0]?.id || uploadTargetLembagaId || '')
            : String(uploadTargetLembagaId || lembagaList[0]?.id || '');

    const isUploadRowExisting = (row: ParsedPTKExcelRow) => {
        if (!row.isValid || uploadMode === 'ganti_semua') return false;
        const cleanNuptk = normalizeOptionalNuptk(row.nuptk).digits.toLowerCase();
        const cleanNama = String(row.nama || '').trim().toLowerCase();
        return ptkList.some(
            (p) =>
                String(p.lembaga_id) === effectiveUploadLembagaId &&
                (cleanNuptk
                    ? String(p.nuptk || '').trim().toLowerCase() === cleanNuptk
                    : String(p.nama || '').trim().toLowerCase() === cleanNama)
        );
    };
    const existingUploadMatchCount = parsedPtkRows.filter((r) => isUploadRowExisting(r)).length;
    const newUploadEstimatedCount = Math.max(0, validUploadCount - existingUploadMatchCount);

    return (
        <AppLayout
            title="Pendidik & Tenaga Kependidikan"
            subtitle={
                role === 'operator_sekolah'
                    ? `Kelola data Kepala Sekolah dan Guru ${ownSchool?.nama || currentUser.lembaga_nama || currentUser.nama || 'lembaga yang Anda ampu'}`
                    : role === 'admin_kecamatan'
                        ? `Data Kepala Sekolah dan Guru${adminKecScopeLabel ? ` naungan ${adminKecScopeLabel}` : ''} di Kecamatan ${currentUser.kecamatan_nama || ''}`
                        : 'Kelola dan pantau data Kepala Sekolah dan Guru se-Kabupaten Boyolali'
            }
            breadcrumbs={[{ label: 'Data PTK' }]}
        >
            {/* Top Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 no-print">
                <div>
                    <span className="text-xs font-semibold text-slate-500">
                        Ditemukan{' '}
                        <strong className="text-blue-700">{filteredPTK.length}</strong>{' '}
                        pendidik &amp; tenaga kependidikan
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handleExportExcel}
                        leftIcon={<Download className="w-4 h-4" />}
                    >
                        Ekspor Excel
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => window.print()}
                        disabled={filteredPTK.length === 0}
                        leftIcon={<Printer className="w-4 h-4" />}
                    >
                        Cetak / PDF
                    </Button>

                    {canModify && (
                        <>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleDownloadTemplate}
                                leftIcon={<Download className="w-4 h-4" />}
                            >
                                Unduh Template
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleOpenUploadModal}
                                leftIcon={<UploadCloud className="w-4 h-4" />}
                            >
                                Unggah Excel
                            </Button>
                            <Button
                                variant="primary"
                                size="sm"
                                onClick={handleOpenAdd}
                                leftIcon={<Plus className="w-4 h-4" />}
                            >
                                Tambah Data PTK
                            </Button>
                        </>
                    )}
                </div>
            </div>

            {/* Filter Card */}
            <Card className="mb-6 no-print">
                <CardContent className="p-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Pencarian (Nama / NUPTK / Alamat / WA)
                            </label>
                            <div className="relative">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                                <input
                                    type="text"
                                    placeholder="Ketik kata kunci..."
                                    value={searchQuery}
                                    onChange={(e) => {
                                        setSearchQuery(e.target.value);
                                        setCurrentPage(1);
                                    }}
                                    className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 outline-none"
                                />
                            </div>
                        </div>

                        {role === 'admin_dinas' && (
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Kecamatan
                                </label>
                                <select
                                    value={selectedKecamatan}
                                    onChange={(e) => {
                                        setSelectedKecamatan(e.target.value);
                                        setSelectedLembaga('all');
                                        setCurrentPage(1);
                                    }}
                                    className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 focus:ring-1 focus:ring-blue-600 outline-none"
                                >
                                    <option value="all">Semua Kecamatan</option>
                                    {kecamatanList.map((k) => (
                                        <option key={k.id} value={k.id}>
                                            Kec. {k.nama}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {role !== 'operator_sekolah' && (
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Lembaga
                                </label>
                                <select
                                    value={selectedLembaga}
                                    onChange={(e) => {
                                        setSelectedLembaga(e.target.value);
                                        setCurrentPage(1);
                                    }}
                                    className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 focus:ring-1 focus:ring-blue-600 outline-none truncate"
                                >
                                    <option value="all">Semua Lembaga</option>
                                    {lembagaList
                                        .filter(
                                            (l) =>
                                                selectedKecamatan === 'all' ||
                                                String(l.kecamatan_id) === String(selectedKecamatan)
                                        )
                                        .map((l) => (
                                            <option key={l.id} value={l.id}>
                                                {l.nama} ({l.jenjang})
                                            </option>
                                        ))}
                                </select>
                            </div>
                        )}

                        <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Jabatan
                            </label>
                            <select
                                value={selectedJabatan}
                                onChange={(e) => {
                                    setSelectedJabatan(e.target.value);
                                    setCurrentPage(1);
                                }}
                                className="w-full text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-700 focus:ring-1 focus:ring-blue-600 outline-none"
                            >
                                <option value="all">Semua Jabatan</option>
                                <option value="Kepala Sekolah">Kepala Sekolah</option>
                                <option value="Guru">Guru</option>
                            </select>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* PTK Data Table */}
            <Card className="print:hidden">
                <TableRowLimitBar
                    currentPage={safePage}
                    totalPages={totalPages}
                    totalItems={filteredPTK.length}
                    itemsPerPage={itemsPerPage}
                    onItemsPerPageChange={(next) => {
                        setItemsPerPage(next);
                        setCurrentPage(1);
                    }}
                    itemLabel="PTK"
                />
                <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                                <th className="py-3 px-4 w-12 text-center">No</th>
                                <th className="py-3 px-4">Nama &amp; NUPTK</th>
                                <th className="py-3 px-4">Jabatan</th>
                                <th className="py-3 px-4">Alamat Rumah</th>
                                <th className="py-3 px-4">No. WhatsApp Aktif</th>
                                <th className="py-3 px-4">Lembaga</th>
                                {canModify && (
                                    <th className="py-3 px-4 text-center w-24 no-print">Aksi</th>
                                )}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {paginatedPTK.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={canModify ? 7 : 6}
                                        className="py-12 text-center text-slate-400"
                                    >
                                        <UserCheck className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                                        <p className="font-semibold text-slate-600">
                                            Tidak ada data PTK
                                        </p>
                                        <p className="text-[11px] mt-0.5">
                                            Coba sesuaikan kata kunci pencarian atau filter yang dipilih.
                                        </p>
                                    </td>
                                </tr>
                            ) : (
                                <>
                                    {paginatedPTK.map((p, idx) => (
                                        <tr key={p.id} className="hover:bg-slate-50/80 transition print:hidden">
                                            <td className="py-3 px-4 text-center text-slate-400 font-medium">
                                                {(safePage - 1) * itemsPerPage + idx + 1}
                                            </td>
                                            <td className="py-3 px-4">
                                                <p className="font-bold text-slate-900">{p.nama}</p>
                                                <p className="text-[11px] text-slate-500 mt-0.5">
                                                    NUPTK:{' '}
                                                    {p.nuptk ? (
                                                        <span className="font-mono text-blue-700 font-medium">
                                                            {p.nuptk}
                                                        </span>
                                                    ) : (
                                                        <span className="italic text-slate-400">
                                                            Opsional / Belum diisi
                                                        </span>
                                                    )}
                                                </p>
                                            </td>
                                            <td className="py-3 px-4">
                                                <Badge
                                                    variant={
                                                        p.jabatan === 'Kepala Sekolah' ? 'info' : 'default'
                                                    }
                                                >
                                                    {p.jabatan}
                                                </Badge>
                                            </td>
                                            <td className="py-3 px-4 text-slate-700 max-w-xs">
                                                {p.alamat}
                                            </td>
                                            <td className="py-3 px-4">
                                                <a
                                                    href={formatWaLink(p.no_whatsapp)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1.5 font-mono text-emerald-700 hover:underline font-medium"
                                                >
                                                    <Phone className="w-3.5 h-3.5" />
                                                    {p.no_whatsapp}
                                                </a>
                                            </td>
                                            <td className="py-3 px-4">
                                                <p className="font-semibold text-slate-900 truncate max-w-[180px]">
                                                    {p.lembaga_nama}
                                                </p>
                                                <div className="flex items-center gap-1.5 mt-0.5">
                                                    <JenjangBadge jenjang={toValidJenjang(p.jenjang)} />
                                                    <span className="text-[10px] text-slate-400">
                                                        Kec. {p.kecamatan_nama}
                                                    </span>
                                                </div>
                                            </td>
                                            {canModify && (
                                                <td className="py-3 px-4 text-center no-print">
                                                    <div className="flex items-center justify-center gap-1">
                                                        <button
                                                            onClick={() => handleOpenEdit(p)}
                                                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                                                            title="Edit Data"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            onClick={() => setDeleteConfirmId(p.id)}
                                                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                                            title="Hapus Data"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                </>
                            )}
                        </tbody>
                    </table>
                </CardContent>

                <TablePaginationControls
                    currentPage={safePage}
                    totalPages={totalPages}
                    totalItems={filteredPTK.length}
                    itemsPerPage={itemsPerPage}
                    onPageChange={setCurrentPage}
                    onItemsPerPageChange={(next) => {
                        setItemsPerPage(next);
                        setCurrentPage(1);
                    }}
                    itemLabel="PTK"
                    showRowLimitInput={false}
                    showRangeInfo={false}
                />
            </Card>

            {/* Tabel Khusus Cetak PDF Data PTK (Kolom NUPTK & Nama Terpisah) */}
            <div className="hidden print:block">
                <h2 className="text-xs font-bold uppercase tracking-tight text-slate-900 mb-2">
                    {ptkExportTitle}
                </h2>
                <table className="w-full text-left border-collapse text-xs">
                    <thead>
                        <tr className="bg-slate-100 font-bold">
                            <th className="py-1.5 px-2 text-center w-9">No</th>
                            <th className="py-1.5 px-2">NUPTK</th>
                            <th className="py-1.5 px-2">Nama Lengkap</th>
                            <th className="py-1.5 px-2">Jabatan</th>
                            <th className="py-1.5 px-2">Alamat Rumah</th>
                            <th className="py-1.5 px-2">No. WhatsApp</th>
                            <th className="py-1.5 px-2">Lembaga</th>
                            <th className="py-1.5 px-2">Jenjang</th>
                            <th className="py-1.5 px-2">Kecamatan</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredPTK.length === 0 ? (
                            <tr>
                                <td colSpan={9} className="py-4 text-center">
                                    Tidak ada data PTK.
                                </td>
                            </tr>
                        ) : (
                            filteredPTK.map((p, idx) => (
                                <tr key={`print-${p.id}`}>
                                    <td className="py-1 px-2 text-center">{idx + 1}</td>
                                    <td className="py-1 px-2 font-mono">{p.nuptk || '-'}</td>
                                    <td className="py-1 px-2 font-bold">{p.nama || '-'}</td>
                                    <td className="py-1 px-2">{p.jabatan || '-'}</td>
                                    <td className="py-1 px-2">{p.alamat || '-'}</td>
                                    <td className="py-1 px-2 font-mono">{p.no_whatsapp || '-'}</td>
                                    <td className="py-1 px-2">{p.lembaga_nama || '-'}</td>
                                    <td className="py-1 px-2">{p.jenjang || 'TK'}</td>
                                    <td className="py-1 px-2">{p.kecamatan_nama || '-'}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Modal Unggah Excel PTK */}
            <Modal
                isOpen={isUploadModalOpen}
                onClose={() => setIsUploadModalOpen(false)}
                title="Unggah Data PTK via Excel"
                description="Gunakan template PTK dengan kolom Nama Lengkap, NUPTK, Jabatan, Alamat Rumah, dan No. WhatsApp."
            >
                <div className="space-y-4 text-xs">
                    {uploadFeedback && (
                        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{uploadFeedback}</span>
                        </div>
                    )}

                    {role !== 'operator_sekolah' ? (
                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                                Lembaga Tujuan *
                            </label>
                            <select
                                value={uploadTargetLembagaId}
                                onChange={(e) => setUploadTargetLembagaId(e.target.value)}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800 outline-none focus:ring-1 focus:ring-blue-600"
                            >
                                {lembagaList.map((l) => (
                                    <option key={l.id} value={l.id}>
                                        {l.nama} ({l.jenjang} - Kec. {l.kecamatan_nama})
                                    </option>
                                ))}
                            </select>
                        </div>
                    ) : (
                        <div className="p-2.5 bg-blue-50 rounded-lg text-blue-900 border border-blue-100">
                            <span className="font-bold">Lembaga Tujuan: </span>
                            {ownSchool?.nama ||
                                currentUser.lembaga_nama ||
                                currentUser.nama ||
                                'Lembaga tidak terdeteksi'}
                            {(ownSchool?.kecamatan_nama || currentUser.kecamatan_nama) && (
                                <span className="text-blue-700">
                                    {' '}
                                    (Kec. {ownSchool?.kecamatan_nama || currentUser.kecamatan_nama})
                                </span>
                            )}
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-xs">
                        <label
                            className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition ${uploadMode === 'perbarui'
                                    ? 'border-blue-600 bg-blue-50/50 text-blue-900 font-semibold'
                                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                        >
                            <input
                                type="radio"
                                name="ptkUploadMode"
                                value="perbarui"
                                checked={uploadMode === 'perbarui'}
                                onChange={() => setUploadMode('perbarui')}
                                className="text-blue-600"
                            />
                            <span>Perbarui / Tambah</span>
                        </label>

                        <label
                            className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition ${uploadMode === 'ganti_semua'
                                    ? 'border-rose-600 bg-rose-50/50 text-rose-900 font-semibold'
                                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                        >
                            <input
                                type="radio"
                                name="ptkUploadMode"
                                value="ganti_semua"
                                checked={uploadMode === 'ganti_semua'}
                                onChange={() => setUploadMode('ganti_semua')}
                                className="text-rose-600"
                            />
                            <span>Ganti Semua PTK</span>
                        </label>
                    </div>

                    <div
                        onClick={() => fileInputRef.current?.click()}
                        className="border-2 border-dashed border-slate-300 hover:border-blue-600 rounded-xl p-5 text-center cursor-pointer bg-slate-50/60"
                    >
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            onChange={handleFileSelect}
                            className="hidden"
                        />
                        <UploadCloud className="w-7 h-7 mx-auto text-blue-600 mb-1.5" />
                        <p className="font-bold text-slate-800">
                            {isParsingFile
                                ? 'Memvalidasi file PTK...'
                                : uploadFileName || 'Klik untuk memilih file Excel PTK (.xlsx / .csv)'}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                            Belum punya formatnya? Klik tombol <strong>Unduh Template</strong> di toolbar.
                        </p>
                    </div>

                    {parsedPtkRows.length > 0 && (
                        <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                                <div className="flex flex-wrap items-center gap-2">
                                    <Badge variant="success">{newUploadEstimatedCount} Baru</Badge>
                                    {existingUploadMatchCount > 0 && (
                                        <Badge variant="info">
                                            {existingUploadMatchCount} Sudah Ada (Otomatis Disesuaikan)
                                        </Badge>
                                    )}
                                    {invalidUploadCount > 0 && (
                                        <Badge variant="danger">{invalidUploadCount} Error Format</Badge>
                                    )}
                                </div>
                                {invalidUploadCount > 0 && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={handleDownloadUploadErrors}
                                        leftIcon={<Download className="w-3.5 h-3.5" />}
                                    >
                                        Unduh Error
                                    </Button>
                                )}
                            </div>

                            <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg">
                                <table className="w-full text-left border-collapse text-[11px]">
                                    <thead className="bg-slate-100 sticky top-0">
                                        <tr>
                                            <th className="py-2 px-2">Baris</th>
                                            <th className="py-2 px-2">Status</th>
                                            <th className="py-2 px-2">Nama</th>
                                            <th className="py-2 px-2">Jabatan</th>
                                            <th className="py-2 px-2">Keterangan</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {parsedPtkRows.map((r) => {
                                            const alreadyExists = isUploadRowExisting(r);
                                            const note =
                                                r.errors.length > 0
                                                    ? r.errors.join('; ')
                                                    : r.warnings.length > 0
                                                    ? r.warnings.join('; ')
                                                    : alreadyExists
                                                    ? 'Sudah ada di sistem — otomatis disesuaikan'
                                                    : 'Baru';
                                            return (
                                                <tr
                                                    key={r.rowNumber}
                                                    className={
                                                        !r.isValid
                                                            ? 'bg-rose-50/50'
                                                            : alreadyExists || r.warnings.length > 0
                                                            ? 'bg-blue-50/40'
                                                            : ''
                                                    }
                                                >
                                                    <td className="py-1.5 px-2 font-mono">{r.rowNumber}</td>
                                                    <td className="py-1.5 px-2">
                                                        {!r.isValid ? (
                                                            <span className="text-rose-700 font-semibold">Error</span>
                                                        ) : alreadyExists ? (
                                                            <span className="text-blue-700 font-semibold">Sudah Ada</span>
                                                        ) : (
                                                            <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                                                                <CheckCircle2 className="w-3 h-3" /> Baru
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-1.5 px-2 font-medium">{r.nama || '-'}</td>
                                                    <td className="py-1.5 px-2">{r.jabatan}</td>
                                                    <td
                                                        className={`py-1.5 px-2 ${
                                                            r.errors.length > 0
                                                                ? 'text-rose-700'
                                                                : alreadyExists || r.warnings.length > 0
                                                                ? 'text-blue-700'
                                                                : 'text-slate-500'
                                                        }`}
                                                    >
                                                        {note}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setIsUploadModalOpen(false)}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={validUploadCount === 0 || isParsingFile || isSavingUpload}
                            onClick={handleSaveUploadedPTK}
                        >
                            {isSavingUpload
                                ? 'Menyimpan...'
                                : `Simpan ${validUploadCount} Data Valid`}
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Modal Form Tambah / Edit PTK */}
            <Modal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={
                    editingPTK
                        ? 'Ubah Data Pendidik & Tenaga Kependidikan'
                        : 'Tambah Data Pendidik & Tenaga Kependidikan'
                }
                description="Isi data Kepala Sekolah atau Guru secara lengkap dan akurat."
            >
                <form onSubmit={handleSavePTK} className="space-y-4 text-xs">
                    {formError && (
                        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                            {formError}
                        </div>
                    )}

                    {role === 'admin_dinas' ? (
                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                                Lembaga Naungan *
                            </label>
                            <select
                                value={formLembagaId}
                                onChange={(e) => setFormLembagaId(e.target.value)}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800 outline-none focus:ring-1 focus:ring-blue-600"
                            >
                                {lembagaList.map((l) => (
                                    <option key={l.id} value={l.id}>
                                        {l.nama} ({l.jenjang} - Kec. {l.kecamatan_nama})
                                    </option>
                                ))}
                            </select>
                        </div>
                    ) : (
                        <div className="p-2.5 bg-blue-50 rounded-lg text-blue-900 border border-blue-100">
                            <span className="font-bold">Lembaga: </span>
                            {ownSchool?.nama ||
                                currentUser.lembaga_nama ||
                                currentUser.nama ||
                                'Lembaga tidak terdeteksi'}
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                                Nama Lengkap *
                            </label>
                            <input
                                type="text"
                                required
                                value={formNama}
                                onChange={(e) => setFormNama(e.target.value)}
                                placeholder="Contoh: Budi Santoso, S.Pd."
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
                            />
                        </div>

                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                                NUPTK (Opsional)
                            </label>
                            <input
                                type="text"
                                maxLength={16}
                                value={formNuptk}
                                onChange={(e) =>
                                    setFormNuptk(e.target.value.replace(/[^0-9]/g, ''))
                                }
                                placeholder="Kosongkan jika belum ada"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600 font-mono"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                                Jabatan *
                            </label>
                            <select
                                value={formJabatan}
                                onChange={(e) =>
                                    setFormJabatan(
                                        e.target.value === 'Kepala Sekolah'
                                            ? 'Kepala Sekolah'
                                            : 'Guru'
                                    )
                                }
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800 outline-none focus:ring-1 focus:ring-blue-600"
                            >
                                <option value="Kepala Sekolah">Kepala Sekolah</option>
                                <option value="Guru">Guru</option>
                            </select>
                        </div>

                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                                No. WhatsApp Aktif *
                            </label>
                            <input
                                type="text"
                                required
                                value={formNoWa}
                                onChange={(e) =>
                                    setFormNoWa(e.target.value.replace(/[^0-9]/g, ''))
                                }
                                placeholder="Contoh: 081234567890"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600 font-mono"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                            Alamat Rumah *
                        </label>
                        <textarea
                            required
                            rows={2}
                            value={formAlamat}
                            onChange={(e) => setFormAlamat(e.target.value)}
                            placeholder="Contoh: Jl. Pandanaran No. 10, RT 01/02, Boyolali"
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-blue-600"
                        />
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setIsModalOpen(false)}
                        >
                            Batal
                        </Button>
                        <Button
                            type="submit"
                            variant="primary"
                            size="sm"
                            disabled={isSavingForm}
                        >
                            {isSavingForm ? 'Menyimpan...' : 'Simpan Data PTK'}
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Modal Konfirmasi Hapus */}
            <Modal
                isOpen={Boolean(deleteConfirmId)}
                onClose={() => setDeleteConfirmId(null)}
                title="Konfirmasi Hapus Data PTK"
            >
                <div className="space-y-4 text-xs">
                    <p className="text-slate-600">
                        Apakah Anda yakin ingin menghapus data pendidik/tenaga kependidikan
                        ini? Tindakan ini tidak dapat dibatalkan.
                    </p>
                    <div className="flex items-center justify-end gap-2 pt-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDeleteConfirmId(null)}
                        >
                            Batal
                        </Button>
                        <Button
                            variant="danger"
                            size="sm"
                            onClick={() => deleteConfirmId && handleDeletePTK(deleteConfirmId)}
                        >
                            Ya, Hapus Data
                        </Button>
                    </div>
                </div>
            </Modal>

            <ImportResultModal
                isOpen={isImportResultOpen}
                onClose={() => setIsImportResultOpen(false)}
                title="Hasil Impor Data PTK"
                entityLabel="PTK"
                result={importResult}
            />
        </AppLayout>
    );
}

export default function PTKPage() {
    return (
        <Suspense
            fallback={
                <div className="flex items-center justify-center min-h-[400px] text-xs text-slate-500">
                    Memuat data pendidik &amp; tenaga kependidikan...
                </div>
            }
        >
            <PTKContent />
        </Suspense>
    );
}