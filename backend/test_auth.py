import pytest
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_login_is_throttled(user, monkeypatch):
    from rest_framework.throttling import ScopedRateThrottle

    monkeypatch.setattr(
        ScopedRateThrottle,
        "THROTTLE_RATES",
        {**ScopedRateThrottle.THROTTLE_RATES, "login": "2/minute"},
    )
    client = APIClient()
    payload = {"username": "test", "password": "wrong"}
    assert client.post("/api/token/", payload).status_code == 401
    assert client.post("/api/token/", payload).status_code == 401
    response = client.post("/api/token/", payload)
    assert response.status_code == 429
    assert "Retry-After" in response


@pytest.mark.django_db
def test_obtain_token_with_valid_credentials(user):
    response = APIClient().post(
        "/api/token/", {"username": "test", "password": "test1234"}
    )

    assert response.status_code == 200
    assert "access" in response.data
    assert "refresh" in response.data


@pytest.mark.django_db
def test_refresh_token_returns_new_access(user):
    client = APIClient()
    tokens = client.post(
        "/api/token/", {"username": "test", "password": "test1234"}
    ).data

    response = client.post("/api/token/refresh/", {"refresh": tokens["refresh"]})

    assert response.status_code == 200
    assert "access" in response.data


@pytest.mark.django_db
def test_invalid_access_token_is_rejected():
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION="Bearer not-a-real-token")

    response = client.get("/backend/post/")

    assert response.status_code == 401
