import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  mocks: false,
  configured: true,
  auth: { user: null as null | { email: string; role: string }, isLoading: false },
  replace: vi.fn(),
}));

vi.mock("@/lib/config", () => ({
  get USE_MOCKS() {
    return state.mocks;
  },
}));
vi.mock("@/lib/firebase", () => ({
  get FIREBASE_CONFIGURED() {
    return state.configured;
  },
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => state.auth }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: state.replace }) }));

import { AuthGate } from "./AuthGate";

const page = <p>secret page</p>;

describe("AuthGate", () => {
  beforeEach(() => {
    state.mocks = false;
    state.configured = true;
    state.auth = { user: null, isLoading: false };
    state.replace.mockReset();
  });

  it("shows the page to a signed-in user", () => {
    state.auth = { user: { email: "a@flowforge.local", role: "admin" }, isLoading: false };
    render(<AuthGate>{page}</AuthGate>);

    expect(screen.getByText("secret page")).toBeInTheDocument();
    expect(state.replace).not.toHaveBeenCalled();
  });

  it("sends a signed-out visitor to /login and never mounts the page", () => {
    render(<AuthGate>{page}</AuthGate>);

    expect(screen.queryByText("secret page")).not.toBeInTheDocument();
    expect(state.replace).toHaveBeenCalledWith("/login");
  });

  it("waits while sign-in is still being checked", () => {
    state.auth = { user: null, isLoading: true };
    render(<AuthGate>{page}</AuthGate>);

    expect(screen.getByText("Checking sign-in…")).toBeInTheDocument();
    expect(state.replace).not.toHaveBeenCalled();
  });

  it("explains what to set when Firebase isn't configured", () => {
    state.configured = false;
    render(<AuthGate>{page}</AuthGate>);

    expect(screen.getByText("Sign-in isn't configured")).toBeInTheDocument();
    expect(screen.queryByText("secret page")).not.toBeInTheDocument();
  });

  it("lets everything through on mock data, with no redirect", () => {
    state.mocks = true;
    render(<AuthGate>{page}</AuthGate>);

    expect(screen.getByText("secret page")).toBeInTheDocument();
    expect(state.replace).not.toHaveBeenCalled();
  });
});
