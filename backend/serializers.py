from .models import (
    CustomUser,
    Like,
    Post,
    Follow,
    Comment,
    Story,
    Favorite,
    Notification,
)
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers


class CustomSerializers(serializers.ModelSerializer):
    followers_count = serializers.IntegerField(read_only=True)
    following_count = serializers.IntegerField(read_only=True)
    is_followed = serializers.BooleanField(read_only=True, default=False)
    password = serializers.CharField(
        write_only=True,
        required=False,
        validators=[validate_password],
        style={"input_type": "password"},
    )

    class Meta:
        model = CustomUser
        fields = [
            "id",
            "username",
            "password",
            "first_name",
            "last_name",
            "bio",
            "avatar",
            "birth_date",
            "followers_count",
            "following_count",
            "is_followed",
        ]

    def validate(self, attrs):
        if self.instance is None and not attrs.get("password"):
            raise serializers.ValidationError({"password": "This field is required."})
        return attrs

    def create(self, validated_data):
        return CustomUser.objects.create_user(**validated_data)

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        instance = super().update(instance, validated_data)
        if password:
            instance.set_password(password)
            instance.save(update_fields=["password"])
        return instance


class UserShortSerializers(serializers.ModelSerializer):
    class Meta:
        model = CustomUser
        fields = ["id", "username", "first_name", "last_name", "avatar"]


class PostSerializers(serializers.ModelSerializer):
    author = CustomSerializers(read_only=True)
    author_id = serializers.IntegerField(read_only=True, required=False)
    likes_count = serializers.IntegerField(read_only=True, default=0)
    comments_count = serializers.IntegerField(read_only=True, default=0)
    is_liked = serializers.BooleanField(read_only=True, default=False)
    favorite_id = serializers.IntegerField(
        read_only=True, allow_null=True, default=None
    )

    class Meta:
        model = Post
        fields = [
            "id",
            "author",
            "author_id",
            "text",
            "image",
            "posted_time",
            "likes_count",
            "comments_count",
            "is_liked",
            "favorite_id",
        ]


class LikeSerializers(serializers.ModelSerializer):
    user = serializers.IntegerField(read_only=True, source="user_id")

    class Meta:
        model = Like
        fields = [
            "id",
            "post",
            "user",
            "created_at",
        ]


class FollowSerializers(serializers.ModelSerializer):
    follower = serializers.IntegerField(read_only=True, source="follower_id")

    class Meta:
        model = Follow
        fields = [
            "id",
            "follower",
            "following",
        ]


class CommentSerializers(serializers.ModelSerializer):
    user = serializers.IntegerField(read_only=True, source="user_id")
    author = UserShortSerializers(source="user", read_only=True)

    class Meta:
        model = Comment
        fields = [
            "id",
            "user",
            "author",
            "post",
            "text",
            "created_at",
        ]
        extra_kwargs = {"post": {"required": False}}

    def update(self, instance, validated_data):
        # A comment stays on the post it was written for.
        validated_data.pop("post", None)
        return super().update(instance, validated_data)


class StorySerializers(serializers.ModelSerializer):
    author = CustomSerializers(read_only=True)
    author_id = serializers.IntegerField(read_only=True, required=False)
    view_count = serializers.IntegerField(read_only=True, default=0)
    is_viewed = serializers.BooleanField(read_only=True, default=False)

    class Meta:
        model = Story
        fields = [
            "id",
            "author",
            "text",
            "image",
            "author_id",
            "created_at",
            "view_count",
            "is_viewed",
        ]


class FavoriteSerializers(serializers.ModelSerializer):
    post = PostSerializers(read_only=True)
    post_id = serializers.IntegerField(write_only=True)

    class Meta:
        model = Favorite
        fields = [
            "id",
            "post",
            "post_id",
            "added_at",
        ]

    def validate_post_id(self, value):
        if not Post.objects.filter(id=value).exists():
            raise serializers.ValidationError("Post not found.")
        return value

    def validate(self, attrs):
        user = self.context["request"].user
        if Favorite.objects.filter(user=user, post_id=attrs["post_id"]).exists():
            raise serializers.ValidationError("This post is already in your favorites.")
        return attrs


class NotificationPostSerializers(serializers.ModelSerializer):
    class Meta:
        model = Post
        fields = ["id", "text", "image"]


class NotificationCommentSerializers(serializers.ModelSerializer):
    class Meta:
        model = Comment
        fields = ["id", "text"]


class NotificationSerializers(serializers.ModelSerializer):
    actor = UserShortSerializers(read_only=True)
    post = NotificationPostSerializers(read_only=True, allow_null=True)
    comment = NotificationCommentSerializers(read_only=True, allow_null=True)

    class Meta:
        model = Notification
        fields = [
            "id",
            "verb",
            "actor",
            "post",
            "comment",
            "is_read",
            "created_at",
        ]
        read_only_fields = fields


class UnreadCountSerializers(serializers.Serializer):
    unread_count = serializers.IntegerField()


class MarkedReadSerializers(serializers.Serializer):
    marked_read = serializers.IntegerField()
