import pytest
from rest_framework.test import APIClient

from .models import CustomUser, Follow

URL = "/backend/user/"


@pytest.mark.django_db
def test_register_with_taken_username_fails(user):
    response = APIClient().post(
        URL, {"username": user.username, "password": "Str0ng-pass!"}, format="json"
    )

    assert response.status_code == 400
    assert "username" in response.data
    assert CustomUser.objects.filter(username=user.username).count() == 1


@pytest.mark.django_db
def test_user_list_requires_authentication(user):
    assert APIClient().get(URL).status_code == 401


@pytest.mark.django_db
def test_user_can_delete_own_account(user, auth_client):
    response = auth_client.delete(f"{URL}{user.id}/")

    assert response.status_code == 204
    assert not CustomUser.objects.filter(id=user.id).exists()


@pytest.mark.django_db
def test_foreign_user_cannot_delete_account(user, second_auth_client):
    response = second_auth_client.delete(f"{URL}{user.id}/")

    assert response.status_code == 403
    assert CustomUser.objects.filter(id=user.id).exists()


@pytest.mark.django_db
def test_profile_update_without_password_keeps_password(user, auth_client):
    response = auth_client.patch(f"{URL}{user.id}/", {"bio": "hi"}, format="json")

    assert response.status_code == 200
    user.refresh_from_db()
    assert user.bio == "hi"
    assert user.check_password("test1234")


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
def test_follow_user_creates_follow(user, second_user, auth_client):
    response = auth_client.post(f"/backend/user/{second_user.id}/follow/")

    assert response.status_code == 201
    assert Follow.objects.filter(follower=user, following=second_user).exists()


@pytest.mark.django_db
def test_follow_self_is_forbidden(user, auth_client):
    response = auth_client.post(f"/backend/user/{user.id}/follow/")

    assert response.status_code == 400
    assert not Follow.objects.filter(follower=user, following=user).exists()


@pytest.mark.django_db
def test_double_follow(user, second_user, auth_client):
    url = f"/backend/user/{second_user.id}/follow/"

    assert auth_client.post(url).status_code == 201
    assert auth_client.post(url).status_code == 400
    assert Follow.objects.filter(follower=user, following=second_user).count() == 1


@pytest.mark.django_db
def test_unfollow_removes_follow(user, second_user, auth_client):
    Follow.objects.create(follower=user, following=second_user)

    response = auth_client.delete(f"/backend/user/{second_user.id}/unfollow/")

    assert response.status_code == 204
    assert not Follow.objects.filter(follower=user, following=second_user).exists()


@pytest.mark.django_db
def test_unfollow_without_follow_returns_404(second_user, auth_client):
    response = auth_client.delete(f"/backend/user/{second_user.id}/unfollow/")

    assert response.status_code == 404


@pytest.mark.django_db
def test_user_can_edit_only_own_profile(user, second_user, auth_client):
    own = auth_client.patch(
        f"/backend/user/{user.id}/", {"bio": "my bio"}, format="json"
    )
    foreign = auth_client.patch(
        f"/backend/user/{second_user.id}/", {"bio": "hacked"}, format="json"
    )

    assert own.status_code == 200
    assert foreign.status_code == 403

    user.refresh_from_db()
    second_user.refresh_from_db()
    assert user.bio == "my bio"
    assert second_user.bio == ""


@pytest.mark.django_db
def test_follow_nonexistent_user_returns_404(auth_client):
    response = auth_client.post("/backend/user/999999/follow/")

    assert response.status_code == 404


@pytest.mark.django_db
def test_user_detail_contains_following_count(user, second_user, auth_client):
    Follow.objects.create(follower=user, following=second_user)

    response = auth_client.get(f"/backend/user/{user.id}/")

    assert response.data["following_count"] == 1
    assert response.data["followers_count"] == 0


@pytest.mark.django_db
def test_register_user_can_obtain_token():
    client = APIClient()

    response = client.post(
        "/backend/user/",
        {"username": "newbie", "password": "Str0ngPass!word"},
        format="json",
    )

    assert response.status_code == 201
    assert "password" not in response.data
    assert CustomUser.objects.get(username="newbie").check_password("Str0ngPass!word")

    token_response = client.post(
        "/api/token/", {"username": "newbie", "password": "Str0ngPass!word"}
    )
    assert token_response.status_code == 200


@pytest.mark.django_db
def test_register_without_password_fails():
    response = APIClient().post("/backend/user/", {"username": "nopass"}, format="json")

    assert response.status_code == 400
    assert "password" in response.data
    assert not CustomUser.objects.filter(username="nopass").exists()


@pytest.mark.django_db
def test_register_with_weak_password_fails():
    response = APIClient().post(
        "/backend/user/", {"username": "weak", "password": "123"}, format="json"
    )

    assert response.status_code == 400
    assert not CustomUser.objects.filter(username="weak").exists()


@pytest.mark.django_db
def test_update_own_password(user, auth_client):
    response = auth_client.patch(
        f"/backend/user/{user.id}/",
        {"password": "An0therStr0ng!pass"},
        format="json",
    )

    assert response.status_code == 200
    user.refresh_from_db()
    assert user.check_password("An0therStr0ng!pass")


@pytest.mark.django_db
def test_me_returns_current_user(user, second_user, auth_client):
    Follow.objects.create(follower=second_user, following=user)

    response = auth_client.get("/backend/user/me/")

    assert response.status_code == 200
    assert response.data["id"] == user.id
    assert response.data["followers_count"] == 1


@pytest.mark.django_db
def test_me_requires_authentication():
    response = APIClient().get("/backend/user/me/")

    assert response.status_code == 401


@pytest.mark.django_db
def test_user_detail_contains_is_followed(user, second_user, auth_client):
    Follow.objects.create(follower=user, following=second_user)

    followed = auth_client.get(f"/backend/user/{second_user.id}/")
    own = auth_client.get(f"/backend/user/{user.id}/")

    assert followed.data["is_followed"] is True
    assert own.data["is_followed"] is False


@pytest.mark.django_db
def test_follow_counts_are_not_multiplied(user, second_user, auth_client):
    third = CustomUser.objects.create_user(username="third", password="x")
    Follow.objects.create(follower=user, following=second_user)
    Follow.objects.create(follower=user, following=third)
    Follow.objects.create(follower=second_user, following=user)
    Follow.objects.create(follower=third, following=user)

    response = auth_client.get(f"/backend/user/{user.id}/")

    assert response.data["followers_count"] == 2
    assert response.data["following_count"] == 2


@pytest.mark.django_db
def test_user_search(user, second_user, auth_client):
    response = auth_client.get("/backend/user/?search=test_te")

    assert [u["id"] for u in response.data] == [second_user.id]
