import { expect, test } from "@playwright/test";

// Requires `make seed`, which creates the demo admin.
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@moda.local";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "admin12345";

test("the seeded admin can inspect the dashboard and catalogue", async ({
  page,
}) => {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill(ADMIN_EMAIL);
  await page.locator('input[type="password"]').fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page).toHaveURL("/");

  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Dashboard", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Total Products")).toBeVisible();

  await page.goto("/admin/products");
  await expect(
    page.getByRole("heading", { name: "Product Management" }),
  ).toBeVisible();
  await expect(page.getByText("Linen Oversized Shirt").first()).toBeVisible();
});
