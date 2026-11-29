"""Endpoint reverse geocoding untuk tombol "Lokasi Terkini (GPS)".

Frontend memakai endpoint ini setelah `navigator.geolocation` memberi
latitude/longitude: Nominatim (lewat Geopy) mengisi provinsi dan
kota/kabupaten pada form. Throttle 1 request/detik dijaga di
`GeocodingService`, jadi endpoint ini tidak menambah limiter sendiri.
"""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.dependencies.deps import CurrentUser, GeocodingServiceDep
from app.schemas.geocoding import ReverseGeocodeResponse

router = APIRouter(prefix="/geocoding", tags=["Geocoding"])


@router.get(
    "/reverse",
    response_model=ReverseGeocodeResponse,
    summary="Nama provinsi/kota/kabupaten dari koordinat",
)
def reverse_geocode(
    _user: CurrentUser,
    geocoding: GeocodingServiceDep,
    latitude: float = Query(..., ge=-90.0, le=90.0, description="Latitude (derajat)"),
    longitude: float = Query(
        ..., ge=-180.0, le=180.0, description="Longitude (derajat)"
    ),
) -> ReverseGeocodeResponse:
    result = geocoding.reverse_details(latitude, longitude)
    return ReverseGeocodeResponse(
        status=result.status,
        province=result.province,
        city=result.city,
        district=result.district,
        candidates=list(result.candidates),
        display_name=result.display_name,
        country=result.country,
        country_code=result.country_code,
        is_indonesia=result.is_indonesia,
        nama_wilayah=result.nama_wilayah,
    )


__all__ = ["router"]
