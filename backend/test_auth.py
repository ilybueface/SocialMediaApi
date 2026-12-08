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
def test_login_throttle_ignores_spoofed_forwarded_for(user, monkeypatch):
    """A client cannot dodge the limit by sending its own X-Forwarded-For."""
    from rest_framework.throttling import ScopedRateThrottle

    monkeypatch.setattr(
        ScopedRateThrottle,
        "THROTTLE_RATES",
        {**ScopedRateThrottle.THROTTLE_RATES, "login": "2/minute"},
    )
    client = APIClient()
    payload = {"username": "test", "password": "wrong"}
    statuses = [
        client.post(
            "/api/token/",
            payload,
            # nginx appends the real client address after whatever was sent.
            HTTP_X_FORWARDED_FOR=f"10.0.0.{attempt}, 203.0.113.7",
        ).status_code
        for attempt in range(3)
    ]

    assert statuses == [401, 401, 429]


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


def obtain_tokens(client):
    return client.post("/api/token/", {"username": "test", "password": "test1234"}).data


@pytest.mark.django_db
def test_refresh_rotates_and_revokes_the_old_refresh_token(user):
    client = APIClient()
    old_refresh = obtain_tokens(client)["refresh"]

    response = client.post("/api/token/refresh/", {"refresh": old_refresh})

    assert response.status_code == 200
    assert response.data["refresh"] != old_refresh
    reused = client.post("/api/token/refresh/", {"refresh": old_refresh})
    assert reused.status_code == 401
    fresh = client.post("/api/token/refresh/", {"refresh": response.data["refresh"]})
    assert fresh.status_code == 200


@pytest.mark.django_db
def test_logout_revokes_the_refresh_token(user):
    client = APIClient()
    refresh = obtain_tokens(client)["refresh"]

    assert client.post("/api/token/blacklist/", {"refresh": refresh}).status_code == 200
    assert client.post("/api/token/refresh/", {"refresh": refresh}).status_code == 401
