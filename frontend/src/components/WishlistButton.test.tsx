import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: { isAuthenticated: true },
  wishlist: {
    isWishlisted: vi.fn(() => false),
    toggle: vi.fn(async () => true),
  },
  navigate: vi.fn(),
}));

vi.mock("../context/AuthContext", () => ({
  useAuth: () => mocks.auth,
}));

vi.mock("../context/WishlistContext", () => ({
  useWishlist: () => mocks.wishlist,
}));

vi.mock("@solidjs/router", () => ({
  useNavigate: () => mocks.navigate,
}));

import WishlistButton from "./WishlistButton";

describe("WishlistButton", () => {
  beforeEach(() => {
    mocks.auth.isAuthenticated = true;
    mocks.wishlist.isWishlisted.mockReturnValue(false);
    mocks.wishlist.toggle.mockResolvedValue(true);
    mocks.wishlist.toggle.mockClear();
    mocks.navigate.mockClear();
  });

  it("renders an add action for a product that is not saved", () => {
    render(() => <WishlistButton productId={7} />);

    const button = screen.getByRole("button", { name: "Add to wishlist" });

    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.hasAttribute("disabled")).toBe(false);
  });

  it("renders a remove action for a saved product", () => {
    mocks.wishlist.isWishlisted.mockReturnValue(true);

    render(() => <WishlistButton productId={7} />);

    const button = screen.getByRole("button", {
      name: "Remove from wishlist",
    });

    expect(button.getAttribute("aria-pressed")).toBe("true");
  });

  it("toggles the product and disables itself while the request runs", async () => {
    let resolveToggle: (value: boolean) => void = () => {};
    mocks.wishlist.toggle.mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          resolveToggle = resolve;
        }),
    );

    render(() => <WishlistButton productId={7} />);
    const button = screen.getByRole("button", { name: "Add to wishlist" });

    fireEvent.click(button);

    expect(mocks.wishlist.toggle).toHaveBeenCalledWith(7);
    await waitFor(() => expect(button.hasAttribute("disabled")).toBe(true));

    resolveToggle(true);
    await waitFor(() => expect(button.hasAttribute("disabled")).toBe(false));
  });

  it("sends guests to the login page instead of calling the API", () => {
    mocks.auth.isAuthenticated = false;

    render(() => <WishlistButton productId={7} />);
    fireEvent.click(screen.getByRole("button", { name: "Add to wishlist" }));

    expect(mocks.navigate).toHaveBeenCalledWith("/login");
    expect(mocks.wishlist.toggle).not.toHaveBeenCalled();
  });
});
