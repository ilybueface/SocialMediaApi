from .models import (
    CustomUser,
    Like,
    Post,
    Follow,
    Comment,
    Story,
    StoryView,
    Favorite,
    Notification,
)
from .serializers import (
    CustomSerializers,
    PostSerializers,
    CommentSerializers,
    StorySerializers,
    FavoriteSerializers,
    NotificationSerializers,
    UnreadCountSerializers,
    MarkedReadSerializers,
)
from .pagination import CustomPagination
from rest_framework.permissions import IsAuthenticated, AllowAny
from .permissions import IsAuthorOrUser, IsSelfOrReadOnly
from django.db import transaction
from django.db.models import Count, Exists, OuterRef, Prefetch, Subquery
from rest_framework.decorators import action
from rest_framework import mixins, viewsets
from rest_framework.response import Response
from rest_framework import status
from rest_framework.exceptions import ValidationError
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.utils import extend_schema, OpenApiResponse
from datetime import timedelta
from .tasks import send_user_notification
from .throttles import ActionScopedThrottleMixin
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.views import (
    TokenBlacklistView,
    TokenObtainPairView,
    TokenRefreshView,
)


class ThrottledTokenObtainPairView(TokenObtainPairView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"


class ThrottledTokenRefreshView(TokenRefreshView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "token_refresh"


class ThrottledTokenBlacklistView(TokenBlacklistView):
    """Logout: revokes the given refresh token."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "token_refresh"


def notify(recipient, actor, verb, **targets):
    """Record that `actor` did `verb` to something of `recipient`'s."""
    if recipient.pk == actor.pk:
        return None
    return Notification.objects.create(
        recipient=recipient, actor=actor, verb=verb, **targets
    )


def annotated_posts(user):
    return Post.objects.select_related("author").annotate(
        likes_count=Count("like", distinct=True),
        comments_count=Count("comment", distinct=True),
        is_liked=Exists(Like.objects.filter(post=OuterRef("pk"), user=user)),
        favorite_id=Subquery(
            Favorite.objects.filter(post=OuterRef("pk"), user=user).values("id")[:1]
        ),
    )


class PostViewSet(ActionScopedThrottleMixin, viewsets.ModelViewSet):
    queryset = Post.objects.all().select_related("author")
    throttle_scopes = {"create": "posts", "like": "likes", "unlike": "likes"}
    serializer_class = PostSerializers
    pagination_class = CustomPagination
    ordering_fields = ["posted_time", "likes_count"]
    search_fields = ["text", "author__username"]
    permission_classes = []

    @extend_schema(
        request=None,
        responses={
            201: OpenApiResponse(response=str, description="Like successfully added"),
            400: OpenApiResponse(
                response=str, description="User has already liked this post"
            ),
        },
    )
    @action(detail=True, methods=["post"])
    def like(self, request, pk=None):
        post = self.get_object()
        user = request.user
        with transaction.atomic():
            like, created = Like.objects.get_or_create(post=post, user=user)
            if created:
                notify(post.author, user, Notification.LIKE, post=post, like=like)
        if not created:
            return Response(
                "You have already liked this post", status=status.HTTP_400_BAD_REQUEST
            )
        else:
            return Response(
                "Like successfully added",
                status=status.HTTP_201_CREATED,
            )

    @extend_schema(
        request=None,
        responses={
            204: OpenApiResponse(description="Like successfully removed"),
            404: OpenApiResponse(
                description="Like not found (post does not exist or user has not liked it)"
            ),
        },
    )
    @action(detail=True, methods=["delete"])
    def unlike(self, request, pk=None):
        post = self.get_object()
        user = request.user
        like = get_object_or_404(Like, post=post, user=user)
        like.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    def perform_create(self, serializer):
        post = serializer.save(author=self.request.user)

        notification_text = (
            f"Your post '{post.text[:10]}...' has been successfully published"
        )

        transaction.on_commit(
            lambda: send_user_notification.apply_async(
                args=[post.author.id, notification_text], countdown=10
            )
        )

    def get_queryset(self):
        if self.action == "like" or self.action == "unlike":
            return Post.objects.select_related("author")
        user = self.request.user
        if not user.is_authenticated:
            return Post.objects.none()
        queryset = annotated_posts(user)
        if self.action == "list":
            author = self.request.query_params.get("author")
            if author is not None:
                if not author.isdigit():
                    raise ValidationError({"author": "Must be a user id."})
                queryset = queryset.filter(author_id=author)
            else:
                following_ids = Follow.objects.filter(follower=user).values_list(
                    "following", flat=True
                )
                queryset = queryset.filter(author__in=following_ids)
            return queryset.order_by("-posted_time", "-id")
        return queryset

    def get_permissions(self):
        if self.action in ["like", "unlike"]:
            return [IsAuthenticated()]
        if self.action == "create":
            return [IsAuthenticated()]
        return [IsAuthenticated(), IsAuthorOrUser()]


class UserViewSet(ActionScopedThrottleMixin, viewsets.ModelViewSet):
    queryset = CustomUser.objects.all()
    throttle_scopes = {
        "create": "register",
        "follow": "follows",
        "unfollow": "follows",
    }
    serializer_class = CustomSerializers
    permission_classes = []
    search_fields = ["username", "first_name", "last_name"]

    @extend_schema(responses=CustomSerializers)
    @action(detail=False, methods=["get"])
    def me(self, request):
        user = self.get_queryset().get(pk=request.user.pk)
        return Response(self.get_serializer(user).data)

    @extend_schema(
        request=None,
        responses={
            201: OpenApiResponse(
                response=str, description="Successfully subscribed to user"
            ),
            400: OpenApiResponse(
                response=str,
                description="Validation error: subscribing to oneself or subscribing again",
            ),
            404: OpenApiResponse(
                description="The user you are trying to follow could not be found"
            ),
        },
    )
    @action(detail=True, methods=["post"])
    def follow(self, request, pk=None):
        following = self.get_object()
        follower = request.user
        if Follow.objects.filter(
            follower=follower,
            following=following,
        ).exists():
            return Response(
                "You are already subscribed to this user",
                status=status.HTTP_400_BAD_REQUEST,
            )
        if following == follower:
            return Response(status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            follow = Follow.objects.create(follower=follower, following=following)
            notify(following, follower, Notification.FOLLOW, follow=follow)
        return Response("Successful", status=status.HTTP_201_CREATED)

    @extend_schema(
        request=None,
        responses={
            204: OpenApiResponse(
                description="Unsubscription successful, response body is empty"
            ),
            404: OpenApiResponse(
                description="User not found OR you were not following them"
            ),
        },
    )
    @action(detail=True, methods=["delete"])
    def unfollow(self, request, pk=None):
        following = self.get_object()
        follower = request.user
        follow = get_object_or_404(
            Follow,
            following=following,
            follower=follower,
        )
        follow.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    def get_queryset(self):
        queryset = CustomUser.objects.annotate(
            followers_count=Count("followers", distinct=True),
            following_count=Count("my_following", distinct=True),
        ).order_by("id")
        user = self.request.user
        if user.is_authenticated:
            queryset = queryset.annotate(
                is_followed=Exists(
                    Follow.objects.filter(follower=user, following=OuterRef("pk"))
                )
            )
        return queryset

    def get_permissions(self):
        if self.action in ["follow", "unfollow", "me"]:
            return [IsAuthenticated()]
        if self.action == "create":
            return [AllowAny()]
        return [IsAuthenticated(), IsSelfOrReadOnly()]


class CommentViewSet(ActionScopedThrottleMixin, viewsets.ModelViewSet):
    queryset = Comment.objects.all().select_related("user")
    throttle_scopes = {"create": "comments"}
    serializer_class = CommentSerializers
    filterset_fields = ["post"]
    permission_classes = [IsAuthenticated, IsAuthorOrUser]

    def get_queryset(self):
        queryset = Comment.objects.select_related("user").order_by("created_at", "id")
        post_pk = self.kwargs.get("post_pk")
        if post_pk:
            return queryset.filter(post=post_pk)
        return queryset

    def perform_create(self, serializer):
        post_pk = self.kwargs.get("post_pk")
        if post_pk:
            post = get_object_or_404(Post.objects.select_related("author"), pk=post_pk)
        elif "post" in serializer.validated_data:
            post = serializer.validated_data["post"]
        else:
            raise ValidationError({"post": "This field is required."})
        with transaction.atomic():
            comment = serializer.save(user=self.request.user, post=post)
            notify(
                post.author,
                self.request.user,
                Notification.COMMENT,
                post=post,
                comment=comment,
            )


class StoryViewSet(ActionScopedThrottleMixin, viewsets.ModelViewSet):
    queryset = Story.objects.all().select_related("author")
    throttle_scopes = {"create": "stories"}
    serializer_class = StorySerializers
    permission_classes = []

    @extend_schema(
        request=None,
        responses={
            201: OpenApiResponse(
                description="View successfully recorded, response body is empty"
            ),
            400: OpenApiResponse(
                description="Error: the user has already viewed this story previously"
            ),
            404: OpenApiResponse(
                description="The story with the specified ID was not found"
            ),
        },
    )
    @action(detail=True, methods=["post"])
    def story_view(self, request, pk=None):
        story = self.get_object()
        user = request.user
        if StoryView.objects.filter(story=story, user=user).exists():
            return Response(status=status.HTTP_400_BAD_REQUEST)
        StoryView.objects.create(story=story, user=user)
        return Response(status=status.HTTP_201_CREATED)

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    def get_queryset(self):
        delta = timezone.now() - timedelta(hours=24)
        queryset = (
            Story.objects.filter(created_at__gte=delta)
            .select_related("author")
            .annotate(view_count=Count("storyview"))
            .order_by("-created_at", "-id")
        )
        user = self.request.user
        if user.is_authenticated:
            queryset = queryset.annotate(
                is_viewed=Exists(
                    StoryView.objects.filter(story=OuterRef("pk"), user=user)
                )
            )
        return queryset

    def get_permissions(self):
        if self.action == "story_view":
            return [IsAuthenticated()]
        if self.action == "create":
            return [IsAuthenticated()]
        return [IsAuthenticated(), IsAuthorOrUser()]


class FavoriteViewSet(viewsets.ModelViewSet):
    queryset = Favorite.objects.all()
    serializer_class = FavoriteSerializers

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def get_queryset(self):
        user = self.request.user
        return Favorite.objects.filter(user=user).prefetch_related(
            Prefetch("post", queryset=annotated_posts(user))
        )


class NotificationViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """Notifications addressed to the current user, newest first."""

    serializer_class = NotificationSerializers
    pagination_class = CustomPagination
    permission_classes = [IsAuthenticated]
    filterset_fields = ["is_read", "verb"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Notification.objects.none()
        return (
            Notification.objects.filter(recipient=self.request.user)
            .select_related("actor", "post", "comment")
            .order_by("-created_at", "-id")
        )

    @extend_schema(responses=UnreadCountSerializers)
    @action(detail=False, methods=["get"])
    def unread_count(self, request):
        count = self.get_queryset().filter(is_read=False).count()
        return Response({"unread_count": count})

    @extend_schema(request=None, responses=NotificationSerializers)
    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        notification = self.get_object()
        if not notification.is_read:
            notification.is_read = True
            notification.save(update_fields=["is_read"])
        return Response(self.get_serializer(notification).data)

    @extend_schema(request=None, responses=MarkedReadSerializers)
    @action(detail=False, methods=["post"])
    def read_all(self, request):
        updated = Notification.objects.filter(
            recipient=request.user, is_read=False
        ).update(is_read=True)
        return Response({"marked_read": updated})
