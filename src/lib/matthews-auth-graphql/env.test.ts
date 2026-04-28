import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { requiredEnv } from "./env";

describe("requiredEnv", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_TEST_VALUE", "hello");
    vi.stubEnv("VITE_TEST_EMPTY", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns the value when set", () => {
    expect(requiredEnv("VITE_TEST_VALUE")).toBe("hello");
  });

  it("throws an actionable error when missing", () => {
    expect(() => requiredEnv("VITE_DEFINITELY_UNSET")).toThrow(
      /\[matthews-auth-graphql\] Missing required env var VITE_DEFINITELY_UNSET/,
    );
  });

  it("throws when empty string (treated as missing)", () => {
    expect(() => requiredEnv("VITE_TEST_EMPTY")).toThrow(/VITE_TEST_EMPTY/);
  });
});
