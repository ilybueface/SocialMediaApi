import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from . import views
from .models import Comment, CustomUser, Favorite, Follow, Like, Post

URL = "/backend/post/"


@pytest.mark.django_db
def test_feed_excludes_own_posts(user, auth_client):
    Post.objects.create(author=user, text="mine")

    response = auth_client.get(URL)

    assert response.status_code == 200
    assert response.data["count"] == 0


@pytest.mark.django_db
def test_feed_is_newest_first(user, second_user, auth_client):
    Follow.objects.create(follower=user, following=second_user)
    first = Post.objects.create(author=second_user, text="first")
    second = Post.objects.create(author=second_user, text="second")

    response = auth_client.get(URL)

    assert [p["id"] for p in response.data["results"]] == [second.id, first.id]


@pytest.mark.django_db
def test_create_post_schedules_notification_task(
    user, auth_client, monkeypatch, django_capture_on_commit_callbacks
):
    calls = []
    monkeypatch.setattr(
        views.send_user_notification,
        "apply_async",
        lambda **kwargs: calls.append(kwargs),
    )

    with django_capture_on_commit_callbacks(execute=True):
        response = auth_client.post(URL, {"text": "a long enough text"}, format="json")

    assert response.status_code == 201
    assert calls == [
        {
            "args": [
                user.id,
                "Your post 'a long eno...' has been successfully published",
            ],
            "countdown": 10,
        }
    ]


@pytest.mark.django_db
def test_retrieve_nonexistent_post_returns_404(auth_client):
    assert auth_client.get(f"{URL}999999/").status_code == 404


@pytest.mark.django_db
def test_like_requires_authentication(user):
    post = Post.objects.create(author=user, text="post")

    response = APIClient().post(f"{URL}{post.id}/like/")

    assert response.status_code == 401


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
def test_unlike_without_like_returns_404(user, auth_client):
    post = Post.objects.create(author=user, text="no likes")

    response = auth_client.delete(f"/backend/post/{post.id}/unlike/")

    assert response.status_code == 404


@pytest.mark.django_db
def test_retrieve_post_without_following_author(user, second_auth_client):
    post = Post.objects.create(author=user, text="public")

    response = second_auth_client.get(f"/backend/post/{post.id}/")

    assert response.status_code == 200
    assert response.data["text"] == "public"


@pytest.mark.django_db
def test_author_can_update_own_post(user, auth_client):
    post = Post.objects.create(author=user, text="old")

    response = auth_client.patch(
        f"/backend/post/{post.id}/", {"text": "new"}, format="json"
    )

    assert response.status_code == 200
    post.refresh_from_db()
    assert post.text == "new"


@pytest.mark.django_db
def test_foreign_user_cannot_update_post(user, second_auth_client):
    post = Post.objects.create(author=user, text="old")

    response = second_auth_client.patch(
        f"/backend/post/{post.id}/", {"text": "hacked"}, format="json"
    )

    assert response.status_code == 403
    post.refresh_from_db()
    assert post.text == "old"


@pytest.mark.django_db
def test_author_can_delete_own_post(user, auth_client):
    post = Post.objects.create(author=user, text="bye")

    response = auth_client.delete(f"/backend/post/{post.id}/")

    assert response.status_code == 204
    assert not Post.objects.filter(id=post.id).exists()


@pytest.mark.django_db
def test_like_nonexistent_post_returns_404(auth_client):
    response = auth_client.post("/backend/post/999999/like/")

    assert response.status_code == 404


@pytest.mark.django_db
def test_unlike_removes_like(user, auth_client):
    post = Post.objects.create(author=user, text="liked")
    Like.objects.create(post=post, user=user)

    response = auth_client.delete(f"/backend/post/{post.id}/unlike/")

    assert response.status_code == 204
    assert not Like.objects.filter(post=post, user=user).exists()


@pytest.mark.django_db
def test_feed_contains_likes_count(user, second_user, auth_client):
    Follow.objects.create(follower=user, following=second_user)
    post = Post.objects.create(author=second_user, text="popular")
    Like.objects.create(post=post, user=user)
    Like.objects.create(post=post, user=second_user)

    response = auth_client.get("/backend/post/")

    assert response.data["results"][0]["likes_count"] == 2


@pytest.mark.django_db
def test_feed_ordering_by_likes_count(user, second_user, auth_client):
    Follow.objects.create(follower=user, following=second_user)
    unpopular = Post.objects.create(author=second_user, text="a")
    popular = Post.objects.create(author=second_user, text="b")
    Like.objects.create(post=popular, user=user)

    response = auth_client.get("/backend/post/?ordering=-likes_count")

    ids = [p["id"] for p in response.data["results"]]
    assert ids == [popular.id, unpopular.id]


@pytest.mark.django_db
def test_feed_search_by_text(user, second_user, auth_client):
    Follow.objects.create(follower=user, following=second_user)
    match = Post.objects.create(author=second_user, text="django tips")
    Post.objects.create(author=second_user, text="cooking")

    response = auth_client.get("/backend/post/?search=django")

    ids = [p["id"] for p in response.data["results"]]
    assert ids == [match.id]


@pytest.mark.django_db
def test_page_size_is_capped(user, second_user, auth_client):
    Follow.objects.create(follower=user, following=second_user)
    Post.objects.bulk_create([Post(author=second_user, text=str(i)) for i in range(35)])

    response = auth_client.get("/backend/post/?page_size=100")

    assert response.data["count"] == 35
    assert len(response.data["results"]) == 30


@pytest.mark.django_db
def test_post_detail_contains_user_state(user, second_user, auth_client):
    post = Post.objects.create(author=second_user, text="state")
    Like.objects.create(post=post, user=user)
    Like.objects.create(post=post, user=second_user)
    Comment.objects.create(post=post, user=user, text="c")
    favorite = Favorite.objects.create(post=post, user=user)

    response = auth_client.get(f"/backend/post/{post.id}/")

    assert response.data["likes_count"] == 2
    assert response.data["comments_count"] == 1
    assert response.data["is_liked"] is True
    assert response.data["favorite_id"] == favorite.id


@pytest.mark.django_db
def test_post_not_liked_by_current_user(user, second_user, second_auth_client):
    post = Post.objects.create(author=user, text="state")
    Like.objects.create(post=post, user=user)

    response = second_auth_client.get(f"/backend/post/{post.id}/")

    assert response.data["is_liked"] is False
    assert response.data["favorite_id"] is None


@pytest.mark.django_db
def test_posts_filtered_by_author_without_following(user, second_user, auth_client):
    own = Post.objects.create(author=user, text="mine")
    Post.objects.create(author=second_user, text="theirs")

    response = auth_client.get(f"/backend/post/?author={user.id}")

    assert [p["id"] for p in response.data["results"]] == [own.id]


@pytest.mark.django_db
def test_posts_invalid_author_filter_returns_400(auth_client):
    response = auth_client.get("/backend/post/?author=abc")

    assert response.status_code == 400
