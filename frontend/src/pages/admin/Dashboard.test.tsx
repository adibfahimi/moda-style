import { render, screen, waitFor } from "@solidjs/testing-library";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getDashboardStats: vi.fn(),
  getRecentActivity: vi.fn(),
}));

vi.mock("../../services/adminService", () => ({
  getDashboardStats: mocks.getDashboardStats,
  getRecentActivity: mocks.getRecentActivity,
}));

import AdminDashboard from "./Dashboard";

describe("Admin Dashboard page", () => {
  beforeEach(() => {
    mocks.getDashboardStats.mockReset();
    mocks.getRecentActivity.mockReset();

    mocks.getDashboardStats.mockResolvedValue({
      stats: {
        total_users: 42,
        total_products: 8,
        total_categories: 4,
        total_reviews: 5,
        low_stock_products: 2,
        average_rating: 4.25,
      },
    });
    mocks.getRecentActivity.mockResolvedValue({
      activities: [
        {
          id: 1,
          type: "user_registered",
          description: "Ada registered an account",
          created_at: "2026-01-01T10:00:00Z",
        },
      ],
      count: 1,
    });
  });

  it("renders the dashboard counters", async () => {
    render(() => <AdminDashboard />);

    await waitFor(() => expect(screen.getByText("42")).toBeDefined());
    expect(screen.getByText("Total Users")).toBeDefined();
    expect(screen.getByText("Total Products")).toBeDefined();
    expect(screen.getByText("4.3")).toBeDefined();
  });

  it("lists recent activity", async () => {
    render(() => <AdminDashboard />);

    await waitFor(() =>
      expect(screen.getByText("Ada registered an account")).toBeDefined(),
    );
    expect(screen.getByText("user_registered")).toBeDefined();
  });

  it("shows an empty activity message", async () => {
    mocks.getRecentActivity.mockResolvedValue({ activities: [], count: 0 });

    render(() => <AdminDashboard />);

    await waitFor(() =>
      expect(screen.getByText("No recent activity")).toBeDefined(),
    );
  });
});
