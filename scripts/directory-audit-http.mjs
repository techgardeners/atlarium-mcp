export function classifyHttpAuditResponse({
  status,
  headers,
  expectedStatuses = [200],
  allowCloudflareChallenge = false,
}) {
  if (expectedStatuses.includes(status)) {
    return {
      ok: true,
      outcome: status === 200 ? "ok" : "expected-non-200",
    };
  }

  const cloudflareChallenge = status === 403 &&
    headers.get("cf-mitigated")?.trim().toLowerCase() === "challenge";

  if (allowCloudflareChallenge && cloudflareChallenge) {
    return { ok: true, outcome: "cloudflare-challenge" };
  }

  return {
    ok: false,
    outcome: cloudflareChallenge
      ? "unexpected-cloudflare-challenge"
      : "unexpected-status",
  };
}
