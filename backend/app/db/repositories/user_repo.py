"""Query helper untuk tabel `users`."""

from __future__ import annotations

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.db.models import InputData, Prediction, User


def get_by_id(db: Session, user_id: int) -> User | None:
    return db.get(User, user_id)


def get_by_email(db: Session, email: str) -> User | None:
    normalized = email.strip().lower()
    return db.scalar(select(User).where(func.lower(User.email) == normalized))


def create(db: Session, *, name: str, email: str, password_hash: str) -> User:
    user = User(
        name=name.strip(),
        email=email.strip().lower(),
        password_hash=password_hash,
    )
    db.add(user)
    db.flush()
    return user


def update_password(db: Session, user: User, password_hash: str) -> User:
    user.password_hash = password_hash
    db.flush()
    return user


def count(db: Session) -> int:
    return int(db.scalar(select(func.count()).select_from(User)) or 0)


def delete_account(db: Session, user: User) -> None:
    """Hapus akun + riwayat secara eksplisit (portabel SQLite/PostgreSQL).

    `passive_deletes=True` di relationship hanya andal kalau database menegakkan
    `ON DELETE CASCADE` (SQLite butuh PRAGMA). Menghapus anak secara eksplisit
    membuat perilakunya sama di semua backend dan menghindari baris yatim.
    """
    input_ids = select(InputData.input_id).where(InputData.user_id == user.user_id)
    db.execute(delete(Prediction).where(Prediction.input_id.in_(input_ids)))
    db.execute(delete(InputData).where(InputData.user_id == user.user_id))
    db.delete(user)
    db.flush()


__all__ = [
    "count",
    "create",
    "delete_account",
    "get_by_email",
    "get_by_id",
    "update_password",
]
