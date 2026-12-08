import pytest
from rest_framework.test import APIClient

from .models import Comment, Post


@pytest.fixture
def post(user):
    return Post.objects.create(author=user, text="post")


@pytest.mark.django_db
def test_author_can_update_own_comment(post, user, auth_client):
    comment = Comment.objects.create(post=post, user=user, text="old")

    response = auth_client.patch(
        f"/backend/comment/{comment.id}/", {"text": "new"}, format="json"
    )

    assert response.status_code == 200
    comment.refresh_from_db()
    assert comment.text == "new"


@pytest.mark.django_db
def test_comment_cannot_be_moved_to_another_post(post, user, auth_client):
    comment = Comment.objects.create(post=post, user=user, text="here")
    other_post = Post.objects.create(author=user, text="other")

    response = auth_client.patch(
        f"/backend/comment/{comment.id}/",
        {"text": "edited", "post": other_post.id},
        format="json",
    )

    assert response.status_code == 200
    comment.refresh_from_db()
    assert comment.post_id == post.id
    assert comment.text == "edited"


@pytest.mark.django_db
def test_foreign_user_cannot_update_comment(post, user, second_auth_client):
    comment = Comment.objects.create(post=post, user=user, text="mine")

    response = second_auth_client.patch(
        f"/backend/comment/{comment.id}/", {"text": "hacked"}, format="json"
    )

    assert response.status_code == 403
    comment.refresh_from_db()
    assert comment.text == "mine"


@pytest.mark.django_db
def test_nested_list_contains_only_that_posts_comments(post, user, auth_client):
    other_post = Post.objects.create(author=user, text="other")
    own = Comment.objects.create(post=post, user=user, text="here")
    Comment.objects.create(post=other_post, user=user, text="elsewhere")

    response = auth_client.get(f"/backend/post/{post.id}/comments/")

    assert [c["id"] for c in response.data] == [own.id]


@pytest.mark.django_db
def test_comments_are_oldest_first(post, user, second_user, auth_client):
    first = Comment.objects.create(post=post, user=second_user, text="first")
    second = Comment.objects.create(post=post, user=user, text="second")

    response = auth_client.get(f"/backend/post/{post.id}/comments/")

    assert [c["id"] for c in response.data] == [first.id, second.id]


@pytest.mark.django_db
def test_comments_require_authentication(post):
    assert APIClient().get(f"/backend/post/{post.id}/comments/").status_code == 401


@pytest.mark.django_db
def test_create_nested_comment_sets_current_user(user, second_user, second_auth_client):
    post = Post.objects.create(author=user, text="post")

    response = second_auth_client.post(
        f"/backend/post/{post.id}/comments/",
        {"text": "nice", "post": post.id},
        format="json",
    )

    assert response.status_code == 201
    assert response.data["user"] == second_user.id

    list_response = second_auth_client.get(f"/backend/post/{post.id}/comments/")
    assert [c["id"] for c in list_response.data] == [response.data["id"]]


@pytest.mark.django_db
def test_delete_foreign_comment_is_forbidden(user, second_user, second_auth_client):
    post = Post.objects.create(author=user, text="post")
    comment = Comment.objects.create(post=post, user=user, text="mine")

    response = second_auth_client.delete(f"/backend/comment/{comment.id}/")

    assert response.status_code == 403
    assert Comment.objects.filter(id=comment.id).exists()


@pytest.mark.django_db
def test_comments_filter_by_post(user, auth_client):
    post_a = Post.objects.create(author=user, text="a")
    post_b = Post.objects.create(author=user, text="b")
    comment_a = Comment.objects.create(post=post_a, user=user, text="on a")
    Comment.objects.create(post=post_b, user=user, text="on b")

    response = auth_client.get(f"/backend/comment/?post={post_a.id}")

    assert [c["id"] for c in response.data] == [comment_a.id]


@pytest.mark.django_db
def test_nested_comment_uses_post_from_url(user, auth_client):
    url_post = Post.objects.create(author=user, text="url")
    other_post = Post.objects.create(author=user, text="other")

    response = auth_client.post(
        f"/backend/post/{url_post.id}/comments/",
        {"text": "hi", "post": other_post.id},
        format="json",
    )

    assert response.status_code == 201
    assert response.data["post"] == url_post.id
    assert not Comment.objects.filter(post=other_post).exists()


@pytest.mark.django_db
def test_nested_comment_without_post_in_body(user, auth_client):
    post = Post.objects.create(author=user, text="post")

    response = auth_client.post(
        f"/backend/post/{post.id}/comments/", {"text": "hi"}, format="json"
    )

    assert response.status_code == 201
    assert response.data["post"] == post.id


@pytest.mark.django_db
def test_nested_comment_on_nonexistent_post_returns_404(auth_client):
    response = auth_client.post(
        "/backend/post/999999/comments/", {"text": "hi"}, format="json"
    )

    assert response.status_code == 404


@pytest.mark.django_db
def test_comment_without_post_returns_400(auth_client):
    response = auth_client.post("/backend/comment/", {"text": "hi"}, format="json")

    assert response.status_code == 400
    assert "post" in response.data


@pytest.mark.django_db
def test_comment_contains_author(user, auth_client):
    post = Post.objects.create(author=user, text="post")
    Comment.objects.create(post=post, user=user, text="c")

    response = auth_client.get(f"/backend/post/{post.id}/comments/")

    assert response.data[0]["author"]["username"] == user.username
