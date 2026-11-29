'use client';

import React from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import { formatCategoryLabel } from '@/utils/formatters';

interface MultiSelectFilterProps {
  label: string;
  value: string[];
  options: string[];
  onChange: (value: string[]) => void;
  formatOption?: (value: string) => string;
  placeholder?: string;
  disabled?: boolean;
}

/**
 * Filter kelompok (multi-pilih) untuk tabel riwayat.
 *
 * MUI Autocomplete dipakai karena sudah menangani keyboard, chip, dan fokus;
 * nilainya tetap array string biasa supaya mudah dikirim sebagai query
 * berulang (`?predicted_class=small&predicted_class=medium`).
 */
export function MultiSelectFilter({
  label,
  value,
  options,
  onChange,
  formatOption = formatCategoryLabel,
  placeholder = 'Semua',
  disabled = false,
}: MultiSelectFilterProps) {
  return (
    <Autocomplete
      multiple
      size="small"
      options={options}
      value={value}
      onChange={(_, next) => onChange(next)}
      getOptionLabel={formatOption}
      isOptionEqualToValue={(option, current) => option === current}
      disableCloseOnSelect
      limitTags={1}
      disabled={disabled}
      noOptionsText="Tidak ada pilihan"
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          placeholder={value.length === 0 ? placeholder : undefined}
          size="small"
          sx={{
            '& .MuiOutlinedInput-root': {
              borderRadius: '12px',
              backgroundColor: '#FFFFFF',
              color: '#251918',
              fontSize: '14px',
              '& fieldset': { borderColor: '#DFBFBC', borderWidth: '1px' },
              '&:hover fieldset': { borderColor: '#8B716E' },
              '&.Mui-focused fieldset': {
                borderColor: '#7E1117',
                borderWidth: '2px',
              },
            },
            '& .MuiInputLabel-root': {
              color: '#58413F',
              fontSize: '13px',
              fontWeight: 700,
              backgroundColor: '#FFF8F7',
              px: 0.5,
            },
            '& .MuiInputLabel-root.Mui-focused': { color: '#7E1117' },
            '& .MuiChip-root': {
              backgroundColor: '#FFF0EF',
              color: '#7E1117',
              fontWeight: 700,
              borderRadius: '8px',
            },
          }}
        />
      )}
    />
  );
}

export default MultiSelectFilter;
