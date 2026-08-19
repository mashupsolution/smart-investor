import { describe, expect, it } from "vitest";
import { MAX_ATTACHMENT_BYTES, validateFiles } from "@/server/attachments";

describe("attachment validation", () => {
  it("accepts supported research files", () => {
    expect(() => validateFiles([new File(["evidence"], "report.md", { type: "text/markdown" })])).not.toThrow();
  });

  it("rejects executable or oversized files", () => {
    expect(() => validateFiles([new File(["x"], "script.sh")])).toThrow(/only PDF/);
    const oversized = new File([new Uint8Array(MAX_ATTACHMENT_BYTES + 1)], "large.pdf", { type: "application/pdf" });
    expect(() => validateFiles([oversized])).toThrow(/25 MB/);
  });
});
