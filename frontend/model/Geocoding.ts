export type GeocodingStatus = 'success' | 'not_found' | 'error';

/** Balasan GET /api/v1/geocoding/reverse (lihat schemas/geocoding.py). */
export interface ReverseGeocodeResult {
  status: GeocodingStatus;
  province: string | null;
  city: string | null;
  district: string | null;
  candidates: string[];
  display_name: string | null;
  country: string | null;
  country_code: string | null;
  is_indonesia: boolean;
  nama_wilayah: string | null;
}
