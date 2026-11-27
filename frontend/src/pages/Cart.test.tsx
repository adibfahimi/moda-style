import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: { isAuthenticated: true, isLoading: false },
  cart: {
    items: [] as any[],
    subtotal: 0,
    count: 0,
    isLoading: false,
    updateQuantity: vi.fn(),
    removeItem: vi.fn(),
    clearCart: vi.fn(),
  },
  wishlist: { count: 0 },
  navigate: vi.fn(),
}));

vi.mock("@solidjs/router", () => ({
  A: (props: any) => <a href={props.href}>{props.children}</a>,
  useNavigate: () => mocks.navigate,
}));

vi.mock("../context/AuthContext", () => ({
  useAuth: () => mocks.auth,
}));

vi.mock("../context/CartContext", () => ({
  useCart: () => mocks.cart,
}));

vi.mock("../context/WishlistContext", () => ({
  useWishlist: () => mocks.wishlist,
}));

import Cart from "./Cart";

const item = {
  id: 11,
  product_id: 7,
  name: "Linen Shirt",
  image_url: "",
  price: 68,
  size: "M",
  color: "Sand",
  size_id: 3,
  quantity: 1,
  stock: 5,
};

describe("Cart page", () => {
  beforeEach(() => {
    mocks.auth.isAuthenticated = true;
    mocks.cart.items = [];
    mocks.cart.count = 0;
    mocks.cart.subtotal = 0;
    mocks.cart.updateQuantity.mockReset();
    mocks.cart.removeItem.mockReset();
    mocks.navigate.mockClear();
  });

  it("asks guests to log in", () => {
    mocks.auth.isAuthenticated = false;

    render(() => <Cart />);

    expect(screen.getByText("Login Required")).toBeDefined();
  });

  it("shows the empty-cart state", () => {
    render(() => <Cart />);

    expect(screen.getByText("Your cart is empty")).toBeDefined();
  });

  it("raises the quantity of a line", async () => {
    mocks.cart.items = [item];
    mocks.cart.count = 1;
    mocks.cart.subtotal = 68;

    render(() => <Cart />);
    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));

    await waitFor(() =>
      expect(mocks.cart.updateQuantity).toHaveBeenCalledWith(11, 2),
    );
  });

  it("confirms before removing a line", async () => {
    mocks.cart.items = [item];
    mocks.cart.count = 1;
    mocks.cart.subtotal = 68;

    render(() => <Cart />);

    fireEvent.click(screen.getByRole("button", { name: /remove/i }));
    expect(mocks.cart.removeItem).not.toHaveBeenCalled();

    await waitFor(() =>
      expect(screen.getByText("Please Confirm")).toBeDefined(),
    );
    fireEvent.click(screen.getByText("Confirm"));

    await waitFor(() => expect(mocks.cart.removeItem).toHaveBeenCalledWith(11));
  });

  it("shows the order summary total", () => {
    mocks.cart.items = [item];
    mocks.cart.count = 1;
    mocks.cart.subtotal = 68;

    render(() => <Cart />);

    expect(screen.getAllByText("$68.00").length).toBeGreaterThan(0);
    expect(screen.getByText("Subtotal (1 items)")).toBeDefined();
  });
});
