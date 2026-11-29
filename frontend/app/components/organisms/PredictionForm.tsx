'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import dayjs, { Dayjs } from 'dayjs';
import { MdLocationOn, MdMyLocation, MdPlayArrow, MdRefresh } from 'react-icons/md';
import Button from '@/app/components/atoms/Button';
import Card from '@/app/components/atoms/Card';
import CategoryInput from '@/app/components/atoms/CategoryInput';
import DateInput from '@/app/components/atoms/DateInput';
import TextInput from '@/app/components/atoms/TextInput';
import { showToast } from '@/app/components/atoms/toast';
import { useHist } from '@/hooks/useHist';
import { ReverseGeocodeResult } from '@/model/Geocoding';
import { PredictionCreate } from '@/model/Prediction';
import { ApiError } from '@/services/api/api.service';
import { GeocodingService } from '@/services/api/geocoding.service';
import {
  GroupedCategoryOption,
  getGroupedCategoryOptions,
} from '@/utils/formatters';
import {
  INDONESIA_PROVINCES,
  INDONESIA_REGIONS,
  RegionCoordinate,
  buildGeocodedRegion,
  findNearestRegion,
  findRegionByCandidates,
  resolveProvinceName,
} from '@/utils/indonesiaRegions';

interface FormErrors {
  event_date?: string;
  latitude?: string;
  longitude?: string;
  landslide_category?: string;
  landslide_trigger?: string;
  landslide_setting?: string;
  location_accuracy?: string;
}

type LocationSource = 'region' | 'gps' | 'manual';

const DEFAULT_REGION =
  INDONESIA_REGIONS.find((region) => region.id === 'jabar-kota-bogor') ??
  INDONESIA_REGIONS[0];

const GPS_NEAREST_MAX_KM = 75;

export function PredictionForm() {
  const { metaOptions, loadingMeta, submittingPrediction, createPrediction } =
    useHist();

  const [eventDate, setEventDate] = useState<Dayjs | null>(dayjs());
  const [selectedProvince, setSelectedProvince] = useState<string>('ALL');
  const [selectedRegion, setSelectedRegion] = useState<RegionCoordinate | null>(
    DEFAULT_REGION
  );
  const [locationSource, setLocationSource] = useState<LocationSource>('region');
  const [latitude, setLatitude] = useState<string>(
    DEFAULT_REGION.latitude.toFixed(6)
  );
  const [longitude, setLongitude] = useState<string>(
    DEFAULT_REGION.longitude.toFixed(6)
  );
  const [landslideCategory, setLandslideCategory] = useState<string>('landslide');
  const [landslideTrigger, setLandslideTrigger] = useState<string>('downpour');
  const [landslideSetting, setLandslideSetting] = useState<string>('natural_slope');
  const [locationAccuracy, setLocationAccuracy] = useState<string>('exact');
  const [gpsRegion, setGpsRegion] = useState<RegionCoordinate | null>(null);
  const [gpsNote, setGpsNote] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [detectingManual, setDetectingManual] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const geocodeRequestRef = useRef(0);

  const regionOptions = useMemo(() => {
    const base =
      selectedProvince === 'ALL'
        ? INDONESIA_REGIONS
        : INDONESIA_REGIONS.filter(
            (region) => region.province === selectedProvince
          );

    if (
      gpsRegion &&
      !base.some((region) => region.id === gpsRegion.id) &&
      (selectedProvince === 'ALL' || gpsRegion.province === selectedProvince)
    ) {
      return [gpsRegion, ...base];
    }
    return base;
  }, [selectedProvince, gpsRegion]);

  const provinceOptions = useMemo(() => {
    const options = [
      { value: 'ALL', label: 'Semua Provinsi' },
      ...INDONESIA_PROVINCES.map((province) => ({
        value: province,
        label: province,
      })),
    ];
    if (
      selectedProvince !== 'ALL' &&
      !INDONESIA_PROVINCES.includes(selectedProvince)
    ) {
      options.push({ value: selectedProvince, label: selectedProvince });
    }
    return options;
  }, [selectedProvince]);

  const categoryOptions = useMemo(
    () =>
      getGroupedCategoryOptions(
        'landslide_category',
        metaOptions?.valid_categories.landslide_category
      ),
    [metaOptions]
  );

  const triggerOptions = useMemo(
    () =>
      getGroupedCategoryOptions(
        'landslide_trigger',
        metaOptions?.valid_categories.landslide_trigger
      ),
    [metaOptions]
  );

  const settingOptions = useMemo(
    () =>
      getGroupedCategoryOptions(
        'landslide_setting',
        metaOptions?.valid_categories.landslide_setting
      ),
    [metaOptions]
  );

  const accuracyOptions = useMemo(
    () =>
      getGroupedCategoryOptions(
        'location_accuracy',
        metaOptions?.valid_categories.location_accuracy
      ),
    [metaOptions]
  );

  const resolveOption = (current: string, allowed: GroupedCategoryOption[]) =>
    allowed.length > 0 && !allowed.some((opt) => opt.value === current)
      ? allowed[0].value
      : current;

  const effectiveCategory = resolveOption(landslideCategory, categoryOptions);
  const effectiveTrigger = resolveOption(landslideTrigger, triggerOptions);
  const effectiveSetting = resolveOption(landslideSetting, settingOptions);
  const effectiveAccuracy = resolveOption(locationAccuracy, accuracyOptions);

  const maxDate = metaOptions?.max_event_date
    ? dayjs(metaOptions.max_event_date)
    : dayjs();

  const applyRegion = (region: RegionCoordinate | null) => {
    geocodeRequestRef.current += 1;
    setDetectingManual(false);
    setSelectedRegion(region);
    const isListed =
      region !== null &&
      INDONESIA_REGIONS.some((item) => item.id === region.id);
    setGpsRegion(region && !isListed ? region : null);
    setGpsNote(null);
    if (region) {
      setLatitude(region.latitude.toFixed(6));
      setLongitude(region.longitude.toFixed(6));
      setLocationSource('region');
      setErrors((prev) => ({
        ...prev,
        latitude: undefined,
        longitude: undefined,
      }));
    } else {
      setLocationSource('manual');
    }
  };

  const handleProvinceChange = (nextProvince: string) => {
    setSelectedProvince(nextProvince);
    setGpsNote(null);
    if (nextProvince === 'ALL') return;
    if (selectedRegion?.province !== nextProvince) {
      const firstInProvince =
        INDONESIA_REGIONS.find((region) => region.province === nextProvince) ?? null;
      applyRegion(firstInProvince);
    }
  };

  const applyGeocodedLocation = useCallback(
    (
      latitudeValue: number,
      longitudeValue: number,
      result: ReverseGeocodeResult,
      mode: 'gps' | 'manual' = 'gps'
    ) => {
      const provinceName = resolveProvinceName(result.province);

      if (result.status !== 'success') {
        setGpsRegion(null);
        if (mode === 'manual') {
          setSelectedRegion(null);
          setGpsNote(
            result.status === 'error'
              ? 'Gagal mengambil nama wilayah dari layanan geocoding. Koordinat manual tetap dipakai.'
              : 'Koordinat tidak berada di daratan yang dikenali. Koordinat manual tetap dipakai.'
          );
          return;
        }

        const nearest = findNearestRegion(latitudeValue, longitudeValue, {
          maxDistanceKm: GPS_NEAREST_MAX_KM,
        });

        if (nearest) {
          setSelectedRegion(nearest.region);
          setSelectedProvince(nearest.region.province);
          setGpsNote(
            `Wilayah tidak dikenali; memakai daerah terdekat di daftar: ${nearest.region.name} (±${Math.round(nearest.distanceKm)} km).`
          );
        } else {
          setSelectedRegion(null);
          setGpsNote(
            result.status === 'error'
              ? 'Gagal mengambil nama wilayah dari layanan geocoding. Koordinat GPS tetap dipakai; pilih daerah manual bila perlu.'
              : 'Koordinat tidak berada di daratan yang dikenali. Koordinat GPS tetap dipakai; pilih daerah manual bila perlu.'
          );
        }
        return;
      }

      const matched = result.is_indonesia
        ? findRegionByCandidates(provinceName, result.candidates)
        : null;

      if (matched) {
        setGpsRegion(null);
        setSelectedRegion(matched);
        setSelectedProvince(matched.province);
        setGpsNote(null);
        return;
      }

      const customRegion = buildGeocodedRegion({
        province: provinceName,
        city: result.city,
        district: result.district,
        country: result.country,
        countryCode: result.country_code,
        latitude: latitudeValue,
        longitude: longitudeValue,
      });

      if (!customRegion) {
        setGpsRegion(null);
        setSelectedRegion(null);
        setGpsNote(
          'Nama wilayah tidak tersedia dari layanan geocoding; koordinat tetap dipakai.'
        );
        return;
      }

      setGpsRegion(customRegion);
      setSelectedRegion(customRegion);
      setSelectedProvince(customRegion.province);

      if (!result.is_indonesia) {
        setGpsNote(
          `Lokasi di luar Indonesia: ${[result.city, provinceName, result.country]
            .filter(Boolean)
            .join(', ')}.`
        );
        return;
      }

      const nearest = findNearestRegion(latitudeValue, longitudeValue, {
        maxDistanceKm: GPS_NEAREST_MAX_KM,
        province: provinceName,
      });
      const label = [result.city, provinceName].filter(Boolean).join(', ');
      setGpsNote(
        nearest
          ? `Wilayah GPS: ${label}. Daerah terdekat di daftar: ${nearest.region.name} (±${Math.round(nearest.distanceKm)} km).`
          : `Wilayah GPS: ${label}. Tidak ada daerah terdekat di daftar; koordinat tetap dipakai.`
      );
    },
    []
  );

  const [minLat, maxLat] = metaOptions?.coordinate_bounds.latitude ?? [-90, 90];
  const [minLon, maxLon] = metaOptions?.coordinate_bounds.longitude ?? [-180, 180];

  const coordinateError = useCallback(
    (raw: string, min: number, max: number, label: string): string | undefined => {
      const trimmed = raw.trim();
      if (trimmed === '') return undefined;
      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed)) return `${label} harus berupa angka valid`;
      if (parsed < min || parsed > max) {
        return `${label} harus di antara ${min} dan ${max}`;
      }
      return undefined;
    },
    []
  );

  useEffect(() => {
    if (locationSource !== 'manual') return;

    const latText = latitude.trim();
    const lonText = longitude.trim();
    const requestId = ++geocodeRequestRef.current;

    const timer = window.setTimeout(async () => {
      const latNum = Number(latText);
      const lonNum = Number(lonText);
      if (
        latText === '' ||
        lonText === '' ||
        !Number.isFinite(latNum) ||
        !Number.isFinite(lonNum) ||
        latNum < minLat ||
        latNum > maxLat ||
        lonNum < minLon ||
        lonNum > maxLon
      ) {
        if (requestId === geocodeRequestRef.current) setDetectingManual(false);
        return;
      }

      setDetectingManual(true);
      try {
        const result = await GeocodingService.reverse(latNum, lonNum);
        if (requestId !== geocodeRequestRef.current) return;
        applyGeocodedLocation(latNum, lonNum, result, 'manual');
      } catch (error) {
        if (requestId !== geocodeRequestRef.current) return;
        setSelectedRegion(null);
        setGpsNote(
          error instanceof ApiError && error.status === 401
            ? 'Sesi login berakhir; muat ulang halaman lalu login kembali. Koordinat manual tetap dipakai.'
            : 'Gagal mendeteksi wilayah dari koordinat manual. Koordinat tetap dipakai.'
        );
      } finally {
        if (requestId === geocodeRequestRef.current) {
          setDetectingManual(false);
        }
      }
    }, 700);

    return () => window.clearTimeout(timer);
  }, [
    latitude,
    longitude,
    locationSource,
    minLat,
    maxLat,
    minLon,
    maxLon,
    applyGeocodedLocation,
  ]);

  const validate = (): PredictionCreate | null => {
    const nextErrors: FormErrors = {};

    if (!eventDate || !eventDate.isValid()) {
      nextErrors.event_date = 'Tanggal kejadian wajib diisi (YYYY-MM-DD)';
    } else if (eventDate.isAfter(maxDate, 'day')) {
      nextErrors.event_date = `Tanggal tidak boleh melebihi ${maxDate.format('YYYY-MM-DD')}`;
    }

    const latNum = Number(latitude);
    const lonNum = Number(longitude);

    if (latitude.trim() === '' || Number.isNaN(latNum)) {
      nextErrors.latitude = 'Latitude harus berupa angka valid';
    } else if (latNum < minLat || latNum > maxLat) {
      nextErrors.latitude = `Latitude harus di antara ${minLat} dan ${maxLat}`;
    }

    if (longitude.trim() === '' || Number.isNaN(lonNum)) {
      nextErrors.longitude = 'Longitude harus berupa angka valid';
    } else if (lonNum < minLon || lonNum > maxLon) {
      nextErrors.longitude = `Longitude harus di antara ${minLon} dan ${maxLon}`;
    }

    if (!effectiveCategory) nextErrors.landslide_category = 'Kategori longsor wajib dipilih';
    if (!effectiveTrigger) nextErrors.landslide_trigger = 'Pemicu longsor wajib dipilih';
    if (!effectiveSetting) nextErrors.landslide_setting = 'Kondisi lokasi wajib dipilih';
    if (!effectiveAccuracy) nextErrors.location_accuracy = 'Akurasi lokasi wajib dipilih';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !eventDate) {
      return null;
    }

    return {
      event_date: eventDate.format('YYYY-MM-DD'),
      latitude: latNum,
      longitude: lonNum,
      landslide_category: effectiveCategory,
      landslide_trigger: effectiveTrigger,
      landslide_setting: effectiveSetting,
      location_accuracy: effectiveAccuracy,
    };
  };

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast('Browser tidak mendukung geolokasi', 'warning');
      return;
    }
    if (locating) return;

    setLocating(true);
    setDetectingManual(false);
    const requestId = ++geocodeRequestRef.current;

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (requestId !== geocodeRequestRef.current) return;

        const latitudeValue = Number(pos.coords.latitude.toFixed(6));
        const longitudeValue = Number(pos.coords.longitude.toFixed(6));

        setSelectedRegion(null);
        setGpsRegion(null);
        setGpsNote(null);
        setLocationSource('gps');
        setLatitude(latitudeValue.toFixed(6));
        setLongitude(longitudeValue.toFixed(6));
        setErrors((prev) => ({
          ...prev,
          latitude: undefined,
          longitude: undefined,
        }));

        try {
          const result = await GeocodingService.reverse(
            latitudeValue,
            longitudeValue
          );
          if (requestId !== geocodeRequestRef.current) return;

          applyGeocodedLocation(latitudeValue, longitudeValue, result);

          if (result.status === 'success') {
            const label = [result.city, result.province]
              .filter(Boolean)
              .join(', ');
            showToast(
              label
                ? `Lokasi terdeteksi: ${label}`
                : 'Koordinat GPS berhasil diambil',
              'success'
            );
          } else {
            showToast(
              'Koordinat GPS diambil, tetapi nama wilayah tidak dikenali',
              'warning'
            );
          }
        } catch (error) {
          if (requestId !== geocodeRequestRef.current) return;
          setGpsNote(
            error instanceof ApiError && error.status === 401
              ? 'Sesi login berakhir; muat ulang halaman lalu login kembali. Koordinat GPS tetap dipakai.'
              : 'Gagal menghubungi layanan geocoding. Koordinat GPS tetap dipakai; pilih daerah manual bila perlu.'
          );
          showToast(
            'Koordinat GPS diambil, tetapi nama wilayah gagal dimuat',
            'warning'
          );
        } finally {
          if (requestId === geocodeRequestRef.current) {
            setLocating(false);
          }
        }
      },
      () => {
        if (requestId !== geocodeRequestRef.current) return;
        setLocating(false);
        showToast(
          'Gagal mengambil lokasi GPS (izin ditolak atau tidak tersedia)',
          'warning'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleReset = () => {
    geocodeRequestRef.current += 1;
    setLocating(false);
    setDetectingManual(false);
    setEventDate(dayjs());
    setSelectedProvince('ALL');
    setSelectedRegion(DEFAULT_REGION);
    setLocationSource('region');
    setLatitude(DEFAULT_REGION.latitude.toFixed(6));
    setLongitude(DEFAULT_REGION.longitude.toFixed(6));
    setGpsRegion(null);
    setGpsNote(null);
    setLandslideCategory(categoryOptions[0]?.value ?? 'landslide');
    setLandslideTrigger(triggerOptions[0]?.value ?? 'downpour');
    setLandslideSetting(settingOptions[0]?.value ?? 'natural_slope');
    setLocationAccuracy(accuracyOptions[0]?.value ?? 'exact');
    setErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = validate();
    if (!payload) return;
    await createPrediction(payload);
  };

  return (
    <Card bgColor="elevated" className="w-full">
      <div className="mb-6 border-b border-[#DFBFBC]/60 pb-5">
        <h2 className="font-display text-[26px] font-normal leading-8 text-[#251918]">
          Parameter Kejadian Tanah Longsor
        </h2>
        <p className="mt-1 text-sm text-[#58413F]">
          Pilih daerah kejadian atau gunakan GPS (provinsi dan kota/kabupaten terisi otomatis) / input manual beserta karakteristik kejadian untuk mengklasifikasikan skala bahaya dan prioritas tim SAR.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <DateInput
          label="Tanggal Kejadian"
          value={eventDate}
          onChange={(val) => setEventDate(val)}
          maxDate={maxDate}
          error={errors.event_date}
          disabled={submittingPrediction}
        />

        <div className="space-y-4 rounded-[16px] border border-[#DFBFBC] bg-[#FFF8F7] p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <MdLocationOn className="text-lg text-[#7E1117]" />
              <div>
                <h3 className="text-sm font-bold text-[#251918]">
                  Lokasi Kejadian
                </h3>
                <p className="text-xs text-[#58413F]">
                  Pilih daerah melalui dropdown untuk mengisi koordinat otomatis, atau gunakan GPS (nama provinsi dan kota/kabupaten diisi dari koordinat) / input manual.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={submittingPrediction || locating}
              aria-busy={locating}
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-[12px] border border-[#26695E]/35 bg-[#ABECDE]/40 px-3.5 py-2 text-xs font-bold text-[#26695E] transition duration-150 ease-[cubic-bezier(0.2,0,0,1)] hover:bg-[#ABECDE]/70 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <MdMyLocation className="text-sm" />
              {locating ? 'Mencari wilayah...' : 'Lokasi Terkini (GPS)'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CategoryInput
              id="region_province"
              label="Provinsi"
              value={selectedProvince}
              onChange={(e) => handleProvinceChange(e.target.value)}
              options={provinceOptions}
              disabled={submittingPrediction}
            />

            <div className="flex w-full flex-col gap-1.5">
              <label
                htmlFor="region_city_autocomplete"
                className="text-[13px] font-bold tracking-[0.15px] text-[#251918]"
              >
                Daerah (Kota / Kabupaten)
              </label>
              <Autocomplete
                id="region_city_autocomplete"
                options={regionOptions}
                value={selectedRegion}
                onChange={(_, value) => applyRegion(value)}
                getOptionLabel={(option) => option.name}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                groupBy={
                  selectedProvince === 'ALL' ? (option) => option.province : undefined
                }
                disabled={submittingPrediction}
                noOptionsText="Daerah tidak ditemukan"
                renderInput={(params) => (
                  <TextField
                    {...params}
                    size="small"
                    placeholder="Cari atau pilih daerah..."
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: '12px',
                        backgroundColor: '#FFFFFF',
                        color: '#251918',
                        fontSize: '14px',
                        '& fieldset': {
                          borderColor: '#DFBFBC',
                          borderWidth: '1px',
                        },
                        '&:hover fieldset': {
                          borderColor: '#8B716E',
                        },
                        '&.Mui-focused fieldset': {
                          borderColor: '#7E1117',
                          borderWidth: '2px',
                        },
                      },
                    }}
                  />
                )}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextInput
              label="Latitude"
              variant="outlined"
              type="number"
              step="any"
              placeholder="-6.597147"
              value={latitude}
              onChange={(e) => {
                const next = e.target.value;
                setLatitude(next);
                setSelectedRegion(null);
                setLocationSource('manual');
                setGpsRegion(null);
                setGpsNote(null);
                setErrors((prev) => ({
                  ...prev,
                  latitude: coordinateError(next, minLat, maxLat, 'Latitude'),
                }));
              }}
              error={errors.latitude}
              disabled={submittingPrediction}
            />

            <TextInput
              label="Longitude"
              variant="outlined"
              type="number"
              step="any"
              placeholder="106.806039"
              value={longitude}
              onChange={(e) => {
                const next = e.target.value;
                setLongitude(next);
                setSelectedRegion(null);
                setLocationSource('manual');
                setGpsRegion(null);
                setGpsNote(null);
                setErrors((prev) => ({
                  ...prev,
                  longitude: coordinateError(next, minLon, maxLon, 'Longitude'),
                }));
              }}
              error={errors.longitude}
              disabled={submittingPrediction}
            />
          </div>

          {detectingManual && (
            <p className="text-xs font-medium text-[#26695E]">
              Mendeteksi provinsi dan kota/kabupaten dari koordinat manual...
            </p>
          )}

          <p className="text-xs text-[#58413F]">
            <span className="font-bold">Sumber koordinat:</span>{' '}
            {locationSource === 'region' && selectedRegion
              ? `${selectedRegion.name}, ${selectedRegion.province}`
              : locationSource === 'gps'
                ? selectedRegion
                  ? `Lokasi Terkini (GPS): ${selectedRegion.name}, ${selectedRegion.province}`
                  : 'Lokasi Terkini (GPS perangkat)'
                : selectedRegion
                  ? `Input Manual: ${selectedRegion.name}, ${selectedRegion.province}`
                  : 'Input Koordinat Manual'}
          </p>
          {gpsNote && (
            <p className="text-xs leading-relaxed text-[#8B716E]">{gpsNote}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <CategoryInput
            id="landslide_category"
            label="Kategori Longsor"
            value={effectiveCategory}
            onChange={(e) => setLandslideCategory(e.target.value)}
            options={categoryOptions}
            error={errors.landslide_category}
            disabled={loadingMeta || submittingPrediction}
          />

          <CategoryInput
            id="landslide_trigger"
            label="Pemicu Longsor"
            value={effectiveTrigger}
            onChange={(e) => setLandslideTrigger(e.target.value)}
            options={triggerOptions}
            error={errors.landslide_trigger}
            disabled={loadingMeta || submittingPrediction}
          />

          <CategoryInput
            id="landslide_setting"
            label="Kondisi Lingkungan"
            value={effectiveSetting}
            onChange={(e) => setLandslideSetting(e.target.value)}
            options={settingOptions}
            error={errors.landslide_setting}
            disabled={loadingMeta || submittingPrediction}
          />

          <CategoryInput
            id="location_accuracy"
            label="Akurasi Lokasi"
            value={effectiveAccuracy}
            onChange={(e) => setLocationAccuracy(e.target.value)}
            options={accuracyOptions}
            error={errors.location_accuracy}
            disabled={loadingMeta || submittingPrediction}
          />
        </div>

        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
          <Button
            label="Reset"
            variant="outlined"
            color="secondary"
            prefix={<MdRefresh />}
            onClick={handleReset}
            disabled={submittingPrediction}
          />
          <Button
            type="submit"
            label={submittingPrediction ? 'Memproses...' : 'Klasifikasikan Kejadian'}
            variant="contained"
            color="primary"
            prefix={<MdPlayArrow />}
            disabled={submittingPrediction || loadingMeta}
            className="px-6"
          />
        </div>
      </form>
    </Card>
  );
}
