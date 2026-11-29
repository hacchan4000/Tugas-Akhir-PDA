"""Schema reverse geocoding untuk form prediksi."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class ReverseGeocodeResponse(BaseModel):
    """Isi `GET /api/v1/geocoding/reverse`.

    `status` memakai nilai yang sama dengan kolom
    `input_data.geocoding_status` ("success", "not_found", "error").
    Endpoint tetap membalas 200 saat Nominatim gagal supaya frontend bisa
    melanjutkan dengan koordinat GPS dan input manual; kegagalan upstream
    ditandai lewat `status`, bukan HTTP error.
    """

    status: Literal["success", "not_found", "error"]
    province: str | None = None
    city: str | None = None
    district: str | None = None
    candidates: list[str] = Field(default_factory=list)
    display_name: str | None = None
    country: str | None = None
    country_code: str | None = None
    is_indonesia: bool = False
    nama_wilayah: str | None = None


__all__ = ["ReverseGeocodeResponse"]
