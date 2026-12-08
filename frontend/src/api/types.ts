import type { components } from "./schema";

type Schemas = components["schemas"];

export type User = Schemas["CustomSerializers"];
export type UserShort = Schemas["UserShortSerializers"];
export type Post = Schemas["PostSerializers"];
export type PostPage = Schemas["PaginatedPostSerializersList"];
export type Comment = Schemas["CommentSerializers"];
export type Story = Schemas["StorySerializers"];
export type Favorite = Schemas["FavoriteSerializers"];
export type Notification = Schemas["NotificationSerializers"];
export type NotificationPage = Schemas["PaginatedNotificationSerializersList"];
export type TokenPair = Pick<Schemas["TokenObtainPair"], "access" | "refresh">;
