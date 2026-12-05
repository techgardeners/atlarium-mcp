import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  mcpDisplayName,
  mcpIcons,
  mcpRegistryName,
  mcpRegistrySchema,
  mcpRepositoryUrl,
  mcpShortDescription,
  mcpTitle,
} from "../src/metadata.js";

function readJson(path: string) {
  return JSON.parse(readFileSync(join(process.cwd(), path), "utf8")) as Record<
    string,
    unknown
  >;
}

describe("publication metadata", () => {
  it("keeps the root registry server.json aligned with the public MCP endpoint", () => {
    const serverJson = readJson("server.json");
    const packageJson = readJson("package.json");
    expect(readJson("chatgpt-app-submission.json").app_info).toMatchObject({
      display_name: mcpDisplayName,
    });
    expect(mcpDisplayName).toBe(mcpTitle);

    expect(serverJson).toMatchObject({
      $schema: mcpRegistrySchema,
      description: mcpShortDescription,
      name: mcpRegistryName,
      icons: mcpIcons,
      repository: {
        source: "github",
        url: mcpRepositoryUrl,
      },
      title: mcpTitle,
      version: packageJson.version,
    });
    expect(serverJson.remotes).toEqual([
      {
        type: "streamable-http",
        url: "https://mcp.atlarium.bio/mcp",
      },
    ]);
    expect(mcpShortDescription.length).toBeLessThanOrEqual(100);
  });

  it("keeps the server card example aligned with the public identity", () => {
    const card = readJson("docs/mcp/server-card.json.example");

    expect(card).toMatchObject({
      auth: {
        type: "none",
      },
      endpoint: "https://mcp.atlarium.bio/mcp",
      homepage: "https://atlarium.bio/mcp",
      icons: mcpIcons,
      name: mcpDisplayName,
      readOnly: true,
      capabilities: {
        resources: true,
        tools: true,
      },
      title: mcpTitle,
      transport: {
        type: "streamable-http",
        url: "https://mcp.atlarium.bio/mcp",
      },
    });
  });
});
