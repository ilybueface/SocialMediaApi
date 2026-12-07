import { expect, test } from "@playwright/test";
import { register, signIn, signOut, uniqueName } from "./helpers";

test("a new user can register, sign out and sign back in", async ({ page }) => {
  const username = uniqueName("auth");

  await register(page, username);
  await expect(page.getByText("Your feed is quiet")).toBeVisible();

  await signOut(page);
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login$/);

  await signIn(page, username);
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
});
