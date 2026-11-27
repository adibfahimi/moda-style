import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  confirmPasswordReset: vi.fn(),
  search: { token: "valid-token" },
  navigate: vi.fn(),
}));

vi.mock("@solidjs/router", () => ({
  A: (props: any) => <a href={props.href}>{props.children}</a>,
  useSearchParams: () => [mocks.search],
  useNavigate: () => mocks.navigate,
}));

vi.mock("../services/authService", () => ({
  authService: {
    confirmPasswordReset: mocks.confirmPasswordReset,
  },
}));

import ResetPassword from "./ResetPassword";

const fillPasswords = (password: string, confirmation: string) => {
  fireEvent.input(screen.getByLabelText("New password"), {
    target: { value: password },
  });
  fireEvent.input(screen.getByLabelText("Confirm password"), {
    target: { value: confirmation },
  });
};

describe("ResetPassword page", () => {
  beforeEach(() => {
    mocks.search.token = "valid-token";
    mocks.confirmPasswordReset.mockReset();
    mocks.confirmPasswordReset.mockResolvedValue({
      message: "Password updated successfully",
    });
  });

  it("explains when the link has no token", () => {
    mocks.search.token = "";

    render(() => <ResetPassword />);

    expect(
      screen.getByText("This reset link is missing its token."),
    ).toBeDefined();
    expect(screen.queryByLabelText("New password")).toBeNull();
  });

  it("submits the token and the new password", async () => {
    render(() => <ResetPassword />);

    fillPasswords("newsecret123", "newsecret123");
    fireEvent.submit(
      screen.getByRole("button", { name: "Update password" }).closest("form")!,
    );

    await waitFor(() =>
      expect(screen.getByText(/password has been updated/i)).toBeDefined(),
    );
    expect(mocks.confirmPasswordReset).toHaveBeenCalledWith(
      "valid-token",
      "newsecret123",
    );
  });

  it("refuses mismatched passwords without calling the API", () => {
    render(() => <ResetPassword />);

    fillPasswords("newsecret123", "different123");
    fireEvent.submit(
      screen.getByRole("button", { name: "Update password" }).closest("form")!,
    );

    expect(screen.getByText("Passwords do not match")).toBeDefined();
    expect(mocks.confirmPasswordReset).not.toHaveBeenCalled();
  });

  it("shows the backend message when the token is rejected", async () => {
    mocks.confirmPasswordReset.mockRejectedValue(
      new Error("Invalid or expired reset token"),
    );

    render(() => <ResetPassword />);

    fillPasswords("newsecret123", "newsecret123");
    fireEvent.submit(
      screen.getByRole("button", { name: "Update password" }).closest("form")!,
    );

    await waitFor(() =>
      expect(screen.getByText("Invalid or expired reset token")).toBeDefined(),
    );
  });
});
