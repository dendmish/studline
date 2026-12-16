from collections.abc import Iterator
from pathlib import Path

from sqlalchemy import URL, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session


class Base(DeclarativeBase):
    pass


DB_PATH = Path(__file__).resolve().with_name("db.sqlite3")
engine = create_engine(URL.create("sqlite", database=str(DB_PATH)))

@event.listens_for(engine, "connect")
def enable_foreign_keys(dbapi_connection, connection_record):
    dbapi_connection.execute("PRAGMA foreign_keys=ON")


def get_db() -> Iterator[Session]:
    with Session(engine) as session:
        yield session
