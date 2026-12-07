import { expect, test } from "@playwright/test";
import { publishPost, register, signOut, uniqueName } from "./helpers";

test("a follower can like and comment on a post", async ({ page }) => {
  const author = uniqueName("author");
  const text = `Like me ${Date.now()}`;

  await register(page, author);
  await publishPost(page, text);
  await signOut(page);

  await register(page, uniqueName("fan"));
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
});
