import { describe, expect, it } from "vitest";
import { validateEntryName } from "../electron/backup.js";

describe("validateEntryName", () => {
  it("accepts normal relative paths inside the backup package", () => {
    expect(validateEntryName("database/my-euclid.sqlite")).toBe(true);
    expect(validateEntryName("archive/originals/abc.pdf")).toBe(true);
    expect(validateEntryName("manifest.json")).toBe(true);
  });

  it("rejects absolute paths and directory traversal", () => {
    expect(validateEntryName("/etc/passwd")).toBe(false);
    expect(validateEntryName("../secrets")).toBe(false);
    expect(validateEntryName("archive/../../../etc/passwd")).toBe(false);
    expect(validateEntryName("archive\\..\\..\\secrets")).toBe(false);
  });
});
