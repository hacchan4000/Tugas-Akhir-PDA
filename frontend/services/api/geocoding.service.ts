import { ReverseGeocodeResult } from '@/model/Geocoding';
import { ApiService } from './api.service';

export const GeocodingService = {
  reverse: (
    latitude: number,
    longitude: number
  ): Promise<ReverseGeocodeResult> => {
    return ApiService<ReverseGeocodeResult>({
      url: '/geocoding/reverse',
      method: 'GET',
      params: { latitude, longitude },
    });
  },
};
