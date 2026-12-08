import pytest
from rest_framework.test import APIClient

from .models import Comment, Favorite, Like, Post

URL = "/backend/favorite/"


@pytest.fixture
def post(second_user):
    return Post.objects.create(author=second_user, text="save me")


@pytest.mark.django_db
def test_removing_favorite_clears_post_state(post, user, auth_client):
    favorite = Favorite.objects.create(user=user, post=post)

    response = auth_client.delete(f"{URL}{favorite.id}/")

    assert response.status_code == 204
    assert not Favorite.objects.exists()
    assert auth_client.get(f"/backend/post/{post.id}/").data["favorite_id"] is None


@pytest.mark.django_db
def test_cannot_delete_someone_elses_favorite(post, second_user, auth_client):
    favorite = Favorite.objects.create(user=second_user, post=post)

    response = auth_client.delete(f"{URL}{favorite.id}/")

    assert response.status_code == 404
    assert Favorite.objects.filter(id=favorite.id).exists()


@pytest.mark.django_db
def test_favorites_require_authentication():
    assert APIClient().get(URL).status_code == 401


@pytest.mark.django_db
def test_create_favorite_sets_current_user(user, second_user, auth_client):
    post = Post.objects.create(author=second_user, text="save me")

    response = auth_client.post(
        "/backend/favorite/", {"post_id": post.id}, format="json"
    )

    assert response.status_code == 201
    assert response.data["post"]["id"] == post.id
    assert Favorite.objects.filter(user=user, post=post).exists()


@pytest.mark.django_db
def test_favorites_list_contains_only_own(user, second_user, auth_client):
    post = Post.objects.create(author=user, text="post")
    own = Favorite.objects.create(user=user, post=post)
    Favorite.objects.create(user=second_user, post=post)

    response = auth_client.get("/backend/favorite/")

    assert [f["id"] for f in response.data] == [own.id]


@pytest.mark.django_db
def test_double_favorite_returns_400(user, auth_client):
    post = Post.objects.create(author=user, text="fav")
    url = "/backend/favorite/"

    assert auth_client.post(url, {"post_id": post.id}, format="json").status_code == 201
    assert auth_client.post(url, {"post_id": post.id}, format="json").status_code == 400
    assert Favorite.objects.filter(user=user, post=post).count() == 1


@pytest.mark.django_db
def test_favorite_nonexistent_post_returns_400(auth_client):
    response = auth_client.post(
        "/backend/favorite/", {"post_id": 999999}, format="json"
    )

    assert response.status_code == 400


@pytest.mark.django_db
def test_favorites_contain_post_state(user, second_user, auth_client):
    post = Post.objects.create(author=second_user, text="saved")
    Like.objects.create(post=post, user=user)
    Comment.objects.create(post=post, user=second_user, text="c")
    favorite = Favorite.objects.create(user=user, post=post)

    response = auth_client.get("/backend/favorite/")

    saved = response.data[0]["post"]
    assert saved["likes_count"] == 1
    assert saved["comments_count"] == 1
    assert saved["is_liked"] is True
    assert saved["favorite_id"] == favorite.id
