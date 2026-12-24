"""SQLAlchemy engine and session lifecycle with SQLite and PostgreSQL support."""

from __future__ import annotations

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import settings


class Base(DeclarativeBase):
    pass


def _configure_engine(target_engine: Engine) -> None:
    if target_engine.dialect.name != "sqlite":
        return

    @event.listens_for(target_engine, "connect")
    def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        try:
            cursor.execute("PRAGMA foreign_keys=ON")
        finally:
            cursor.close()


def create_db_engine(database_url: str | None = None) -> Engine:
    url = database_url or settings.sqlalchemy_database_url
    if url.startswith("sqlite"):
        target_engine = create_engine(
            url,
            future=True,
            echo=False,
            pool_pre_ping=True,
            connect_args={"check_same_thread": False},
        )
    else:
        target_engine = create_engine(url, future=True, echo=False, pool_pre_ping=True)
    _configure_engine(target_engine)
    return target_engine


engine = create_db_engine()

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
