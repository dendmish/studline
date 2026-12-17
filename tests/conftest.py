import pytest
from fastapi.testclient import TestClient # При запуске тестов заметил предупреждение, что вместо httpx теперь рекомендуют httpx2
from sqlalchemy import URL, create_engine, event
from sqlalchemy.orm import Session

from database import enable_foreign_keys, get_db
from main import app
from routers import subjects


@pytest.fixture
def client(tmp_path, monkeypatch):
    db_path = tmp_path / "test.sqlite3"

    engine = create_engine(
        URL.create("sqlite", database=str(db_path))
    )

    event.listen(engine, "connect", enable_foreign_keys)
    def override_get_db():
        with Session(engine) as session:
            yield session

    monkeypatch.setattr(subjects, "engine", engine)
    monkeypatch.setitem(app.dependency_overrides, get_db, override_get_db)

    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        engine.dispose()