from .models import (
    CustomUser,
    Like,
    Post,
    Follow,
    Comment,
    Story,
    StoryView,
    Favorite,
)
from .serializers import (
    CustomSerializers,
    PostSerializers,
    CommentSerializers,
    StorySerializers,
    FavoriteSerializers,
)
from .pagination import CustomPagination
from rest_framework.permissions import IsAuthenticated, AllowAny
from .permissions import IsAuthorOrUser, IsSelfOrReadOnly
from django.db import transaction
from django.db.models import Count
from rest_framework.decorators import action
from rest_framework import viewsets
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
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView


class ThrottledTokenObtainPairView(TokenObtainPairView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"


class ThrottledTokenRefreshView(TokenRefreshView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "token_refresh"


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
        liked_post, created = Like.objects.get_or_create(post=post, user=user)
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
            return Post.objects.all()
        if not self.request.user.is_authenticated:
            return Post.objects.none()
        if self.action == "list":
            following_ids = Follow.objects.filter(
                follower=self.request.user
            ).values_list("following", flat=True)
            return (
                Post.objects.filter(author__in=following_ids)
                .annotate(likes_count=Count("like"))
                .order_by("-posted_time", "-id")
            )
        return Post.objects.all()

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
        Follow.objects.create(follower=follower, following=following)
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
        return CustomUser.objects.annotate(
            followers_count=Count("followers"),
            following_count=Count("my_following"),
        )

    def get_permissions(self):
        if self.action in ["follow", "unfollow"]:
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
        post_pk = self.kwargs.get("post_pk")
        if post_pk:
            return Comment.objects.filter(post=post_pk)
        return Comment.objects.all()

    def perform_create(self, serializer):
        post_pk = self.kwargs.get("post_pk")
        if post_pk:
            post = get_object_or_404(Post, pk=post_pk)
            serializer.save(user=self.request.user, post=post)
            return
        if "post" not in serializer.validated_data:
            raise ValidationError({"post": "This field is required."})
        serializer.save(user=self.request.user)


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
        return (
            Story.objects.filter(created_at__gte=delta)
            .select_related("author")
            .annotate(view_count=Count("storyview"))
        )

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
        return Favorite.objects.filter(user=self.request.user)
