'use client';

import React, { useState, useEffect } from 'react';
import { Button } from './Button';

export const MIN_ROW_LIMIT = 1;
export const MAX_ROW_LIMIT = 100000;

export function clampRowLimit(raw: number, fallback = MIN_ROW_LIMIT): number {
  if (!Number.isFinite(raw)) return fallback;
  return Math.min(MAX_ROW_LIMIT, Math.max(MIN_ROW_LIMIT, Math.trunc(raw)));
}

interface ManualRowLimitFieldProps {
  itemsPerPage: number;
  onItemsPerPageChange: (nextLimit: number) => void;
}

const ManualRowLimitField: React.FC<ManualRowLimitFieldProps> = ({
  itemsPerPage,
  onItemsPerPageChange,
}) => {
  const [draftLimit, setDraftLimit] = useState<string>(String(itemsPerPage));

  useEffect(() => {
    setDraftLimit(String(itemsPerPage));
  }, [itemsPerPage]);

  const commitDraft = (rawValue: string) => {
    const parsed = Number(rawValue);
    const clamped =
      rawValue.trim() === '' || Number.isNaN(parsed)
        ? MIN_ROW_LIMIT
        : clampRowLimit(parsed);
    setDraftLimit(String(clamped));
    if (clamped !== itemsPerPage) {
      onItemsPerPageChange(clamped);
    }
  };

  const handleLimitChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDraftLimit(raw);
    if (raw.trim() === '') return;

    const parsed = Number(raw);
    if (Number.isNaN(parsed)) return;

    const clamped = clampRowLimit(parsed);
    if (clamped !== parsed) {
      setDraftLimit(String(clamped));
    }
    if (clamped !== itemsPerPage) {
      onItemsPerPageChange(clamped);
    }
  };

  return (
    <label className="inline-flex items-center gap-2 text-xs text-slate-600">
      <span className="font-medium">Tampilkan baris:</span>
      <input
        type="number"
        min={MIN_ROW_LIMIT}
        max={MAX_ROW_LIMIT}
        step={1}
        value={draftLimit}
        onChange={handleLimitChange}
        onBlur={() => commitDraft(draftLimit)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commitDraft(draftLimit);
          }
        }}
        title="Ketik jumlah baris yang ingin ditampilkan"
        aria-label="Tampilkan baris"
        className="w-24 px-2.5 py-1 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-md focus:ring-1 focus:ring-blue-600 focus:border-blue-600 outline-none"
      />
    </label>
  );
};

interface TableRowLimitBarProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  onItemsPerPageChange: (nextLimit: number) => void;
  itemLabel?: string;
  className?: string;
}

export const TableRowLimitBar: React.FC<TableRowLimitBarProps> = ({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  onItemsPerPageChange,
  itemLabel = 'data',
  className = '',
}) => {
  const safeTotalPages = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, currentPage), safeTotalPages);
  const startItem = totalItems === 0 ? 0 : (safePage - 1) * itemsPerPage + 1;
  const endItem = Math.min(totalItems, safePage * itemsPerPage);

  return (
    <div
      className={`px-4 py-2.5 border-b border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 no-print ${className}`}
    >
      <span>
        {totalItems === 0 ? (
          <>
            Menampilkan <strong className="text-slate-800">0</strong> {itemLabel}
          </>
        ) : (
          <>
            Menampilkan{' '}
            <strong className="text-slate-800">
              {startItem}–{endItem}
            </strong>{' '}
            dari <strong className="text-slate-800">{totalItems}</strong> {itemLabel}
          </>
        )}
      </span>

      <ManualRowLimitField
        itemsPerPage={itemsPerPage}
        onItemsPerPageChange={onItemsPerPageChange}
      />
    </div>
  );
};

interface TablePaginationControlsProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
  onItemsPerPageChange: (nextLimit: number) => void;
  itemLabel?: string;
  showRowLimitInput?: boolean;
  showRangeInfo?: boolean;
}

export const TablePaginationControls: React.FC<TablePaginationControlsProps> = ({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  onPageChange,
  onItemsPerPageChange,
  itemLabel = 'data',
  showRowLimitInput = true,
  showRangeInfo = true,
}) => {
  if (totalItems === 0) return null;

  const safeTotalPages = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, currentPage), safeTotalPages);
  const startItem = (safePage - 1) * itemsPerPage + 1;
  const endItem = Math.min(totalItems, safePage * itemsPerPage);
  const hasLeftContent = showRangeInfo || showRowLimitInput;

  return (
    <div
      className={`p-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center ${
        hasLeftContent ? 'justify-between' : 'justify-end'
      } gap-3 text-xs text-slate-600 no-print`}
    >
      {hasLeftContent && (
        <div className="flex flex-wrap items-center gap-3">
          {showRangeInfo && (
            <span>
              Menampilkan{' '}
              <strong className="text-slate-800">
                {startItem}–{endItem}
              </strong>{' '}
              dari <strong className="text-slate-800">{totalItems}</strong> {itemLabel}
            </span>
          )}

          {showRowLimitInput && (
            <ManualRowLimitField
              itemsPerPage={itemsPerPage}
              onItemsPerPageChange={onItemsPerPageChange}
            />
          )}
        </div>
      )}

      <div className="flex items-center justify-between sm:justify-end gap-2">
        <span>
          Halaman <strong>{safePage}</strong> dari <strong>{safeTotalPages}</strong>
        </span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={safePage <= 1}
            onClick={() => onPageChange(Math.max(1, safePage - 1))}
          >
            Sebelumnya
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={safePage >= safeTotalPages}
            onClick={() => onPageChange(Math.min(safeTotalPages, safePage + 1))}
          >
            Selanjutnya
          </Button>
        </div>
      </div>
    </div>
  );
};
