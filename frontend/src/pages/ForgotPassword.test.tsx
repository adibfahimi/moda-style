import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resetPassword: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock("@solidjs/router", () => ({
  A: (props: any) => <a href={props.href}>{props.children}</a>,
  useSearchParams: () => [{}],
  useNavigate: () => mocks.navigate,
}));

vi.mock("../services/authService", () => ({
  authService: {
    resetPassword: mocks.resetPassword,
  },
}));

import ForgotPassword from "./ForgotPassword";

describe("ForgotPassword page", () => {
  beforeEach(() => {
    mocks.resetPassword.mockReset();
  });

  it("links straight to the reset page when demo delivery returns a token", async () => {
    mocks.resetPassword.mockResolvedValue({
      message: "If the email exists, a password reset link has been sent",
      reset_token: "demo-token",
    });

    render(() => <ForgotPassword />);

    fireEvent.input(screen.getByLabelText("Email Address"), {
      target: { value: "ada@moda.test" },
    });
    fireEvent.submit(
      screen.getByRole("button", { name: "Send reset link" }).closest("form")!,
    );

    await waitFor(() => expect(screen.getByText("Demo mode")).toBeDefined());
    expect(mocks.resetPassword).toHaveBeenCalledWith("ada@moda.test");

    const link = screen.getByRole("link", { name: "Choose a new password" });
    expect(link.getAttribute("href")).toBe("/reset-password?token=demo-token");
  });

  it("explains that email delivery is disabled when no token is returned", async () => {
    mocks.resetPassword.mockResolvedValue({
      message: "If the email exists, a password reset link has been sent",
    });

    render(() => <ForgotPassword />);

    fireEvent.input(screen.getByLabelText("Email Address"), {
      target: { value: "ada@moda.test" },
    });
    fireEvent.submit(
      screen.getByRole("button", { name: "Send reset link" }).closest("form")!,
    );

    await waitFor(() =>
      expect(screen.getByText(/no email provider/i)).toBeDefined(),
    );
    expect(screen.queryByText("Demo mode")).toBeNull();
  });

  it("shows a failure message when the request fails", async () => {
    mocks.resetPassword.mockRejectedValue(new Error("Service unavailable"));

    render(() => <ForgotPassword />);

    fireEvent.input(screen.getByLabelText("Email Address"), {
      target: { value: "ada@moda.test" },
    });
    fireEvent.submit(
      screen.getByRole("button", { name: "Send reset link" }).closest("form")!,
    );

    await waitFor(() =>
      expect(screen.getByText("Service unavailable")).toBeDefined(),
    );
  });
});
