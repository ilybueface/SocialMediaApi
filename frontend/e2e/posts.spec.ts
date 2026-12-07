import { expect, test } from "@playwright/test";
import { publishPost, register, uniqueName } from "./helpers";

test("a user can publish a post and see it on their profile", async ({ page }) => {
  const text = `Hello from Playwright ${Date.now()}`;

  await register(page, uniqueName("poster"));
  await publishPost(page, text);

  await page.getByRole("link", { name: "View" }).click();
  await expect(page.getByRole("heading", { name: "Post" })).toBeVisible();
  await expect(page.getByText(text)).toBeVisible();

  await page.getByRole("link", { name: "Profile" }).first().click();
  await expect(page.getByText(text)).toBeVisible();
});
