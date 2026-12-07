import pytest
from .models import CustomUser, Post, Follow, Story, Like, Comment, Favorite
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
def test_unlike_without_like_returns_404(user, auth_client):
    post = Post.objects.create(author=user, text="no likes")

    response = auth_client.delete(f"/backend/post/{post.id}/unlike/")

    assert response.status_code == 404


@pytest.mark.django_db
def test_story_view_counted_once(user, second_user, second_auth_client):
    story = Story.objects.create(author=user, text="story")
    url = f"/backend/story/{story.id}/story_view/"

    assert second_auth_client.post(url).status_code == 201
    assert second_auth_client.post(url).status_code == 400

    response = second_auth_client.get(f"/backend/story/{story.id}/")
    assert response.data["view_count"] == 1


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
def test_foreign_user_cannot_delete_story(user, second_auth_client):
    story = Story.objects.create(author=user, text="mine")

    response = second_auth_client.delete(f"/backend/story/{story.id}/")

    assert response.status_code == 403
    assert Story.objects.filter(id=story.id).exists()


@pytest.mark.django_db
def test_view_expired_story_returns_404(user, second_auth_client):
    story = Story.objects.create(author=user, text="old")
    Story.objects.filter(id=story.id).update(
        created_at=timezone.now() - timedelta(hours=25)
    )

    response = second_auth_client.post(f"/backend/story/{story.id}/story_view/")

    assert response.status_code == 404


@pytest.mark.django_db
def test_comments_filter_by_post(user, auth_client):
    post_a = Post.objects.create(author=user, text="a")
    post_b = Post.objects.create(author=user, text="b")
    comment_a = Comment.objects.create(post=post_a, user=user, text="on a")
    Comment.objects.create(post=post_b, user=user, text="on b")

    response = auth_client.get(f"/backend/comment/?post={post_a.id}")

    assert [c["id"] for c in response.data] == [comment_a.id]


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


@pytest.mark.django_db
def test_comment_contains_author(user, auth_client):
    post = Post.objects.create(author=user, text="post")
    Comment.objects.create(post=post, user=user, text="c")

    response = auth_client.get(f"/backend/post/{post.id}/comments/")

    assert response.data[0]["author"]["username"] == user.username


@pytest.mark.django_db
def test_story_contains_is_viewed(user, second_user, second_auth_client):
    story = Story.objects.create(author=user, text="s")

    before = second_auth_client.get("/backend/story/").data[0]["is_viewed"]
    second_auth_client.post(f"/backend/story/{story.id}/story_view/")
    after = second_auth_client.get("/backend/story/").data[0]["is_viewed"]

    assert before is False
    assert after is True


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
