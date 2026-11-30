import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Card } from "./Card";

describe("Card", () => {
  it("shows its title as a heading", () => {
    render(<Card title="Live board">body</Card>);
    expect(screen.getByRole("heading", { name: "Live board" })).toBeInTheDocument();
  });
});
