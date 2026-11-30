import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { apiFetch } from "@/lib/api-client";
import { Controls } from "./Controls";
import { useConsoleData } from "../ConsoleData";
import { MOCK_LOCATIONS, MOCK_WORKERS } from "@/mocks/consoleMocks";

vi.mock("../ConsoleData", () => ({ USE_MOCKS: false, useConsoleData: vi.fn() }));
vi.mock("@/lib/api-client", async (load) => ({
  ...await load<typeof import("@/lib/api-client")>(), apiFetch: vi.fn(),
}));

it("preselects the linked task after loading and posts only when the operator confirms", async () => {
  const user = userEvent.setup();
  vi.mocked(apiFetch).mockResolvedValueOnce({ running: false, created: 0, rejected: 0 });
  const context = {
    tasks: [], workers: MOCK_WORKERS, locations: MOCK_LOCATIONS, loading: true, error: null, refresh: vi.fn(),
  };
  vi.mocked(useConsoleData).mockReturnValue(context);
  const view = render(<Controls initialTaskId="94" />);
  vi.mocked(useConsoleData).mockReturnValue({
    ...context, loading: false,
    tasks: [{ task_id: 94, order_id: 10, status: "exception", version: 7, priority: 0,
      current_assignment: null, location: MOCK_LOCATIONS[0] }],
  });
  view.rerender(<Controls initialTaskId="94" />);
  expect(screen.getByRole("combobox", { name: "Task" })).toHaveValue("94");
  const confirm = screen.getByRole("button", { name: "Reassign" });
  expect(confirm).toBeDisabled();
  await user.selectOptions(screen.getByRole("combobox", { name: "Worker (idle only)" }), "2");
  expect(vi.mocked(apiFetch).mock.calls.some(([, options]) => options?.method === "POST")).toBe(false);
  await user.click(confirm);
  await waitFor(() => expect(apiFetch).toHaveBeenCalledWith("/api/v1/tasks/94/reassign", {
    method: "POST", body: JSON.stringify({ worker_id: 2, expected_version: 7 }),
  }));
});
