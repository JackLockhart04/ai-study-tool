import { describe, expect, it } from "vitest";
import { healthResponseSchema } from "../src/index.js";

describe("healthResponseSchema", () => {
  it("accepts a healthy response", () => {
    expect(healthResponseSchema.parse({ status: "ok" })).toEqual({
      status: "ok",
    });
  });

  it("rejects an invalid status", () => {
    expect(() =>
      healthResponseSchema.parse({ status: "unavailable" }),
    ).toThrow();
  });
});
