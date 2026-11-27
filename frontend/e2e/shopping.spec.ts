import { expect, test } from "@playwright/test";
import { register, uniqueEmail } from "./support";

test("a shopper can register, save, browse and buy an item", async ({
  page,
}) => {
  await register(page, uniqueEmail());
  await expect(page).toHaveURL("/");

  // Open the first seeded product from the catalogue.
  await page.goto("/products");
  const card = page.locator('a[href^="/products/"]').first();
  await expect(card).toBeVisible();
  await card.click();
  await expect(page).toHaveURL(/\/products\/\d+$/);

  const productName = (await page.locator("h1").first().innerText()).trim();

  // Save it, then verify the wishlist page picked it up.
  await page.getByRole("button", { name: "Add to wishlist" }).click();
  await expect(
    page.getByRole("button", { name: "Remove from wishlist" }),
  ).toBeVisible();

  // Choose the first size and colour combination, then add it to the cart.
  await page.locator("select").first().selectOption({ index: 1 });
  const color = page.locator("select").nth(1);
  await expect(color).toBeEnabled();
  await color.selectOption({ index: 1 });
  await page.getByRole("button", { name: "Add to Cart" }).click();
  await expect(page.getByText("Added To Cart")).toBeVisible();
  await page.getByText("OK", { exact: true }).click();

  await page.goto("/wishlist");
  await expect(
    page.getByRole("heading", { name: "My Wishlist" }),
  ).toBeVisible();
  await expect(page.getByText(productName).first()).toBeVisible();

  await page.goto("/cart");
  await expect(
    page.getByRole("heading", { name: "Shopping Cart" }),
  ).toBeVisible();
  await expect(page.getByText(productName).first()).toBeVisible();
  await page.getByRole("button", { name: "Proceed to Checkout" }).click();
  await expect(page).toHaveURL(/\/checkout$/);

  // Shipping.
  await page
    .getByPlaceholder("123 Main St", { exact: true })
    .fill("12 Rue de la Mode");
  await page.getByPlaceholder("New York", { exact: true }).fill("Paris");
  await page.getByPlaceholder("NY", { exact: true }).fill("IDF");
  await page.getByPlaceholder("10001", { exact: true }).fill("75001");
  await page.getByRole("button", { name: "Continue to Payment" }).click();

  // Simulated payment with Stripe's success test card.
  await page.getByPlaceholder("John Doe", { exact: true }).fill("E2E Shopper");
  await page
    .getByPlaceholder("1234 5678 9012 3456", { exact: true })
    .fill("4242424242424242");
  await page
    .locator("select")
    .nth(0)
    .selectOption(String(new Date().getMonth() + 1).padStart(2, "0"));
  await page
    .locator("select")
    .nth(1)
    .selectOption(String(new Date().getFullYear() + 1));
  await page.getByPlaceholder("123", { exact: true }).fill("123");
  await page.getByRole("button", { name: /^Pay \$/ }).click();

  await expect(page.getByText("Order Confirmed!")).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText(/Order #ORD-/)).toBeVisible();
});

test("a password reset works without an email provider", async ({ page }) => {
  const email = uniqueEmail();
  await register(page, email);
  await expect(page).toHaveURL("/");

  // Sign out through the UI, then start the reset flow.
  await page.goto("/profile");
  await page.getByRole("button", { name: "Sign Out" }).click();
  await expect(page).toHaveURL("/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();

  await page.getByPlaceholder("name@company.com").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();

  // Demo delivery returns the token, so the page links straight to the form.
  await expect(page.getByText("Demo mode")).toBeVisible();
  await page.getByRole("link", { name: "Choose a new password" }).click();
  await expect(page).toHaveURL(/\/reset-password\?token=/);

  const passwords = page.locator('input[type="password"]');
  await passwords.nth(0).fill("newsecret123");
  await passwords.nth(1).fill("newsecret123");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByText(/password has been updated/i)).toBeVisible();

  await page.getByRole("link", { name: "Go to login" }).click();
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill("newsecret123");
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page).toHaveURL("/");
});
