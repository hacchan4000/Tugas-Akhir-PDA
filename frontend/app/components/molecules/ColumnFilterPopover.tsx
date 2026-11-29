'use client';

import React, { useState } from 'react';
import Popover from '@mui/material/Popover';
import {
  MdArrowDownward,
  MdArrowUpward,
  MdFilterList,
  MdUnfoldMore,
} from 'react-icons/md';
import { HistorySortField, SortDirection } from '@/model/Prediction';

interface ColumnHeaderControlProps {
  label: string;
  sortField?: HistorySortField;
  activeSortField?: HistorySortField;
  sortDirection?: SortDirection;
  onSort?: (field: HistorySortField) => void;
  activeFilterCount?: number;
  onResetColumnFilter?: () => void;
  filterContent?: React.ReactNode;
  className?: string;
}

export function ColumnHeaderControl({
  label,
  sortField,
  activeSortField,
  sortDirection,
  onSort,
  activeFilterCount = 0,
  onResetColumnFilter,
  filterContent,
  className = '',
}: ColumnHeaderControlProps) {
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);

  const isSorted = Boolean(sortField && activeSortField === sortField);
  const SortIcon = !isSorted
    ? MdUnfoldMore
    : sortDirection === 'asc'
      ? MdArrowUpward
      : MdArrowDownward;

  const open = Boolean(anchorEl);
  const hasFilter = activeFilterCount > 0;

  return (
    <th
      className={`px-4 py-3.5 ${className}`}
      aria-sort={
        isSorted
          ? sortDirection === 'asc'
            ? 'ascending'
            : 'descending'
          : 'none'
      }
    >
      <div className="inline-flex items-center gap-1">
        {sortField && onSort ? (
          <button
            type="button"
            onClick={() => onSort(sortField)}
            title={`Urutkan berdasarkan ${label}`}
            className={`inline-flex items-center gap-1 rounded-[6px] px-1 py-0.5 text-left uppercase tracking-[0.25px] transition-colors hover:text-[#7E1117] cursor-pointer ${
              isSorted ? 'text-[#7E1117]' : ''
            }`}
          >
            <span>{label}</span>
            <SortIcon className={isSorted ? 'text-base' : 'text-base opacity-40'} />
          </button>
        ) : (
          <span className="px-1 py-0.5 uppercase tracking-[0.25px]">{label}</span>
        )}

        {filterContent && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAnchorEl(e.currentTarget);
              }}
              aria-label={`Filter kolom ${label}`}
              aria-expanded={open}
              title={`Filter ${label}`}
              className={`relative inline-flex items-center justify-center rounded-[6px] p-1 transition-colors cursor-pointer ${
                hasFilter || open
                  ? 'bg-[#7E1117] text-white'
                  : 'text-[#58413F] opacity-60 hover:bg-white/80 hover:text-[#7E1117] hover:opacity-100'
              }`}
            >
              <MdFilterList className="text-sm" />
              {hasFilter && (
                <span className="ml-0.5 font-mono-tabular text-[10px] font-bold leading-none">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <Popover
              open={open}
              anchorEl={anchorEl}
              onClose={() => setAnchorEl(null)}
              disableEnforceFocus
              anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
              transformOrigin={{ vertical: 'top', horizontal: 'left' }}
              slotProps={{
                paper: {
                  sx: {
                    mt: 1,
                    width: 296,
                    borderRadius: '16px',
                    border: '1px solid #DFBFBC',
                    backgroundColor: '#FFF8F7',
                    boxShadow: '0 12px 32px -8px rgba(37, 25, 24, 0.18)',
                    p: 2,
                  },
                },
              }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#DFBFBC]/60 pb-2">
                  <span className="text-xs font-bold uppercase tracking-[0.2px] text-[#251918]">
                    Filter {label}
                  </span>
                  {hasFilter && onResetColumnFilter && (
                    <button
                      type="button"
                      onClick={onResetColumnFilter}
                      className="text-[11px] font-bold text-[#7E1117] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <div className="space-y-3">{filterContent}</div>
              </div>
            </Popover>
          </>
        )}
      </div>
    </th>
  );
}
