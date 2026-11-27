import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { Show } from "solid-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WishlistResponse } from "../types";

const mocks = vi.hoisted(() => ({
  getWishlist: vi.fn(),
  toggleWishlistItem: vi.fn(),
}));

vi.mock("./AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: true, isLoading: false }),
}));

vi.mock("../services/cartService", () => ({
  cartService: {
    getWishlist: mocks.getWishlist,
    toggleWishlistItem: mocks.toggleWishlistItem,
  },
}));

import { WishlistProvider, useWishlist } from "./WishlistContext";

const wishlist = (count: number): WishlistResponse => ({
  items: Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    product_id: index + 1,
    name: `Product ${index + 1}`,
    image_url: "",
    price: 10,
    in_stock: true,
  })),
  count,
});

const Harness = () => {
  const state = useWishlist();

  return (
    <div>
      <span data-testid="count">{state.count}</span>
      <span data-testid="listed">{String(state.isWishlisted(1))}</span>
      <button
        type="button"
        onClick={() => {
          state.toggle(1).catch(() => {});
        }}
      >
        toggle
      </button>
      <Show when={state.error}>
        <span data-testid="error">{state.error}</span>
      </Show>
    </div>
  );
};

const renderWishlist = () =>
  render(() => (
    <WishlistProvider>
      <Harness />
    </WishlistProvider>
  ));

describe("WishlistContext", () => {
  beforeEach(() => {
    mocks.getWishlist.mockReset();
    mocks.toggleWishlistItem.mockReset();
    mocks.getWishlist.mockResolvedValue(wishlist(1));
    mocks.toggleWishlistItem.mockResolvedValue({ wishlisted: true });
  });

  it("loads the signed-in user's wishlist", async () => {
    renderWishlist();

    await waitFor(() =>
      expect(screen.getByTestId("count").textContent).toBe("1"),
    );
    expect(screen.getByTestId("listed").textContent).toBe("true");
  });

  it("refreshes the wishlist after toggling an item", async () => {
    renderWishlist();
    await waitFor(() =>
      expect(screen.getByTestId("count").textContent).toBe("1"),
    );

    mocks.getWishlist.mockResolvedValue(wishlist(0));
    fireEvent.click(screen.getByRole("button", { name: "toggle" }));

    await waitFor(() =>
      expect(screen.getByTestId("count").textContent).toBe("0"),
    );
    expect(mocks.toggleWishlistItem).toHaveBeenCalledWith(1);
    expect(mocks.getWishlist).toHaveBeenCalledTimes(2);
  });

  it("surfaces a failed toggle in the toast and can dismiss it", async () => {
    mocks.toggleWishlistItem.mockRejectedValue(new Error("Wishlist offline"));
    renderWishlist();
    await waitFor(() =>
      expect(screen.getByTestId("count").textContent).toBe("1"),
    );

    fireEvent.click(screen.getByRole("button", { name: "toggle" }));

    await waitFor(() =>
      expect(screen.getByTestId("error").textContent).toBe("Wishlist offline"),
    );

    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));

    expect(screen.queryByTestId("error")).toBeNull();
  });
});
