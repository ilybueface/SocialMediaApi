import pytest
from .models import Comment, Notification, Post

URL = "/backend/notification/"


@pytest.fixture
def post(user):
    return Post.objects.create(author=user, text="hello")


@pytest.mark.django_db
def test_notifications_require_auth(client):
    assert client.get(URL).status_code == 401


@pytest.mark.django_db
def test_like_notifies_post_author(post, user, second_user, second_auth_client):
    response = second_auth_client.post(f"/backend/post/{post.pk}/like/")
    assert response.status_code == 201

    notification = Notification.objects.get()
    assert notification.recipient == user
    assert notification.actor == second_user
    assert notification.verb == Notification.LIKE
    assert notification.post == post
    assert notification.is_read is False


@pytest.mark.django_db
def test_repeated_like_does_not_duplicate(post, second_auth_client):
    second_auth_client.post(f"/backend/post/{post.pk}/like/")
    second_auth_client.post(f"/backend/post/{post.pk}/like/")
    assert Notification.objects.count() == 1


@pytest.mark.django_db
def test_unlike_removes_notification(post, second_auth_client):
    second_auth_client.post(f"/backend/post/{post.pk}/like/")
    response = second_auth_client.delete(f"/backend/post/{post.pk}/unlike/")
    assert response.status_code == 204
    assert not Notification.objects.exists()


@pytest.mark.django_db
def test_own_actions_do_not_notify(post, user, auth_client):
    auth_client.post(f"/backend/post/{post.pk}/like/")
    auth_client.post(
        f"/backend/post/{post.pk}/comments/", {"text": "me"}, format="json"
    )
    assert not Notification.objects.exists()


@pytest.mark.django_db
@pytest.mark.parametrize("nested", [True, False])
def test_comment_notifies_post_author(post, user, second_auth_client, nested):
    if nested:
        response = second_auth_client.post(
            f"/backend/post/{post.pk}/comments/", {"text": "nice"}, format="json"
        )
    else:
        response = second_auth_client.post(
            "/backend/comment/", {"text": "nice", "post": post.pk}, format="json"
        )
    assert response.status_code == 201

    notification = Notification.objects.get()
    assert notification.recipient == user
    assert notification.verb == Notification.COMMENT
    assert notification.comment_id == response.data["id"]
    assert notification.post == post


@pytest.mark.django_db
def test_deleting_comment_removes_notification(post, second_auth_client):
    response = second_auth_client.post(
        f"/backend/post/{post.pk}/comments/", {"text": "nice"}, format="json"
    )
    Comment.objects.get(pk=response.data["id"]).delete()
    assert not Notification.objects.exists()


@pytest.mark.django_db
def test_follow_and_unfollow(user, second_user, second_auth_client):
    response = second_auth_client.post(f"/backend/user/{user.pk}/follow/")
    assert response.status_code == 201

    notification = Notification.objects.get()
    assert notification.recipient == user
    assert notification.actor == second_user
    assert notification.verb == Notification.FOLLOW
    assert notification.post is None

    second_auth_client.delete(f"/backend/user/{user.pk}/unfollow/")
    assert not Notification.objects.exists()


@pytest.mark.django_db
def test_list_shows_only_own_notifications(
    post, user, second_user, auth_client, second_auth_client
):
    second_auth_client.post(f"/backend/post/{post.pk}/like/")
    second_auth_client.post(f"/backend/user/{user.pk}/follow/")
    auth_client.post(f"/backend/user/{second_user.pk}/follow/")

    response = auth_client.get(URL)
    assert response.status_code == 200
    assert response.data["count"] == 2
    # Newest first.
    assert [n["verb"] for n in response.data["results"]] == ["follow", "like"]
    like = response.data["results"][1]
    assert like["actor"]["username"] == second_user.username
    assert like["post"]["id"] == post.pk

    response = second_auth_client.get(URL)
    assert response.data["count"] == 1


@pytest.mark.django_db
def test_cannot_touch_someone_elses_notification(post, auth_client, second_auth_client):
    second_auth_client.post(f"/backend/post/{post.pk}/like/")
    notification = Notification.objects.get()

    assert second_auth_client.get(f"{URL}{notification.pk}/").status_code == 404
    response = second_auth_client.post(f"{URL}{notification.pk}/read/")
    assert response.status_code == 404
    assert second_auth_client.delete(f"{URL}{notification.pk}/").status_code == 404
    notification.refresh_from_db()
    assert notification.is_read is False


@pytest.mark.django_db
def test_unread_count_and_mark_read(post, user, auth_client, second_auth_client):
    second_auth_client.post(f"/backend/post/{post.pk}/like/")
    second_auth_client.post(f"/backend/user/{user.pk}/follow/")

    response = auth_client.get(f"{URL}unread_count/")
    assert response.data == {"unread_count": 2}

    notification = Notification.objects.filter(verb=Notification.LIKE).get()
    response = auth_client.post(f"{URL}{notification.pk}/read/")
    assert response.status_code == 200
    assert response.data["is_read"] is True
    assert auth_client.get(f"{URL}unread_count/").data == {"unread_count": 1}

    response = auth_client.get(URL, {"is_read": "false"})
    assert response.data["count"] == 1

    response = auth_client.post(f"{URL}read_all/")
    assert response.data == {"marked_read": 1}
    assert auth_client.get(f"{URL}unread_count/").data == {"unread_count": 0}


@pytest.mark.django_db
def test_delete_notification(post, auth_client, second_auth_client):
    second_auth_client.post(f"/backend/post/{post.pk}/like/")
    notification = Notification.objects.get()

    response = auth_client.delete(f"{URL}{notification.pk}/")
    assert response.status_code == 204
    assert not Notification.objects.exists()
