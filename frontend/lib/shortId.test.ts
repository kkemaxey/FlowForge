import { describe, expect, it } from "vitest";

import { shortId } from "./shortId";

describe("shortId", () => {
  it("keeps the last 6 characters, where UUIDv7 ids differ", () => {
    expect(shortId("01a23523-6596-7000-ba49-43f2b98d7e6c")).toBe("8d7e6c");
  });

  it("tells apart ids made in the same millisecond", () => {
    expect(shortId("01a23523-6585-7000-ad89-1d2055df539a")).not.toBe(shortId("01a23523-6585-7001-802e-4fc169731768"));
  });
});
