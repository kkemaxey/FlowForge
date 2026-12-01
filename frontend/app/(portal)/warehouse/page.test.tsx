import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";

import WarehousePage from "./page";

beforeEach(() => {
  window.localStorage.clear();
});

it("creates and selects warehouses with independent dimensions from 2 through 12", async () => {
  const view = render(<WarehousePage />);
  await screen.findByRole("combobox", { name: "Current warehouse" });
  fireEvent.click(screen.getByRole("button", { name: "Add warehouse" }));

  fireEvent.change(screen.getByRole("textbox", { name: "New warehouse name" }), { target: { value: "Small DC" } });
  fireEvent.change(screen.getByRole("spinbutton", { name: "New warehouse width" }), { target: { value: "2" } });
  fireEvent.change(screen.getByRole("spinbutton", { name: "New warehouse height" }), { target: { value: "5" } });
  fireEvent.click(screen.getByRole("button", { name: "Create warehouse" }));

  expect(await screen.findByRole("heading", { name: "Small DC" })).toBeInTheDocument();
  expect(screen.getAllByRole("cell")).toHaveLength(10);
  expect(window.localStorage.getItem("flowforge.warehouses.v1")).toContain('"width":2');

  fireEvent.click(screen.getByRole("button", { name: "Add warehouse" }));
  fireEvent.change(screen.getByRole("textbox", { name: "New warehouse name" }), { target: { value: "Large DC" } });
  fireEvent.change(screen.getByRole("spinbutton", { name: "New warehouse width" }), { target: { value: "12" } });
  fireEvent.change(screen.getByRole("spinbutton", { name: "New warehouse height" }), { target: { value: "12" } });
  fireEvent.click(screen.getByRole("button", { name: "Create warehouse" }));
  expect(await screen.findByRole("heading", { name: "Large DC" })).toBeInTheDocument();
  expect(screen.getAllByRole("cell")).toHaveLength(144);

  view.unmount();
  render(<WarehousePage />);
  expect(await screen.findByRole("heading", { name: "Large DC" })).toBeInTheDocument();
  expect(screen.getAllByRole("cell")).toHaveLength(144);
});

it("rejects invalid dimensions and duplicate warehouse names", async () => {
  render(<WarehousePage />);
  await screen.findByRole("combobox", { name: "Current warehouse" });
  fireEvent.click(screen.getByRole("button", { name: "Add warehouse" }));
  fireEvent.change(screen.getByRole("textbox", { name: "New warehouse name" }), { target: { value: "Bad size" } });
  fireEvent.change(screen.getByRole("spinbutton", { name: "New warehouse width" }), { target: { value: "1" } });
  expect(screen.getByRole("alert")).toHaveTextContent("Minimum warehouse dimension is 2 cells");

  fireEvent.change(screen.getByRole("spinbutton", { name: "New warehouse width" }), { target: { value: "13" } });
  expect(screen.getByRole("alert")).toHaveTextContent("Maximum warehouse dimension is 12 cells");

  fireEvent.change(screen.getByRole("spinbutton", { name: "New warehouse width" }), { target: { value: "5" } });
  fireEvent.change(screen.getByRole("textbox", { name: "New warehouse name" }), {
    target: { value: "main warehouse" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create warehouse" }));
  expect(screen.getByRole("alert")).toHaveTextContent("A warehouse with this name already exists.");
});

it("enforces six warehouses total", async () => {
  render(<WarehousePage />);
  await screen.findByRole("combobox", { name: "Current warehouse" });

  for (let index = 2; index <= 6; index++) {
    fireEvent.click(screen.getByRole("button", { name: "Add warehouse" }));
    fireEvent.change(screen.getByRole("textbox", { name: "New warehouse name" }), {
      target: { value: `Warehouse ${index}` },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create warehouse" }));
  }

  expect(screen.getByText("6 of 6 warehouses")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add warehouse" })).toBeDisabled();
  expect(screen.getByText(/one demo warehouse plus five additional warehouses/)).toBeInTheDocument();
});

it("switches between the demo layout and empty new warehouse layouts", async () => {
  render(<WarehousePage />);
  await screen.findByRole("combobox", { name: "Current warehouse" });
  fireEvent.click(screen.getByRole("button", { name: "Add warehouse" }));
  fireEvent.change(screen.getByRole("textbox", { name: "New warehouse name" }), { target: { value: "Other DC" } });
  fireEvent.change(screen.getByRole("spinbutton", { name: "New warehouse width" }), { target: { value: "2" } });
  fireEvent.change(screen.getByRole("spinbutton", { name: "New warehouse height" }), { target: { value: "5" } });
  fireEvent.click(screen.getByRole("button", { name: "Create warehouse" }));

  expect(screen.getAllByRole("cell")).toHaveLength(10);
  const selector = screen.getByRole("combobox", { name: "Current warehouse" });
  fireEvent.change(selector, { target: { value: "default-wh-1" } });
  expect(screen.getByRole("heading", { name: "Main Warehouse" })).toBeInTheDocument();
  expect(screen.getAllByRole("cell")).toHaveLength(100);
});
