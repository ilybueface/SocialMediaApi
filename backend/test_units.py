"""Unit tests for permissions, throttling, pagination, tasks and model constraints."""

from datetime import timedelta
from types import SimpleNamespace

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.request import Request
from rest_framework.test import APIRequestFactory
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.token_blacklist.models import (
    BlacklistedToken,
    OutstandingToken,
)
from rest_framework_simplejwt.tokens import RefreshToken

from . import tasks
from .models import Favorite, Follow, Like, Post, StoryView, Story
from .pagination import CustomPagination
from .permissions import IsAuthorOrReadOnly, IsAuthorOrUser, IsSelfOrReadOnly
from .views import PostViewSet

factory = APIRequestFactory()
OWNER = object()
STRANGER = object()


def request(method, user):
    return SimpleNamespace(method=method, user=user)


# --- permissions ---------------------------------------------------------


@pytest.mark.parametrize(
    "permission", [IsAuthorOrReadOnly(), IsAuthorOrUser(), IsSelfOrReadOnly()]
)
def test_permissions_allow_safe_methods_for_anyone(permission):
    obj = SimpleNamespace(author=OWNER, user=OWNER)
    assert permission.has_object_permission(request("GET", STRANGER), None, obj)


def test_is_author_or_read_only_checks_author():
    obj = SimpleNamespace(author=OWNER)
    permission = IsAuthorOrReadOnly()
    assert permission.has_object_permission(request("PATCH", OWNER), None, obj)
    assert not permission.has_object_permission(request("PATCH", STRANGER), None, obj)


def test_is_author_or_user_falls_back_to_user_field():
    obj = SimpleNamespace(user=OWNER)
    permission = IsAuthorOrUser()
    assert permission.has_object_permission(request("DELETE", OWNER), None, obj)
    assert not permission.has_object_permission(request("DELETE", STRANGER), None, obj)


def test_is_author_or_user_denies_ownerless_objects():
    obj = SimpleNamespace()
    assert not IsAuthorOrUser().has_object_permission(
        request("DELETE", STRANGER), None, obj
    )


def test_is_self_or_read_only_compares_the_object_itself():
    permission = IsSelfOrReadOnly()
    assert permission.has_object_permission(request("PUT", OWNER), None, OWNER)
    assert not permission.has_object_permission(request("PUT", STRANGER), None, OWNER)


# --- throttling ----------------------------------------------------------


def make_view(action):
    view = PostViewSet()
    view.action = action
    return view


def test_mapped_action_gets_scoped_throttle():
    view = make_view("like")
    throttles = view.get_throttles()
    assert any(isinstance(t, ScopedRateThrottle) for t in throttles)
    assert view.throttle_scope == "likes"


def test_unmapped_action_has_no_scoped_throttle():
    view = make_view("list")
    throttles = view.get_throttles()
    assert not any(isinstance(t, ScopedRateThrottle) for t in throttles)


# --- pagination ----------------------------------------------------------


def paginate(query=""):
    paginator = CustomPagination()
    drf_request = Request(factory.get(f"/{query}"))
    return paginator.paginate_queryset(list(range(50)), drf_request)


def test_pagination_default_page_size():
    assert paginate() == list(range(15))


def test_pagination_second_page():
    assert paginate("?page=2&page_size=10") == list(range(10, 20))


# --- tasks ---------------------------------------------------------------


@pytest.mark.django_db
def test_delete_expired_stories_removes_old_stories_and_images(
    user, tmp_path, settings
):
    settings.MEDIA_ROOT = tmp_path
    old = Story.objects.create(
        author=user, image=SimpleUploadedFile("old.gif", b"GIF89a", "image/gif")
    )
    Story.objects.filter(id=old.id).update(
        created_at=timezone.now() - timedelta(hours=25)
    )
    fresh = Story.objects.create(author=user, text="fresh")
    image_path = tmp_path / old.image.name
    assert image_path.exists()

    assert tasks.delete_expired_stories() == 1

    assert list(Story.objects.values_list("id", flat=True)) == [fresh.id]
    assert not image_path.exists()


@pytest.mark.django_db
def test_flush_expired_tokens_keeps_live_tokens(user):
    expired = RefreshToken.for_user(user)
    live = RefreshToken.for_user(user)
    OutstandingToken.objects.filter(jti=expired["jti"]).update(
        expires_at=timezone.now() - timedelta(seconds=1)
    )
    expired.blacklist()

    assert tasks.flush_expired_tokens() == 2  # the token and its blacklist row

    assert list(OutstandingToken.objects.values_list("jti", flat=True)) == [live["jti"]]
    assert not BlacklistedToken.objects.exists()


def test_beat_schedules_maintenance_tasks():
    from django.conf import settings

    tasks_scheduled = {e["task"] for e in settings.CELERY_BEAT_SCHEDULE.values()}
    assert tasks_scheduled == {
        "backend.tasks.delete_expired_stories",
        "backend.tasks.flush_expired_tokens",
    }


# --- model constraints ---------------------------------------------------


def assert_duplicate_rejected(model, **fields):
    model.objects.create(**fields)
    with pytest.raises(IntegrityError), transaction.atomic():
        model.objects.create(**fields)


@pytest.mark.django_db
def test_like_is_unique_per_user_and_post(user):
    post = Post.objects.create(author=user)
    assert_duplicate_rejected(Like, post=post, user=user)


@pytest.mark.django_db
def test_follow_is_unique_per_pair(user, second_user):
    assert_duplicate_rejected(Follow, follower=user, following=second_user)


@pytest.mark.django_db
def test_favorite_is_unique_per_user_and_post(user):
    post = Post.objects.create(author=user)
    assert_duplicate_rejected(Favorite, post=post, user=user)


@pytest.mark.django_db
def test_story_view_is_unique_per_user_and_story(user):
    story = Story.objects.create(author=user)
    assert_duplicate_rejected(StoryView, story=story, user=user)
