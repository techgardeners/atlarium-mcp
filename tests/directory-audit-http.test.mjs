import { describe, expect, it } from "vitest";
import { classifyHttpAuditResponse } from "../scripts/directory-audit-http.mjs";

function assess({
  status,
  headers = {},
  expectedStatuses = [200],
  allowCloudflareChallenge = false,
}) {
  return classifyHttpAuditResponse({
    status,
    headers: new Headers(headers),
    expectedStatuses,
    allowCloudflareChallenge,
  });
}

describe("directory audit HTTP response classification", () => {
  it("accepts an opted-in Cloudflare challenge as inconclusive", () => {
    expect(
      assess({
        status: 403,
        headers: { "cf-mitigated": "challenge" },
        allowCloudflareChallenge: true,
      }),
    ).toEqual({ ok: true, outcome: "cloudflare-challenge" });
  });

  it("rejects the same challenge when the directory did not opt in", () => {
    expect(
      assess({
        status: 403,
        headers: { "cf-mitigated": "challenge" },
      }),
    ).toEqual({ ok: false, outcome: "unexpected-cloudflare-challenge" });
  });

  it("rejects a generic 403 even when Cloudflare challenges are allowed", () => {
    expect(
      assess({ status: 403, allowCloudflareChallenge: true }),
    ).toEqual({ ok: false, outcome: "unexpected-status" });
  });

  it("preserves explicitly documented non-200 statuses", () => {
    expect(
      assess({ status: 429, expectedStatuses: [200, 429] }),
    ).toEqual({ ok: true, outcome: "expected-non-200" });
  });
});
