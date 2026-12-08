import { expect, test } from "@playwright/test";
import { publishPost, register, signIn, signOut, uniqueName } from "./helpers";

test("a follower can like and comment on a post, and the author is notified", async ({
  page,
}) => {
  const author = uniqueName("author");
  const fan = uniqueName("fan");
  const text = `Like me ${Date.now()}`;

  await register(page, author);
  await publishPost(page, text);
  await signOut(page);

  await register(page, fan);
  await page.goto(`/people?search=${author}`);
  await page.getByRole("button", { name: "Follow" }).click();
  await expect(page.getByRole("button", { name: "Following" })).toBeVisible();

  await page.getByRole("link", { name: "Home" }).first().click();
  const post = page.getByRole("article").filter({ hasText: text });
  await post.getByRole("button", { name: "Like" }).click();
  await expect(post.getByRole("button", { name: "Unlike" })).toHaveText("1");

  await post.getByRole("link", { name: /Comments/ }).click();
  await page.getByLabel("Write a comment").fill("Great post!");
  await page.getByRole("button", { name: "Send comment" }).click();
  await expect(
    page.getByRole("listitem").filter({ hasText: "Great post!" }),
  ).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: "Unlike" })).toHaveText("1");
  await expect(page.getByText("Great post!")).toBeVisible();

  await signOut(page);
  await signIn(page, author);
  const navLink = page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: /Notifications/ });
  await expect(navLink).toContainText("3 unread");

  await navLink.click();
  await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
  const items = page.getByRole("main").getByRole("listitem");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText(`${fan} commented on your post`);
  await expect(items.nth(0)).toContainText("“Great post!”");
  await expect(items.nth(1)).toContainText(`${fan} liked your post`);
  await expect(items.nth(2)).toContainText(`${fan} started following you`);

  await items.nth(1).getByRole("link").click();
  await expect(page.getByText(text)).toBeVisible();
  await expect(navLink).toContainText("2 unread");

  await navLink.click();
  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(page.getByRole("main").getByText("Unread")).toHaveCount(0);
  await expect(navLink).not.toContainText("unread");
});
