import pytest
from .models import CustomUser, Post, Follow, Story, Like
from rest_framework.test import APIClient
from django.utils import timezone
from datetime import timedelta
from django.urls import reverse


@pytest.mark.django_db
def test_backend_post_without_token():
    client = APIClient()
    response = client.get("/backend/post/")
    assert response.status_code == 401


@pytest.mark.django_db
def test_post_request(user, auth_client):
    client = auth_client

    response = client.post(
        "/backend/post/",
        {"text": "Temnik", "author_id": user.id},
        format="json",
    )
    assert response.status_code == 201


@pytest.mark.django_db
def test_double_like(auth_client, user):
    client = auth_client

    first_post = Post.objects.create(author=user)

    response = client.post(
        f"/backend/post/{first_post.pk}/like/",
        format="json",
    )
    assert response.status_code == 201

    response_too = client.post(
        f"/backend/post/{first_post.pk}/like/",
        format="json",
    )
    assert response_too.status_code == 400


@pytest.mark.django_db
def test_feed_check(auth_client, user):
    user_a = user
    user_b = CustomUser.objects.create_user(
        username="test12",
        password="test12234",
    )
    user_c = CustomUser.objects.create_user(
        username="test1",
        password="test1234",
    )

    client = auth_client

    Follow.objects.create(follower=user_a, following=user_b)
    post_a = Post.objects.create(author=user_b)
    post_b = Post.objects.create(author=user_c)

    response = client.get("/backend/post/", format="json")

    post_ids = []
    for post in response.data["results"]:
        post_ids.append(post["id"])

    assert post_a.id in post_ids
    assert post_b.id not in post_ids


@pytest.mark.django_db
def test_count_follow(user, auth_client):
    user_a = user
    user_b = CustomUser.objects.create_user(
        username="test123",
        password="tester1234",
    )

    client = auth_client

    Follow.objects.create(follower=user_a, following=user_b)

    response = client.get(f"/backend/user/{user_b.id}/", format="json")

    assert response.data["followers_count"] == 1


@pytest.mark.django_db
def test_pagination_list(user, auth_client):
    user_a = user
    user_b = CustomUser.objects.create_user(
        username="test344",
        password="tester1234",
    )

    client = auth_client

    Follow.objects.create(follower=user_a, following=user_b)
    Post.objects.create(author=user_b, text="test")
    Post.objects.create(author=user_b, text="test")
    Post.objects.create(author=user_b, text="test")

    response = client.get("/backend/post/?page_size=2")

    assert len(response.data["results"]) == 2


@pytest.mark.django_db
def test_delta_story(user, auth_client):
    client = auth_client

    story = Story.objects.create(author=user, text="test")
    old_story = Story.objects.create(author=user, text="tester")
    old_story.created_at = timezone.now() - timedelta(hours=25)
    old_story.save()

    response = client.get("/backend/story/")
    story_ids = [s["id"] for s in response.data]

    assert story.id in story_ids
    assert old_story.id not in story_ids


@pytest.mark.django_db
def test_permission_list(user, second_auth_client):
    user_a = user

    client = second_auth_client

    post = Post.objects.create(author=user_a, text="test1")

    response = client.delete(f"/backend/post/{post.id}/")

    assert response.status_code == 403


@pytest.mark.django_db
def test_post_without_token():
    client = APIClient()
    url = reverse("Post-list")
    data = {"text": "test123238"}

    response = client.post(url, data=data)
    assert response.status_code == 401


@pytest.mark.django_db
def test_second_user_likes_and_creates_like_in_db(
    user, second_user, second_auth_client
):
    post = Post.objects.create(author=user, text="test_like")

    response = second_auth_client.post(
        f"/backend/post/{post.pk}/like/",
        format="json",
    )

    assert response.status_code == 201
    assert Like.objects.filter(post=post, user=second_user).exists()


@pytest.mark.django_db
def test_create_post_prevent_author_spoofing(user, second_user, auth_client):
    client = auth_client

    response = client.post(
        "/backend/post/",
        {"text": "Tema", "author_id": second_user.id},
        format="json",
    )

    assert response.status_code == 201
    assert response.data["author"]["id"] == user.id
    assert response.data["author"]["id"] != second_user.id

    created_post_id = response.data["id"]

    db_post = Post.objects.get(id=created_post_id)

    assert db_post.author == user
    assert db_post.author != second_user


@pytest.mark.django_db
def test_create_story_prevent_author_spoofing(user, second_user, auth_client):
    client = auth_client

    response = client.post(
        "/backend/story/",
        {"text": "Temachka", "author_id": second_user.id},
        format="json",
    )

    assert response.status_code == 201
    assert response.data["author"]["id"] == user.id
    assert response.data["author"]["id"] != second_user.id

    created_story_id = response.data["id"]

    db_story = Story.objects.get(id=created_story_id)

    assert db_story.author == user
    assert db_story.author != second_user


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
def test_like_is_throttled_per_user(user, auth_client, monkeypatch):
    from rest_framework.throttling import ScopedRateThrottle

    monkeypatch.setattr(
        ScopedRateThrottle,
        "THROTTLE_RATES",
        {**ScopedRateThrottle.THROTTLE_RATES, "likes": "2/minute"},
    )
    post = Post.objects.create(text="hello", author=user)
    url = f"/backend/post/{post.id}/"
    assert auth_client.post(url + "like/").status_code == 201
    assert auth_client.delete(url + "unlike/").status_code == 204
    assert auth_client.post(url + "like/").status_code == 429


@pytest.mark.django_db
def test_register_with_password_can_obtain_token():
    client = APIClient()
    payload = {"username": "newcomer", "password": "S3cure-pass!"}

    response = client.post("/backend/user/", payload, format="json")

    assert response.status_code == 201
    assert "password" not in response.data

    db_user = CustomUser.objects.get(username="newcomer")
    assert db_user.password != payload["password"]
    assert db_user.check_password(payload["password"])

    token_response = client.post("/api/token/", payload, format="json")
    assert token_response.status_code == 200
    assert "access" in token_response.data


@pytest.mark.django_db
def test_update_password_is_hashed(user, auth_client):
    response = auth_client.patch(
        f"/backend/user/{user.id}/", {"password": "N3w-pass!"}, format="json"
    )

    assert response.status_code == 200
    user.refresh_from_db()
    assert user.check_password("N3w-pass!")
