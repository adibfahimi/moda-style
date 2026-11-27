import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: { isAuthenticated: true, isLoading: false, user: null as any },
  wishlist: {
    items: [] as any[],
    count: 0,
    isLoading: false,
    error: null,
    isWishlisted: vi.fn(() => false),
    toggle: vi.fn(async () => true),
  },
  cart: { count: 0 },
  navigate: vi.fn(),
}));

vi.mock("@solidjs/router", () => ({
  A: (props: any) => <a href={props.href}>{props.children}</a>,
  useNavigate: () => mocks.navigate,
}));

vi.mock("../context/AuthContext", () => ({
  useAuth: () => mocks.auth,
}));

vi.mock("../context/WishlistContext", () => ({
  useWishlist: () => mocks.wishlist,
}));

vi.mock("../context/CartContext", () => ({
  useCart: () => mocks.cart,
}));

import Wishlist from "./Wishlist";

describe("Wishlist page", () => {
  beforeEach(() => {
    mocks.auth.isAuthenticated = true;
    mocks.wishlist.items = [];
    mocks.wishlist.count = 0;
    mocks.wishlist.isLoading = false;
    mocks.wishlist.toggle.mockClear();
    mocks.navigate.mockClear();
  });

  it("asks guests to log in", () => {
    mocks.auth.isAuthenticated = false;

    render(() => <Wishlist />);

    expect(screen.getByText("Login Required")).toBeDefined();
  });

  it("shows the empty state", () => {
    render(() => <Wishlist />);

    expect(screen.getByText("Your wishlist is empty")).toBeDefined();
  });

  it("lists saved products with price and stock", () => {
    mocks.wishlist.items = [
      {
        id: 1,
        product_id: 7,
        name: "Linen Shirt",
        image_url: "",
        price: 68,
        in_stock: true,
      },
    ];
    mocks.wishlist.count = 1;

    render(() => <Wishlist />);

    expect(screen.getByText("Linen Shirt")).toBeDefined();
    expect(screen.getByText("$68.00")).toBeDefined();
    expect(screen.getByText("In Stock")).toBeDefined();
  });

  it("removes an item through the wishlist context", async () => {
    mocks.wishlist.items = [
      {
        id: 1,
        product_id: 7,
        name: "Linen Shirt",
        image_url: "",
        price: 68,
        in_stock: true,
      },
    ];
    mocks.wishlist.count = 1;

    render(() => <Wishlist />);
    fireEvent.click(screen.getByRole("button", { name: /remove/i }));

    await waitFor(() => expect(mocks.wishlist.toggle).toHaveBeenCalledWith(7));
  });
});
