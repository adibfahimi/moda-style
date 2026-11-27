import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: {
    isAuthenticated: true,
    isLoading: false,
    user: {
      id: 1,
      name: "Ada Lovelace",
      email: "ada@moda.test",
      role: "user",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    refreshProfile: vi.fn(),
    logout: vi.fn(),
  },
  cart: { count: 0 },
  wishlist: { count: 0 },
  changePassword: vi.fn(),
  updateProfile: vi.fn(),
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

vi.mock("../services/authService", () => ({
  authService: {
    changePassword: mocks.changePassword,
    updateProfile: mocks.updateProfile,
  },
}));

import Profile from "./Profile";

const openPasswordForm = () =>
  fireEvent.click(screen.getByRole("button", { name: "Change password" }));

const fillPasswords = (current: string, next: string, confirmation: string) => {
  fireEvent.input(screen.getByLabelText("Current password"), {
    target: { value: current },
  });
  fireEvent.input(screen.getByLabelText("New password"), {
    target: { value: next },
  });
  fireEvent.input(screen.getByLabelText("Confirm new password"), {
    target: { value: confirmation },
  });
};

const submitPasswordForm = () =>
  fireEvent.submit(
    screen.getByRole("button", { name: "Update password" }).closest("form")!,
  );

describe("Profile page", () => {
  beforeEach(() => {
    mocks.changePassword.mockReset();
    mocks.changePassword.mockResolvedValue({
      message: "Password updated successfully",
    });
    mocks.navigate.mockClear();
  });

  it("shows the signed-in account", () => {
    render(() => <Profile />);

    expect(screen.getAllByText("Ada Lovelace").length).toBeGreaterThan(0);
    expect(screen.getAllByText("ada@moda.test").length).toBeGreaterThan(0);
  });

  it("refuses mismatched new passwords without calling the API", () => {
    render(() => <Profile />);
    openPasswordForm();

    fillPasswords("secret123", "newsecret123", "different123");
    submitPasswordForm();

    expect(screen.getByText("New passwords do not match")).toBeDefined();
    expect(mocks.changePassword).not.toHaveBeenCalled();
  });

  it("changes the password and shows the success message", async () => {
    render(() => <Profile />);
    openPasswordForm();

    fillPasswords("secret123", "newsecret123", "newsecret123");
    submitPasswordForm();

    await waitFor(() =>
      expect(screen.getByText("Password updated successfully.")).toBeDefined(),
    );
    expect(mocks.changePassword).toHaveBeenCalledWith(
      "secret123",
      "newsecret123",
    );
  });

  it("shows the backend reason when the current password is wrong", async () => {
    mocks.changePassword.mockRejectedValue(
      new Error("Current password is incorrect"),
    );
    render(() => <Profile />);
    openPasswordForm();

    fillPasswords("wrong", "newsecret123", "newsecret123");
    submitPasswordForm();

    await waitFor(() =>
      expect(screen.getByText("Current password is incorrect")).toBeDefined(),
    );
  });
});
