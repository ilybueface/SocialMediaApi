"""Periodic maintenance tasks, scheduled by Celery beat (CELERY_BEAT_SCHEDULE)."""

from datetime import timedelta

from celery import shared_task
from django.utils import timezone
from rest_framework_simplejwt.token_blacklist.models import OutstandingToken

from .models import Story

STORY_LIFETIME = timedelta(hours=24)


@shared_task
def delete_expired_stories():
    """Delete stories older than 24 hours together with their image files.

    The API already hides them, so without this the rows and the uploaded
    images would pile up in the database and on the media volume forever.
    """
    expired = Story.objects.filter(created_at__lt=timezone.now() - STORY_LIFETIME)
    for story in expired.exclude(image="").exclude(image__isnull=True).iterator():
        story.image.delete(save=False)
    deleted, _ = expired.delete()
    return deleted


@shared_task
def flush_expired_tokens():
    """Remove expired refresh tokens from the blacklist tables.

    Every refresh rotates the token and blacklists the old one, so these
    tables grow with each refresh. An expired token is rejected anyway,
    so its record is no longer needed (same as `manage.py flushexpiredtokens`).
    """
    deleted, _ = OutstandingToken.objects.filter(
        expires_at__lte=timezone.now()
    ).delete()
    return deleted
