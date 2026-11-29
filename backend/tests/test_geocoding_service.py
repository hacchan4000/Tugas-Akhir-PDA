"""Tes unit reverse geocoding: pemetaan komponen alamat Nominatim.

Tidak ada akses jaringan: `geolocator` diganti stub lewat konstruktor.
"""

from __future__ import annotations

from typing import Any

import pytest
from geopy.exc import GeocoderTimedOut

from app.services.geocoding_service import (
    GEOCODING_ERROR,
    GEOCODING_NOT_FOUND,
    GEOCODING_SUCCESS,
    GeocodingService,
)


class _StubLocation:
    def __init__(self, address: dict[str, Any], display_name: str) -> None:
        self.raw = {"address": address}
        self.address = display_name


class _StubGeolocator:
    def __init__(
        self,
        *,
        location: _StubLocation | None = None,
        error: Exception | None = None,
    ) -> None:
        self.location = location
        self.error = error
        self.calls: list[tuple[tuple[float, float], dict[str, Any]]] = []

    def reverse(self, query: tuple[float, float], **kwargs: Any) -> Any:
        self.calls.append((query, kwargs))
        if self.error is not None:
            raise self.error
        return self.location


def _service(geolocator: _StubGeolocator) -> GeocodingService:
    return GeocodingService(
        "test-agent",
        min_interval=0.0,
        geolocator=geolocator,  # type: ignore[arg-type]
    )


def test_indonesian_address_splits_province_city_district() -> None:
    # Data asli Nominatim untuk titik di Kota Bogor.
    stub = _StubGeolocator(
        location=_StubLocation(
            {
                "neighbourhood": "Babakan",
                "suburb": "Bogor Tengah",
                "city": "Bogor",
                "state": "Jawa Barat",
                "postcode": "16128",
                "country": "Indonesia",
                "country_code": "id",
            },
            "Babakan, Bogor Tengah, Bogor, Jawa Barat, 16128, Indonesia",
        )
    )

    result = _service(stub).reverse_details(-6.5971, 106.8060)

    assert result.status == GEOCODING_SUCCESS
    assert result.province == "Jawa Barat"
    assert result.city == "Bogor"
    assert result.district == "Bogor Tengah"
    assert result.is_indonesia is True
    assert "Bogor" in result.candidates
    assert "Bogor Tengah" in result.candidates
    assert result.nama_wilayah == "Bogor, Bogor Tengah, Jawa Barat"


def test_jakarta_province_entity_in_city_field_is_promoted() -> None:
    """Nominatim menaruh "Daerah Khusus Ibukota Jakarta" di `city`."""
    stub = _StubGeolocator(
        location=_StubLocation(
            {
                "city_block": "RW 09",
                "village": "Kebon Sirih",
                "suburb": "Menteng",
                "city_district": "Jakarta Pusat",
                "city": "Daerah Khusus Ibukota Jakarta",
                "postcode": "10340",
                "country": "Indonesia",
                "country_code": "id",
            },
            "RW 09, Kebon Sirih, Menteng, Jakarta Pusat, "
            "Daerah Khusus Ibukota Jakarta, 10340, Indonesia",
        )
    )

    result = _service(stub).reverse_details(-6.186486, 106.834091)

    assert result.province == "Daerah Khusus Ibukota Jakarta"
    assert result.city == "Jakarta Pusat"
    assert result.district == "Menteng"
    assert "Jakarta Pusat" in result.candidates
    assert "Daerah Khusus Ibukota Jakarta" not in result.candidates
    assert result.nama_wilayah == (
        "Jakarta Pusat, Menteng, Daerah Khusus Ibukota Jakarta"
    )


def test_kabupaten_name_from_county_field() -> None:
    # Data asli Nominatim untuk Soreang: kabupaten ada di `county`.
    stub = _StubGeolocator(
        location=_StubLocation(
            {
                "village": "Pamekaran",
                "county": "Kabupaten Bandung",
                "state": "Jawa Barat",
                "country": "Indonesia",
                "country_code": "id",
            },
            "Pamekaran, Kabupaten Bandung, Jawa Barat, 40912, Indonesia",
        )
    )

    result = _service(stub).reverse_details(-7.0247, 107.5197)

    assert result.province == "Jawa Barat"
    assert result.city == "Kabupaten Bandung"
    assert result.district == "Pamekaran"
    assert "Kabupaten Bandung" in result.candidates


def test_non_indonesian_address_keeps_state_and_city() -> None:
    stub = _StubGeolocator(
        location=_StubLocation(
            {
                "quarter": "Civic Center",
                "suburb": "Downtown",
                "city": "Los Angeles",
                "county": "Los Angeles County",
                "state": "California",
                "country": "Amerika Serikat",
                "country_code": "us",
            },
            "Civic Center, Downtown, Los Angeles, Los Angeles County, "
            "California, 90012, Amerika Serikat",
        )
    )

    result = _service(stub).reverse_details(34.0522, -118.2437)

    assert result.status == GEOCODING_SUCCESS
    assert result.province == "California"
    assert result.city == "Los Angeles"
    assert result.is_indonesia is False
    assert result.country == "Amerika Serikat"
    assert result.nama_wilayah == "Los Angeles, Downtown, California, Amerika Serikat"


def test_country_without_state_uses_city_as_province() -> None:
    # Kuala Lumpur tidak punya `state`; provinsi diisi nama kota.
    stub = _StubGeolocator(
        location=_StubLocation(
            {
                "suburb": "Bangsar",
                "city": "Kuala Lumpur",
                "country": "Malaysia",
                "country_code": "my",
            },
            "Bangsar, Kuala Lumpur, 59100, Malaysia",
        )
    )

    result = _service(stub).reverse_details(3.139, 101.6869)

    assert result.province == "Kuala Lumpur"
    assert result.city == "Kuala Lumpur"
    assert result.district == "Bangsar"
    assert result.nama_wilayah == "Kuala Lumpur, Bangsar, Malaysia"


def test_non_indonesian_city_district_does_not_replace_city() -> None:
    """Promosi `city` -> provinsi hanya untuk struktur admin Indonesia."""
    stub = _StubGeolocator(
        location=_StubLocation(
            {
                "city_district": "Novena",
                "city": "Singapore",
                "country": "Singapore",
                "country_code": "sg",
            },
            "Novena, Singapore",
        )
    )

    result = _service(stub).reverse_details(1.3205, 103.8435)

    assert result.province == "Singapore"
    assert result.city == "Singapore"
    assert result.district == "Novena"


def test_missing_location_returns_not_found() -> None:
    result = _service(_StubGeolocator(location=None)).reverse_details(-5.0, 100.0)

    assert result.status == GEOCODING_NOT_FOUND
    assert result.nama_wilayah is None


def test_address_without_admin_components_returns_not_found() -> None:
    stub = _StubGeolocator(
        location=_StubLocation({}, "Samudra Hindia")
    )

    result = _service(stub).reverse_details(-5.0, 100.0)

    assert result.status == GEOCODING_NOT_FOUND
    assert result.display_name == "Samudra Hindia"


def test_timeout_is_reported_as_error() -> None:
    result = _service(
        _StubGeolocator(error=GeocoderTimedOut("timeout"))
    ).reverse_details(-6.2, 106.8)

    assert result.status == GEOCODING_ERROR
    assert result.province is None


def test_reverse_keeps_legacy_tuple_contract() -> None:
    stub = _StubGeolocator(
        location=_StubLocation(
            {
                "city": "Bogor",
                "state": "Jawa Barat",
                "country": "Indonesia",
                "country_code": "id",
            },
            "Bogor, Jawa Barat, Indonesia",
        )
    )

    nama_wilayah, status = _service(stub).reverse(-6.5971, 106.8060)

    assert status == GEOCODING_SUCCESS
    assert nama_wilayah == "Bogor, Jawa Barat"


def test_request_uses_indonesian_language_and_admin_zoom() -> None:
    stub = _StubGeolocator(location=None)
    _service(stub).reverse_details(-6.2, 106.8)

    assert len(stub.calls) == 1
    query, kwargs = stub.calls[0]
    assert query == (-6.2, 106.8)
    assert kwargs["language"] == "id"
    assert kwargs["addressdetails"] is True
    assert kwargs["zoom"] == 14


@pytest.mark.parametrize("raw", [None, {}, {"address": None}, {"address": "x"}])
def test_unexpected_raw_payload_does_not_raise(raw: Any) -> None:
    result = GeocodingService._build_result(raw, "Tempat Tanpa Alamat")

    assert result.status == GEOCODING_NOT_FOUND
    assert result.province is None
