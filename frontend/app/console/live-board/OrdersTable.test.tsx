import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { OrdersTable } from "./LiveBoard";
import type { Order } from "./data";

const orders: Order[] = Array.from({ length: 10 }, (_, i) => ({
  id: i + 1, created_at: new Date(i * 1000).toISOString(), status: "new",
  due_at: null, completed_at: null, lines: [],
}));

it("pages through orders newest first and links to the selected order", async () => {
  const user = userEvent.setup();
  const view = render(<OrdersTable orders={orders} />);
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  expect(screen.getAllByRole("link")).toHaveLength(8);
  await user.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getAllByRole("link")).toHaveLength(2);
  expect(screen.getByRole("link", { name: "#2" })).toHaveAttribute("href", "/orders/2");
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  view.rerender(<OrdersTable orders={orders.slice(0, 1)} />);
  expect(screen.getByRole("link", { name: "#1" })).toBeVisible();
});

it("combines an order number with a status filter before pagination", async () => {
  const user = userEvent.setup();
  const tracked = orders.map((order) => order.id === 1 ? { ...order, status: "late" as const } : order);
  render(<OrdersTable orders={tracked} />);
  await user.click(screen.getByRole("button", { name: "Next" }));
  await user.type(screen.getByRole("searchbox"), "#1");
  expect(screen.getAllByRole("link")).toHaveLength(2); // #10 and #1
  await user.selectOptions(screen.getByRole("combobox", { name: "Filter orders by status" }), "late");
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(screen.getByRole("link", { name: "#1" })).toBeVisible();
  await user.type(screen.getByRole("searchbox"), "0");
  expect(screen.getByText("No recent orders match your filters.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  expect(screen.getByRole("link", { name: "#10" })).toBeVisible();
});
