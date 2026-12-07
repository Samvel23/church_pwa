import { describe, expect, it } from "vitest";
import { validateDisplayName } from "./display-name";

describe("display name validation", () => {
  it.each([
    ["Armenian", "Անի Հովհաննիսյան"],
    ["Latin", "Samvel Dalyan"],
    ["mixed scripts", "Անի Samvel"],
    ["hyphens and apostrophes", "Mary-Jane O'Neil"],
  ])("accepts %s names", (_description, displayName) => {
    expect(validateDisplayName(displayName).success).toBe(true);
  });

  it("normalizes whitespace and Unicode before returning the name", () => {
    const result = validateDisplayName("  Mary   Jane  ");

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBe("Mary Jane");
    }
  });

  it.each([
    "",
    "A",
    "A".repeat(61),
    "Samvel23",
    "person@example.com",
    "https://example.com",
    "www.example.com",
    "church.example",
  ])("rejects invalid name %s", (displayName) => {
    expect(validateDisplayName(displayName).success).toBe(false);
  });
});
