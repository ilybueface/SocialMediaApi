from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from .models import CustomUser, Story, StoryView

URL = "/backend/story/"


@pytest.mark.django_db
def test_story_list_requires_authentication(user):
    Story.objects.create(author=user, text="story")

    assert APIClient().get(URL).status_code == 401


@pytest.mark.django_db
def test_story_view_requires_authentication(user):
    story = Story.objects.create(author=user, text="story")

    response = APIClient().post(f"{URL}{story.id}/story_view/")

    assert response.status_code == 401
    assert not StoryView.objects.exists()


@pytest.mark.django_db
def test_author_can_delete_own_story(user, auth_client):
    story = Story.objects.create(author=user, text="mine")

    response = auth_client.delete(f"{URL}{story.id}/")

    assert response.status_code == 204
    assert not Story.objects.filter(id=story.id).exists()


@pytest.mark.django_db
def test_foreign_user_cannot_update_story(user, second_auth_client):
    story = Story.objects.create(author=user, text="mine")

    response = second_auth_client.patch(
        f"{URL}{story.id}/", {"text": "hacked"}, format="json"
    )

    assert response.status_code == 403
    story.refresh_from_db()
    assert story.text == "mine"


@pytest.mark.django_db
def test_stories_are_newest_first(user, auth_client):
    first = Story.objects.create(author=user, text="first")
    second = Story.objects.create(author=user, text="second")

    response = auth_client.get(URL)

    assert [s["id"] for s in response.data] == [second.id, first.id]


@pytest.mark.django_db
def test_view_count_counts_distinct_viewers(user, second_user, second_auth_client):
    story = Story.objects.create(author=user, text="story")
    third = CustomUser.objects.create_user(username="third", password="test1234")
    third_client = APIClient()
    third_client.credentials(
        HTTP_AUTHORIZATION=f"Bearer {RefreshToken.for_user(third).access_token}"
    )

    second_auth_client.post(f"{URL}{story.id}/story_view/")
    third_client.post(f"{URL}{story.id}/story_view/")

    response = second_auth_client.get(URL)

    assert response.data[0]["view_count"] == 2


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
def test_story_view_counted_once(user, second_user, second_auth_client):
    story = Story.objects.create(author=user, text="story")
    url = f"/backend/story/{story.id}/story_view/"

    assert second_auth_client.post(url).status_code == 201
    assert second_auth_client.post(url).status_code == 400

    response = second_auth_client.get(f"/backend/story/{story.id}/")
    assert response.data["view_count"] == 1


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
def test_story_contains_is_viewed(user, second_user, second_auth_client):
    story = Story.objects.create(author=user, text="s")

    before = second_auth_client.get("/backend/story/").data[0]["is_viewed"]
    second_auth_client.post(f"/backend/story/{story.id}/story_view/")
    after = second_auth_client.get("/backend/story/").data[0]["is_viewed"]

    assert before is False
    assert after is True
