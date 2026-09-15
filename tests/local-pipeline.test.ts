import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const localPipeline = readFileSync(
  resolve(import.meta.dirname, "../scripts/local-pipeline.sh"),
  "utf8",
);

describe("local release pipeline", () => {
  it("fails before gates when the Docker runtime is unavailable", () => {
    const result = spawnSync("sh", ["scripts/local-pipeline.sh"], {
      cwd: process.cwd(),
      encoding: "utf8",
      env: {
        ...process.env,
        DOCKER_BIN: "/usr/bin/false",
      },
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Docker is unavailable");
    expect(result.stdout).not.toContain("pnpm lint");
  });

  it("derives a new immutable image tag from the release commit by default", () => {
    expect(localPipeline).toContain('git rev-parse --verify --short=12 HEAD');
    expect(localPipeline).toContain('TAG="${PACKAGE_VERSION}-${SOURCE_REVISION}"');
    expect(localPipeline).toContain('Unable to derive an immutable image tag from Git; set TAG explicitly.');
  });
});
