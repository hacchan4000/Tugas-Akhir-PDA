'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dayjs, { Dayjs } from 'dayjs';
import {
  MdChevronLeft,
  MdChevronRight,
  MdClear,
  MdDownload,
  MdRefresh,
  MdSearch,
  MdVisibility,
} from 'react-icons/md';
import Button from '@/app/components/atoms/Button';
import Card from '@/app/components/atoms/Card';
import CategoryInput from '@/app/components/atoms/CategoryInput';
import DateInput from '@/app/components/atoms/DateInput';
import TextInput from '@/app/components/atoms/TextInput';
import {
  PredictedClassBadge,
  SarPriorityBadge,
} from '@/app/components/molecules/ClassBadge';
import { ColumnHeaderControl } from '@/app/components/molecules/ColumnFilterPopover';
import { MultiSelectFilter } from '@/app/components/molecules/MultiSelectFilter';
import { useHist } from '@/hooks/useHist';
import {
  HistoryFilters,
  HistorySortField,
  PredictedClass,
  SortDirection,
} from '@/model/Prediction';
import {
  PREDICTED_CLASS_META,
  formatCategoryLabel,
  formatDateID,
  formatDateTimeID,
  formatPercent,
  getGroupedCategoryOptions,
} from '@/utils/formatters';

const TEXT_SORT_FIELDS: ReadonlySet<HistorySortField> = new Set<HistorySortField>([
  'nama_wilayah',
  'landslide_category',
  'landslide_trigger',
  'landslide_setting',
  'location_accuracy',
  'predicted_class',
  'sar_priority_level',
  'model_name',
]);

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
const DEFAULT_SORT: HistorySortField = 'prediction_date';

function formatConfidenceInput(decimal: number | undefined): string {
  if (decimal === undefined || !Number.isFinite(decimal)) return '';
  return String(Number((decimal * 100).toFixed(2)));
}

function parseConfidencePercent(value: string): number | undefined {
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return undefined;
  const clamped = Math.min(100, Math.max(0, parsed));
  return Number((clamped / 100).toFixed(4));
}

export function HistorySection() {
  const {
    items,
    total,
    page,
    pages,
    filters,
    loadingHistory,
    exportingCsv,
    metaOptions,
    fetchHistory,
    openDetail,
    exportCsv,
    setFilters,
  } = useHist();

  const [dateFrom, setDateFrom] = useState<Dayjs | null>(
    filters.date_from ? dayjs(filters.date_from) : null
  );
  const [dateTo, setDateTo] = useState<Dayjs | null>(
    filters.date_to ? dayjs(filters.date_to) : null
  );
  const [region, setRegion] = useState<string>(filters.region ?? '');
  const [searchText, setSearchText] = useState<string>(filters.q ?? '');
  const [selectedClasses, setSelectedClasses] = useState<string[]>(
    filters.predicted_class ?? []
  );
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    filters.landslide_category ?? []
  );
  const [selectedTriggers, setSelectedTriggers] = useState<string[]>(
    filters.landslide_trigger ?? []
  );
  const [selectedSettings, setSelectedSettings] = useState<string[]>(
    filters.landslide_setting ?? []
  );
  const [selectedAccuracies, setSelectedAccuracies] = useState<string[]>(
    filters.location_accuracy ?? []
  );
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>(
    filters.sar_priority_level ?? []
  );
  const [confidenceMin, setConfidenceMin] = useState<string>(
    formatConfidenceInput(filters.confidence_min)
  );
  const [confidenceMax, setConfidenceMax] = useState<string>(
    formatConfidenceInput(filters.confidence_max)
  );
  const [sortBy, setSortBy] = useState<HistorySortField>(
    filters.sort_by ?? DEFAULT_SORT
  );
  const [sortDir, setSortDir] = useState<SortDirection>(
    filters.sort_dir ?? 'desc'
  );
  const [pageSize, setPageSize] = useState<number>(filters.page_size ?? 10);

  const firstRender = useRef(true);
  const suppressAutoRef = useRef(false);

  const buildFilters = useCallback(
    (nextPage = 1): HistoryFilters => ({
      page: nextPage,
      page_size: pageSize,
      date_from: dateFrom && dateFrom.isValid() ? dateFrom.format('YYYY-MM-DD') : '',
      date_to: dateTo && dateTo.isValid() ? dateTo.format('YYYY-MM-DD') : '',
      region: region.trim(),
      q: searchText.trim(),
      predicted_class: selectedClasses,
      landslide_category: selectedCategories,
      landslide_trigger: selectedTriggers,
      landslide_setting: selectedSettings,
      location_accuracy: selectedAccuracies,
      sar_priority_level: selectedPriorities,
      confidence_min: parseConfidencePercent(confidenceMin),
      confidence_max: parseConfidencePercent(confidenceMax),
      sort_by: sortBy,
      sort_dir: sortDir,
    }),
    [
      pageSize,
      dateFrom,
      dateTo,
      region,
      searchText,
      selectedClasses,
      selectedCategories,
      selectedTriggers,
      selectedSettings,
      selectedAccuracies,
      selectedPriorities,
      confidenceMin,
      confidenceMax,
      sortBy,
      sortDir,
    ]
  );

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (suppressAutoRef.current) {
      suppressAutoRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      const next = buildFilters(1);
      setFilters(next);
      void fetchHistory(next);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [buildFilters, fetchHistory, setFilters]);

  const applyPage = (nextPage: number) => {
    const next = buildFilters(nextPage);
    setFilters(next);
    void fetchHistory(next);
  };

  const resetFilters = () => {
    suppressAutoRef.current = true;
    setDateFrom(null);
    setDateTo(null);
    setRegion('');
    setSearchText('');
    setSelectedClasses([]);
    setSelectedCategories([]);
    setSelectedTriggers([]);
    setSelectedSettings([]);
    setSelectedAccuracies([]);
    setSelectedPriorities([]);
    setConfidenceMin('');
    setConfidenceMax('');
    setSortBy(DEFAULT_SORT);
    setSortDir('desc');
    setPageSize(10);

    const clean: HistoryFilters = {
      page: 1,
      page_size: 10,
      date_from: '',
      date_to: '',
      region: '',
      q: '',
      predicted_class: [],
      landslide_category: [],
      landslide_trigger: [],
      landslide_setting: [],
      location_accuracy: [],
      sar_priority_level: [],
      sort_by: DEFAULT_SORT,
      sort_dir: 'desc',
    };
    setFilters(clean);
    void fetchHistory(clean);
  };

  const handleSort = (field: HistorySortField) => {
    if (field === sortBy) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortBy(field);
    setSortDir(TEXT_SORT_FIELDS.has(field) ? 'asc' : 'desc');
  };

  const toggleClass = (value: string) => {
    setSelectedClasses((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  };

  const categoryOptions = getGroupedCategoryOptions(
    'landslide_category',
    metaOptions?.valid_categories.landslide_category
  ).map((opt) => opt.value);

  const triggerOptions = getGroupedCategoryOptions(
    'landslide_trigger',
    metaOptions?.valid_categories.landslide_trigger
  ).map((opt) => opt.value);

  const settingOptions = getGroupedCategoryOptions(
    'landslide_setting',
    metaOptions?.valid_categories.landslide_setting
  ).map((opt) => opt.value);

  const accuracyOptions = getGroupedCategoryOptions(
    'location_accuracy',
    metaOptions?.valid_categories.location_accuracy
  ).map((opt) => opt.value);

  const CLASS_ORDER: readonly string[] = ['small', 'medium', 'large'];
  const rawClasses = metaOptions?.class_labels ?? [...CLASS_ORDER];
  const classOptions = [
    ...CLASS_ORDER.filter((cls) => rawClasses.includes(cls)),
    ...rawClasses.filter((cls) => !CLASS_ORDER.includes(cls)),
  ];

  const dateFilterCount = (dateFrom ? 1 : 0) + (dateTo ? 1 : 0);
  const regionFilterCount = (region.trim() ? 1 : 0) + selectedAccuracies.length;
  const categoryFilterCount =
    selectedCategories.length + selectedTriggers.length + selectedSettings.length;
  const scalePriorityFilterCount =
    selectedClasses.length + selectedPriorities.length;
  const confidenceFilterCount =
    (confidenceMin.trim() ? 1 : 0) + (confidenceMax.trim() ? 1 : 0);

  const activeFilterCount =
    (searchText.trim() ? 1 : 0) +
    dateFilterCount +
    regionFilterCount +
    categoryFilterCount +
    scalePriorityFilterCount +
    confidenceFilterCount;

  const handleExport = () => {
    void exportCsv(buildFilters(page));
  };

  return (
    <Card bgColor="elevated" className="w-full space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#DFBFBC]/60 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-[26px] font-normal leading-8 text-[#251918]">
            Riwayat Klasifikasi Operator
          </h2>
          <p className="mt-1 text-sm text-[#58413F]">
            Total <span className="font-mono-tabular font-bold">{total}</span> entri
            tersimpan. Gunakan ikon filter atau judul kolom pada header tabel untuk
            menyaring dan mengurutkan data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            label="Muat ulang"
            variant="outlined"
            color="secondary"
            prefix={<MdRefresh />}
            disabled={loadingHistory}
            onClick={() => void fetchHistory(buildFilters(page))}
            className="px-3.5 py-1.5 text-xs"
          />
          <Button
            label={exportingCsv ? 'Menyiapkan CSV...' : 'Ekspor CSV'}
            variant="contained"
            color="primary"
            prefix={<MdDownload />}
            disabled={exportingCsv || loadingHistory}
            onClick={handleExport}
          />
        </div>
      </div>

      {/* Bagian searching tetap ringkas seperti sebelumnya */}
      <div className="flex flex-col gap-3 rounded-[16px] border border-[#DFBFBC] bg-[#FFF8F7] p-4 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label
            htmlFor="history_search"
            className="mb-1.5 block text-[13px] font-bold tracking-[0.15px] text-[#251918]"
          >
            Pencarian
          </label>
          <div className="relative">
            <MdSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lg text-[#8B716E]" />
            <input
              id="history_search"
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Cari wilayah, kategori, pemicu, atau skala..."
              className="w-full rounded-[12px] border border-[#DFBFBC] bg-white py-2.5 pl-10 pr-10 text-sm text-[#251918] outline-none transition-colors placeholder:text-[#8B716E] hover:border-[#8B716E] focus:border-[#7E1117] focus:ring-2 focus:ring-[#7E1117]/20 [&::-webkit-search-cancel-button]:hidden"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                aria-label="Bersihkan pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[8px] p-1 text-[#8B716E] transition-colors hover:bg-[#FFF0EF] hover:text-[#7E1117]"
              >
                <MdClear className="text-lg" />
              </button>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-end gap-2">
          <div className="w-28">
            <CategoryInput
              id="history_page_size"
              label="Baris"
              value={String(pageSize)}
              onChange={(e) => setPageSize(Number(e.target.value))}
              options={PAGE_SIZE_OPTIONS.map((size) => ({
                value: String(size),
                label: String(size),
              }))}
              disabled={loadingHistory}
            />
          </div>

          {activeFilterCount > 0 && (
            <Button
              label={`Reset (${activeFilterCount})`}
              variant="outlined"
              color="secondary"
              prefix={<MdRefresh />}
              onClick={resetFilters}
              disabled={loadingHistory}
              className="py-2.5 text-xs"
            />
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-[16px] border border-[#DFBFBC]">
        <table className="min-w-full divide-y divide-[#DFBFBC] text-left text-sm">
          <thead className="bg-[#FFF0EF] text-xs font-bold uppercase tracking-[0.25px] text-[#58413F]">
            <tr>
              <ColumnHeaderControl
                label="Tanggal & ID"
                sortField="event_date"
                activeSortField={sortBy}
                sortDirection={sortDir}
                onSort={handleSort}
                activeFilterCount={dateFilterCount}
                onResetColumnFilter={() => {
                  setDateFrom(null);
                  setDateTo(null);
                }}
                filterContent={
                  <>
                    <DateInput
                      label="Dari Tanggal"
                      value={dateFrom}
                      onChange={setDateFrom}
                    />
                    <DateInput
                      label="Sampai Tanggal"
                      value={dateTo}
                      onChange={setDateTo}
                    />
                  </>
                }
              />

              <ColumnHeaderControl
                label="Wilayah / Koordinat"
                sortField="nama_wilayah"
                activeSortField={sortBy}
                sortDirection={sortDir}
                onSort={handleSort}
                activeFilterCount={regionFilterCount}
                onResetColumnFilter={() => {
                  setRegion('');
                  setSelectedAccuracies([]);
                }}
                filterContent={
                  <>
                    <TextInput
                      label="Wilayah"
                      variant="outlined"
                      placeholder="Contoh: Jawa Barat"
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                    />
                    <MultiSelectFilter
                      label="Akurasi Lokasi"
                      value={selectedAccuracies}
                      options={accuracyOptions}
                      onChange={setSelectedAccuracies}
                    />
                  </>
                }
              />

              <ColumnHeaderControl
                label="Kategori & Pemicu"
                sortField="landslide_category"
                activeSortField={sortBy}
                sortDirection={sortDir}
                onSort={handleSort}
                activeFilterCount={categoryFilterCount}
                onResetColumnFilter={() => {
                  setSelectedCategories([]);
                  setSelectedTriggers([]);
                  setSelectedSettings([]);
                }}
                filterContent={
                  <>
                    <MultiSelectFilter
                      label="Kategori"
                      value={selectedCategories}
                      options={categoryOptions}
                      onChange={setSelectedCategories}
                    />
                    <MultiSelectFilter
                      label="Pemicu"
                      value={selectedTriggers}
                      options={triggerOptions}
                      onChange={setSelectedTriggers}
                    />
                    <MultiSelectFilter
                      label="Kondisi"
                      value={selectedSettings}
                      options={settingOptions}
                      onChange={setSelectedSettings}
                    />
                  </>
                }
              />

              <ColumnHeaderControl
                label="Skala & Prioritas SAR"
                sortField="predicted_class"
                activeSortField={sortBy}
                sortDirection={sortDir}
                onSort={handleSort}
                activeFilterCount={scalePriorityFilterCount}
                onResetColumnFilter={() => {
                  setSelectedClasses([]);
                  setSelectedPriorities([]);
                }}
                filterContent={
                  <div className="space-y-2">
                    <p className="text-[11px] font-medium text-[#58413F]">
                      Skala bahaya menentukan tingkat prioritas pengerahan tim SAR:
                    </p>
                    <div className="flex flex-col gap-1.5">
                      {classOptions.map((value) => {
                        const active = selectedClasses.includes(value);
                        const meta = PREDICTED_CLASS_META[value as PredictedClass];
                        const priorityHint =
                          value === 'large'
                            ? 'Prioritas Tinggi'
                            : value === 'medium'
                              ? 'Prioritas Sedang'
                              : 'Prioritas Rendah';
                        return (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleClass(value)}
                            className={`flex items-center justify-between rounded-[10px] border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                              active
                                ? 'border-[#7E1117] bg-[#7E1117] text-white'
                                : 'border-[#DFBFBC] bg-white text-[#251918] hover:border-[#8B716E] hover:bg-[#FFF8F7]'
                            }`}
                          >
                            <span>{meta?.label ?? formatCategoryLabel(value)}</span>
                            <span
                              className={`text-[11px] font-medium ${
                                active ? 'text-white/85' : 'text-[#8B716E]'
                              }`}
                            >
                              {priorityHint}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                }
              />

              <ColumnHeaderControl
                label="Confidence"
                sortField="confidence_score"
                activeSortField={sortBy}
                sortDirection={sortDir}
                onSort={handleSort}
                activeFilterCount={confidenceFilterCount}
                onResetColumnFilter={() => {
                  setConfidenceMin('');
                  setConfidenceMax('');
                }}
                filterContent={
                  <div className="grid grid-cols-2 gap-2.5">
                    <TextInput
                      label="Min (0–100%)"
                      variant="outlined"
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      placeholder="0"
                      value={confidenceMin}
                      onChange={(e) => setConfidenceMin(e.target.value)}
                    />
                    <TextInput
                      label="Max (0–100%)"
                      variant="outlined"
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      placeholder="100"
                      value={confidenceMax}
                      onChange={(e) => setConfidenceMax(e.target.value)}
                    />
                  </div>
                }
              />

              <th className="px-5 py-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody
            aria-busy={loadingHistory}
            className={`divide-y divide-[#DFBFBC]/70 bg-white transition-opacity ${
              loadingHistory ? 'opacity-60' : ''
            }`}
          >
            {loadingHistory && items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-sm text-[#58413F]">
                  Memuat riwayat klasifikasi...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-sm text-[#58413F]">
                  Belum ada data klasifikasi yang sesuai dengan filter.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr
                  key={item.prediction_id}
                  className="transition duration-150 hover:bg-[#FFF8F7]"
                >
                  <td className="px-5 py-4 align-top whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-[#FFF0EF] px-2 py-0.5 font-mono-tabular text-xs font-bold text-[#7E1117]">
                        #{item.prediction_id}
                      </span>
                      <span className="text-sm font-bold text-[#251918]">
                        {formatDateID(item.event_date)}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[#8B716E]">
                      {formatDateTimeID(item.prediction_date)}
                    </div>
                  </td>

                  <td className="min-w-[220px] max-w-[280px] px-5 py-4 align-top">
                    <div
                      className="truncate text-sm font-bold text-[#251918]"
                      title={item.nama_wilayah || 'Tidak diketahui'}
                    >
                      {item.nama_wilayah || 'Tidak diketahui'}
                    </div>
                    <div className="mt-1 font-mono-tabular text-xs text-[#58413F]">
                      {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
                    </div>
                  </td>

                  <td className="px-5 py-4 align-top">
                    <div className="text-sm font-semibold text-[#251918]">
                      {formatCategoryLabel(item.landslide_category)}
                    </div>
                    <div className="mt-1 text-xs text-[#58413F]">
                      {formatCategoryLabel(item.landslide_trigger)}
                    </div>
                  </td>

                  <td className="px-5 py-4 align-top whitespace-nowrap">
                    <div className="flex flex-col items-start gap-1.5">
                      <PredictedClassBadge predictedClass={item.predicted_class} />
                      <SarPriorityBadge
                        predictedClass={item.predicted_class}
                        level={item.sar_priority_level}
                      />
                    </div>
                  </td>

                  <td className="px-5 py-4 align-top whitespace-nowrap">
                    <div className="font-mono-tabular text-sm font-bold text-[#251918]">
                      {formatPercent(item.confidence_score, 1)}
                    </div>
                    <div className="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-[#DFBFBC]/50">
                      <div
                        className={`h-full rounded-full ${
                          PREDICTED_CLASS_META[item.predicted_class]?.barClass ??
                          'bg-[#7E1117]'
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(0, item.confidence_score * 100)
                          )}%`,
                        }}
                      />
                    </div>
                  </td>

                  <td className="px-5 py-4 align-top text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => void openDetail(item.prediction_id)}
                      className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#DFBFBC] bg-white px-3.5 py-2 text-xs font-bold text-[#7E1117] transition duration-150 hover:border-[#7E1117] hover:bg-[#FFF0EF] cursor-pointer"
                    >
                      <MdVisibility className="text-base" />
                      Detail
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col items-center justify-between gap-3 text-xs text-[#58413F] sm:flex-row">
        <span>
          Halaman{' '}
          <span className="font-mono-tabular font-bold">{pages === 0 ? 0 : page}</span>{' '}
          dari <span className="font-mono-tabular font-bold">{pages}</span> ({total}{' '}
          total entri)
        </span>
        <div className="flex items-center gap-2">
          <Button
            label="Sebelumnya"
            variant="outlined"
            color="secondary"
            prefix={<MdChevronLeft />}
            disabled={loadingHistory || page <= 1}
            onClick={() => applyPage(page - 1)}
            className="px-3 py-1.5 text-xs"
          />
          <Button
            label="Berikutnya"
            variant="outlined"
            color="secondary"
            suffix={<MdChevronRight />}
            disabled={loadingHistory || pages === 0 || page >= pages}
            onClick={() => applyPage(page + 1)}
            className="px-3 py-1.5 text-xs"
          />
        </div>
      </div>
    </Card>
  );
}
