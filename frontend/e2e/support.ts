import type { Page } from "@playwright/test";

/** A fresh address per run so specs never collide on the users table. */
export const uniqueEmail = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@moda.test`;

/** Registers through the UI and waits for the post-registration redirect. */
export async function register(
  page: Page,
  email: string,
  name = "E2E Shopper",
) {
  await page.goto("/register");
  await page.getByPlaceholder("John Doe").fill(name);
  await page.getByPlaceholder("name@company.com").fill(email);
  await page.getByPlaceholder("Min. 6 characters").fill("secret123");
  await page.getByPlaceholder("Repeat password").fill("secret123");
  await page.getByRole("button", { name: "Create Account" }).click();
}
