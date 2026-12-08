import pytest
from app import create_app
from config import Config, ProductionConfig, _normalize_database_url


def test_health_endpoint(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["status"] == "ok"
    assert data["database"] == "connected"


def test_database_url_normalization():
    assert (
        _normalize_database_url("postgres://user:pass@host:5432/mydb")
        == "postgresql+psycopg://user:pass@host:5432/mydb"
    )
    assert (
        _normalize_database_url("postgresql://user:pass@host:5432/mydb")
        == "postgresql+psycopg://user:pass@host:5432/mydb"
    )
    assert (
        _normalize_database_url("mysql+pymysql://root:pw@localhost:3306/hospital")
        == "mysql+pymysql://root:pw@localhost:3306/hospital"
    )


def test_production_requires_non_default_secret_key(monkeypatch):
    monkeypatch.setattr(ProductionConfig, "SECRET_KEY", Config.DEV_FALLBACK_KEY)
    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        create_app("production")
