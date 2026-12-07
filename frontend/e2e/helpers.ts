import { expect, type Page } from "@playwright/test";

export const PASSWORD = "E2e-Pulse-password!";

export function uniqueName(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

export async function register(page: Page, username: string): Promise<void> {
  await page.goto("/register");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
}

export async function signOut(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Sign out" }).first().click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
}

export async function signIn(page: Page, username: string): Promise<void> {
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function publishPost(page: Page, text: string): Promise<void> {
  await page.getByRole("button", { name: "New post" }).first().click();
  const dialog = page.getByRole("dialog", { name: "New post" });
  await dialog.getByLabel("What's happening?").fill(text);
  await dialog.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText("Your post is live")).toBeVisible();
}
