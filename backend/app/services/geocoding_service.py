"""Reverse geocoding via Geopy Nominatim.

Aturan SPEC:
- timeout 2 detik,
- rate limit 1 request/detik (global, dijaga `threading.Lock`),
- bahasa "id",
- fallback `nama_wilayah=None` bila gagal / di laut.

Selain satu string `nama_wilayah` (dipakai riwayat & ekspor), service ini
mengembalikan komponen alamat terstruktur (provinsi, kota/kabupaten,
kecamatan) supaya form prediksi bisa mengisi dropdown wilayah setelah
tombol "Lokasi Terkini (GPS)" ditekan.
"""

from __future__ import annotations

import logging
import threading
import time
from dataclasses import dataclass

from geopy.exc import GeocoderServiceError, GeocoderTimedOut
from geopy.geocoders import Nominatim

logger = logging.getLogger(__name__)

GEOCODING_SUCCESS = "success"
GEOCODING_NOT_FOUND = "not_found"
GEOCODING_ERROR = "error"

# Kunci `address` Nominatim per peran administratif. Urutan = prioritas.
# Referensi: https://nominatim.org/release-docs/latest/api/Reverse/#address-details
_PROVINCE_KEYS = ("state", "province", "region", "state_district")
_CITY_KEYS = ("city", "town", "municipality", "county", "village", "hamlet")
_DISTRICT_KEYS = (
    "city_district",
    "district",
    "suburb",
    "village",
    "hamlet",
    "neighbourhood",
    "quarter",
)
# Semua nilai yang mungkin berisi nama kota/kabupaten. Frontend mencocokkan
# daftar dropdown terhadap SELURUH kandidat, bukan hanya `city`, karena
# Nominatim tidak konsisten menaruh nama kabupaten di satu kunci saja
# (mis. Wamena -> city "Wamena", county "Jayawijaya").
_LOCALITY_KEYS = (
    "city",
    "town",
    "municipality",
    "county",
    "city_district",
    "district",
    "suburb",
    "village",
    "hamlet",
    "neighbourhood",
    "quarter",
)

_MAX_REGION_LENGTH = 255  # sinkron dengan kolom input_data.nama_wilayah

# Zona administratif kota/kabupaten. Lebih dalam dari ini hanya menambah
# noise (jalan/gedung) tanpa mengubah provinsi/kota yang dilaporkan.
_REVERSE_ZOOM = 14


def _clean(value: object) -> str | None:
    """Normalisasi spasi ganda; kembalikan None untuk nilai kosong/bukan teks."""
    if isinstance(value, str):
        cleaned = " ".join(value.split())
        return cleaned or None
    return None


def _fold(value: str) -> str:
    return value.casefold()


def _pick(
    address: dict[str, object],
    keys: tuple[str, ...],
    *,
    exclude: frozenset[str] = frozenset(),
) -> str | None:
    for key in keys:
        value = _clean(address.get(key))
        if value and _fold(value) not in exclude:
            return value
    return None


def _collect(
    address: dict[str, object],
    keys: tuple[str, ...],
    *,
    exclude: frozenset[str] = frozenset(),
) -> tuple[str, ...]:
    """Ambil semua nilai unik untuk `keys`, urut prioritas, tanpa duplikat."""
    seen: set[str] = set()
    values: list[str] = []
    for key in keys:
        value = _clean(address.get(key))
        if not value:
            continue
        folded = _fold(value)
        if folded in exclude or folded in seen:
            continue
        seen.add(folded)
        values.append(value)
    return tuple(values)


def _join_unique(parts: list[str | None]) -> str | None:
    seen: set[str] = set()
    values: list[str] = []
    for part in parts:
        if not part:
            continue
        folded = _fold(part)
        if folded in seen:
            continue
        seen.add(folded)
        values.append(part)
    if not values:
        return None
    return ", ".join(values)[:_MAX_REGION_LENGTH]


@dataclass(frozen=True, slots=True)
class GeocodeResult:
    """Hasil reverse geocoding terstruktur; tidak pernah melempar."""

    status: str
    province: str | None = None
    city: str | None = None
    district: str | None = None
    candidates: tuple[str, ...] = ()
    display_name: str | None = None
    country: str | None = None
    country_code: str | None = None

    @property
    def is_indonesia(self) -> bool:
        return (self.country_code or "").casefold() == "id"

    @property
    def nama_wilayah(self) -> str | None:
        """Satu string untuk kolom `input_data.nama_wilayah` (maks 255)."""
        parts: list[str | None] = [self.city, self.district, self.province]
        if self.country and not self.is_indonesia:
            parts.append(self.country)
        return _join_unique(parts)


class GeocodingService:
    def __init__(
        self,
        user_agent: str,
        *,
        timeout: float = 2.0,
        min_interval: float = 1.0,
        language: str = "id",
        geolocator: Nominatim | None = None,
    ) -> None:
        self._geolocator = geolocator or Nominatim(
            user_agent=user_agent, timeout=timeout
        )
        self._language = language
        self._min_interval = max(0.0, float(min_interval))
        self._lock = threading.Lock()
        self._last_call = 0.0

    def _throttle(self) -> None:
        """Serialisasi pemanggilan: lock dipegang selama menunggu jeda."""
        with self._lock:
            elapsed = time.monotonic() - self._last_call
            remaining = self._min_interval - elapsed
            if remaining > 0:
                time.sleep(remaining)
            self._last_call = time.monotonic()

    def reverse(self, latitude: float, longitude: float) -> tuple[str | None, str]:
        """Kembalikan `(nama_wilayah, geocoding_status)`; tidak pernah melempar."""
        result = self.reverse_details(latitude, longitude)
        return result.nama_wilayah, result.status

    def reverse_details(
        self, latitude: float, longitude: float
    ) -> GeocodeResult:
        """Reverse geocode dengan komponen alamat terpisah; tidak melempar."""
        self._throttle()
        try:
            location = self._geolocator.reverse(
                (float(latitude), float(longitude)),
                language=self._language,
                exactly_one=True,
                addressdetails=True,
                zoom=_REVERSE_ZOOM,
            )
        except (GeocoderTimedOut, GeocoderServiceError, TimeoutError):
            logger.warning(
                "Reverse geocoding gagal (timeout/layanan) untuk %s,%s",
                latitude,
                longitude,
            )
            return GeocodeResult(status=GEOCODING_ERROR)
        except Exception:  # noqa: BLE001 - geopy bisa melempar error transport lain
            logger.exception(
                "Reverse geocoding error tak terduga untuk %s,%s", latitude, longitude
            )
            return GeocodeResult(status=GEOCODING_ERROR)

        if location is None:
            # Koordinat di laut / tidak ada data alamat.
            return GeocodeResult(status=GEOCODING_NOT_FOUND)

        display_name = _clean(getattr(location, "address", None))
        return self._build_result(getattr(location, "raw", None), display_name)

    @classmethod
    def _build_result(cls, raw: object, display_name: str | None) -> GeocodeResult:
        address = raw.get("address") if isinstance(raw, dict) else None
        if not isinstance(address, dict) or not address:
            # Nominatim bisa membalas objek tanpa `address` (mis. hanya nama
            # tempat). Tidak ada yang bisa dipetakan ke provinsi/kota.
            return GeocodeResult(
                status=GEOCODING_NOT_FOUND,
                display_name=display_name,
            )

        province = _pick(address, _PROVINCE_KEYS)
        city = _pick(address, _CITY_KEYS)
        country = _clean(address.get("country"))
        country_code = (_clean(address.get("country_code")) or "").casefold() or None

        if province is None and city is not None:
            # Tanpa `state`, entitas level provinsi biasanya ada di `city`
            # (contoh Kuala Lumpur). Khusus Indonesia, Nominatim juga menaruh
            # DKI Jakarta di `city` sementara kota administrasinya ada di
            # `city_district`:
            #   city="Daerah Khusus Ibukota Jakarta", city_district="Jakarta Pusat"
            province = city
            if country_code == "id":
                district_city = _clean(address.get("city_district"))
                if district_city and _fold(district_city) != _fold(city):
                    city = district_city

        excluded = frozenset(
            _fold(value) for value in (province, city) if value
        )
        district = _pick(address, _DISTRICT_KEYS, exclude=excluded)

        candidates = _collect(
            address,
            _LOCALITY_KEYS,
            exclude=frozenset({_fold(province)}) if province else frozenset(),
        )

        return GeocodeResult(
            status=GEOCODING_SUCCESS,
            province=province,
            city=city,
            district=district,
            candidates=candidates,
            display_name=display_name,
            country=country,
            country_code=country_code,
        )


__all__ = [
    "GeocodingService",
    "GeocodeResult",
    "GEOCODING_SUCCESS",
    "GEOCODING_NOT_FOUND",
    "GEOCODING_ERROR",
]
