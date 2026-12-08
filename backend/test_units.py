"""Unit tests for permissions, throttling, pagination, tasks and model constraints."""

from types import SimpleNamespace

import pytest
from django.db import IntegrityError, transaction
from rest_framework.request import Request
from rest_framework.test import APIRequestFactory
from rest_framework.throttling import ScopedRateThrottle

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


def test_send_user_notification_prints_message(monkeypatch, capsys):
    monkeypatch.setattr(tasks.time, "sleep", lambda _: None)

    tasks.send_user_notification(7, "hello")

    assert capsys.readouterr().out == "Notifications for 7 - hello was sent\n"


def test_send_user_notification_retries_on_network_errors():
    task = tasks.send_user_notification
    assert set(task.autoretry_for) == {
        tasks.ConnectionError,
        tasks.Timeout,
    }
    assert task.max_retries == 20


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
