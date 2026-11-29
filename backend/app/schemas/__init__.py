"""Schema Pydantic per domain (auth, prediction, history, model info)."""

from app.schemas.auth import (
    DeleteAccountRequest,
    LoginRequest,
    RegisterRequest,
    UpdateProfileRequest,
    UserResponse,
)
from app.schemas.geocoding import ReverseGeocodeResponse
from app.schemas.history import HistoryPage
from app.schemas.model_info import CoordinateBounds, MetaOptions, ModelInfo
from app.schemas.prediction import PredictionCreate, PredictionRead

__all__ = [
    "DeleteAccountRequest",
    "LoginRequest",
    "RegisterRequest",
    "UpdateProfileRequest",
    "UserResponse",
    "ReverseGeocodeResponse",
    "HistoryPage",
    "CoordinateBounds",
    "MetaOptions",
    "ModelInfo",
    "PredictionCreate",
    "PredictionRead",
]
