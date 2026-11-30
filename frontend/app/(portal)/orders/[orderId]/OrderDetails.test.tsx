import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { getOrder } from "@/app/console/live-board/data";
import { OrderDetails } from "./OrderDetails";

vi.mock("@/app/console/live-board/data", () => ({ getOrder: vi.fn() }));

it("recovers from a failed detail request and displays the order lines", async () => {
  vi.mocked(getOrder).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({
    id: 9, status: "new", created_at: "2026-11-30T10:00:00Z", due_at: null, completed_at: null,
    lines: [{ id: 1, order_id: 9, sku: "SKU-15", quantity: 4, location: "A2 (4,2)" }],
  });
  const user = userEvent.setup();
  render(<OrderDetails id="9" />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load this order");
  await user.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByRole("cell", { name: "SKU-15" })).toBeVisible();
  expect(screen.getByRole("cell", { name: "4" })).toBeVisible();
});
