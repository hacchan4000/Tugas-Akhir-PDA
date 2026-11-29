"""Autentikasi & registrasi operator (bcrypt) dengan verifikasi waktu-konstan."""

from __future__ import annotations

import logging

from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.db.models import User
from app.db.repositories import user_repo
from app.utils.errors import PersistenceError
from app.utils.security import hash_password, verify_dummy_password, verify_password

logger = logging.getLogger(__name__)


class EmailAlreadyRegisteredError(ValueError):
    """Email sudah terdaftar di database."""


class InvalidCurrentPasswordError(ValueError):
    """Password lama salah saat mengubah password atau menghapus akun."""


def authenticate(db: Session, email: str, password: str) -> User | None:
    try:
        user = user_repo.get_by_email(db, email)
    except SQLAlchemyError as exc:
        logger.exception("SQLAlchemyError saat autentikasi operator")
        raise PersistenceError("Gagal menghubungi database") from exc

    if user is None:
        verify_dummy_password(password)
        return None
    if not verify_password(password, user.password_hash):
        return None
    return user


def register(db: Session, *, name: str, email: str, password: str) -> User:
    """Daftarkan akun operator baru dan simpan ke tabel `users`."""
    if user_repo.get_by_email(db, email) is not None:
        raise EmailAlreadyRegisteredError("Email sudah terdaftar")

    password_hash = hash_password(password)
    try:
        user = user_repo.create(
            db,
            name=name,
            email=email,
            password_hash=password_hash,
        )
        db.commit()
        db.refresh(user)
        return user
    except IntegrityError as exc:
        db.rollback()
        if user_repo.get_by_email(db, email) is not None:
            raise EmailAlreadyRegisteredError("Email sudah terdaftar") from exc
        logger.exception("IntegrityError saat mendaftarkan operator")
        raise PersistenceError("Gagal menyimpan akun operator ke database") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("SQLAlchemyError saat mendaftarkan operator")
        raise PersistenceError("Gagal menyimpan akun operator ke database") from exc


def update_profile(
    db: Session,
    user: User,
    *,
    name: str | None = None,
    email: str | None = None,
    current_password: str | None = None,
    new_password: str | None = None,
) -> User:
    """Perbarui profil operator; password baru wajib verifikasi password lama.

    Verifikasi dilakukan *sebelum* menyentuh field lain supaya percobaan
    password salah tidak setengah-menyimpan perubahan.
    """
    if new_password is not None:
        if not current_password or not verify_password(
            current_password, user.password_hash
        ):
            raise InvalidCurrentPasswordError("Password saat ini salah")

    if email is not None:
        normalized = email.strip().lower()
        if normalized != user.email.lower():
            existing = user_repo.get_by_email(db, normalized)
            if existing is not None and existing.user_id != user.user_id:
                raise EmailAlreadyRegisteredError("Email sudah terdaftar")

    try:
        if name is not None:
            user.name = name.strip()
        if email is not None:
            user.email = email.strip().lower()
        if new_password is not None:
            user.password_hash = hash_password(new_password)
        db.commit()
        db.refresh(user)
        return user
    except IntegrityError as exc:
        db.rollback()
        if email is not None and user_repo.get_by_email(db, email) is not None:
            raise EmailAlreadyRegisteredError("Email sudah terdaftar") from exc
        logger.exception("IntegrityError saat memperbarui profil operator")
        raise PersistenceError("Gagal menyimpan perubahan profil") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("SQLAlchemyError saat memperbarui profil operator")
        raise PersistenceError("Gagal menyimpan perubahan profil") from exc


def delete_account(db: Session, user: User, password: str) -> None:
    """Hapus akun beserta seluruh riwayat miliknya setelah verifikasi password."""
    if not verify_password(password, user.password_hash):
        raise InvalidCurrentPasswordError("Password salah")
    try:
        user_repo.delete_account(db, user)
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("SQLAlchemyError saat menghapus akun operator")
        raise PersistenceError("Gagal menghapus akun operator") from exc


__all__ = [
    "EmailAlreadyRegisteredError",
    "InvalidCurrentPasswordError",
    "authenticate",
    "delete_account",
    "register",
    "update_profile",
]
