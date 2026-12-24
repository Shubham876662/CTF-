"""SQLAlchemy engine and session lifecycle - SQLite only."""

from __future__ import annotations

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import settings


class Base(DeclarativeBase):
    pass


# Force SQLite+pysqlite dialect explicitly
engine = create_engine(
    "sqlite+pysqlite://" + settings.database_url.split("://", 1)[1] if settings.database_url.startswith("sqlite") else settings.database_url,
    future=True,
    echo=False,
)

@event.listens_for(engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def init_db() -> None:
    from .models import db as _models  # noqa: F401
    Base.metadata.create_all(bind=engine)


def get_db():
    session: Session = SessionLocal()
    try:
        yield session
    finally:
        session.close()