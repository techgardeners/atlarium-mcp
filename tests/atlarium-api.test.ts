import { beforeEach, describe, expect, it, vi } from "vitest";

import { AtlariumApiClient } from "../src/atlarium-api.js";
import { getRuntimeConfig } from "../src/config.js";
import { ToolExecutionError } from "../src/errors.js";

const config = getRuntimeConfig({
  NODE_ENV: "test",
  ATLARIUM_API_BASE_URL: "http://localhost:43117/api/public/mcp/v1",
});

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  );
});

describe("Atlarium API client", () => {
  it("forwards marine measurements and refuses a compatibility verdict without matches", async () => {
    const api = new AtlariumApiClient(config, fetchMock);
    fetchMock.mockResolvedValueOnce(Response.json({ species_profiles: [], compatibility_level: "compatible_with_caution" }));
    await expect(api.checkSpeciesCompatibility({
      species: ["unmatched"], salinity_ppt: 0, specific_gravity: 1,
    })).rejects.toMatchObject({ code: "not_found" });
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toMatchObject({ salinity_ppt: 0, specific_gravity: 1 });
  });

  it("maps paginated marine recommendations without losing zeros or missing parameters", async () => {
    const api = new AtlariumApiClient(config, fetchMock);
    await api.compatibilityPage({
      group: "invertebrates", language: "fr", water_type: "MARINE", tank_liters: 250,
      gh: 0, salinity_ppt: 35, specific_gravity: 1.026, tds: 1500, offset: 10, limit: 5,
    });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url.pathname).toBe("/api/public/mcp/v1/explorer/recommendations");
    expect(JSON.parse(init.body)).toEqual({
      group: "invertebrates", locale: "fr", offset: 10, limit: 5,
      input: {
        volumeLiters: 250, waterType: "MARINE", gh: 0, tds: 1500, salinityPpt: 35, specificGravity: 1.026,
        ph: null, kh: null, temperatureC: null, co2: null, lightLevel: null, setupIntent: null, targetDifficulty: null,
      },
    });
  });

  it("maps search_fish inputs to the public provider query contract", async () => {
    const api = new AtlariumApiClient(config, fetchMock);

    await api.searchFish({
      language: "en",
      limit: 10,
      max_tank_liters: 80,
      query: "neon",
    });

    const url = fetchMock.mock.calls[0]?.[0] as URL;
    expect(url.origin + url.pathname).toBe(
      "http://localhost:43117/api/public/mcp/v1/fish",
    );
    expect(Object.fromEntries(url.searchParams.entries())).toEqual({
      language: "en",
      limit: "10",
      max_tank_liters: "80",
      query: "neon",
    });
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      redirect: "error",
    });
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("promotes exact fish name matches ahead of description-only matches", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          has_more: false,
          limit: 10,
          offset: 0,
          results: [
            {
              common_name: "Angelfish",
              short_description: "Will prey on Neon Tetras at night.",
              slug: "pterophyllum-scalare",
            },
            {
              common_name: "Neon Tetra",
              scientific_name: "Paracheirodon innesi",
              slug: "paracheirodon-innesi",
            },
          ],
          total: 2,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const api = new AtlariumApiClient(config, fetchMock);

    const result = await api.searchFish({
      language: "en",
      limit: 1,
      query: "neon tetra",
    });

    const url = fetchMock.mock.calls[0]?.[0] as URL;
    expect(url.searchParams.get("limit")).toBe("10");
    expect(result).toMatchObject({
      limit: 1,
      results: [
        {
          common_name: "Neon Tetra",
          slug: "paracheirodon-innesi",
        },
      ],
    });
  });

  it("promotes exact guide titles ahead of nearby summary matches", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          has_more: false,
          limit: 10,
          offset: 0,
          results: [
            {
              slug: "water-parameters/no2",
              summary: "Nitrite appears during the nitrification cycle.",
              title: "Nitrite",
            },
            {
              slug: "water-parameters/no3",
              summary: "Nitrate is the end product of normal nitrification.",
              title: "Nitrate",
            },
          ],
          total: 2,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const api = new AtlariumApiClient(config, fetchMock);

    const result = await api.searchGuides({
      language: "en",
      limit: 1,
      query: "nitrate",
    });

    expect(result).toMatchObject({
      limit: 1,
      results: [
        {
          slug: "water-parameters/no3",
          title: "Nitrate",
        },
      ],
    });
  });

  it("maps composite product slugs without flattening path segments", async () => {
    const api = new AtlariumApiClient(config, fetchMock);

    await api.getProductProfile({
      language: "it",
      slug: "equipment/filters/eheim/classic-150",
    });

    const url = fetchMock.mock.calls[0]?.[0] as URL;
    expect(url.href).toBe(
      "http://localhost:43117/api/public/mcp/v1/products/equipment/filters/eheim/classic-150?language=it",
    );
  });

  it("maps V2 diagnostic and product endpoints", async () => {
    const api = new AtlariumApiClient(config, fetchMock);

    await api.searchAlgae({ language: "it", query: "bba", limit: 2 });
    await api.getEquipmentProfile({
      language: "en",
      slug: "equipment/filter/amtra/filpo-click-200",
    });
    await api.getFertilizerProfile({
      language: "en",
      slug: "fertilizer/macros/seachem/flourish-nitrogen",
    });

    const urls = fetchMock.mock.calls.map((call) => (call[0] as URL).href);
    expect(urls).toEqual([
      "http://localhost:43117/api/public/mcp/v1/diagnostics/algae?language=it&query=bba&limit=2",
      "http://localhost:43117/api/public/mcp/v1/products/equipment/filter/amtra/filpo-click-200?language=en",
      "http://localhost:43117/api/public/mcp/v1/products/fertilizers/macros/seachem/flourish-nitrogen?language=en",
    ]);
  });

  it("maps V2 calculator, fertilization and habitat endpoints as POST requests", async () => {
    const api = new AtlariumApiClient(config, fetchMock);

    await api.calculateTankVolume({
      shape: "rect",
      length_cm: 60,
      width_cm: 30,
      height_cm: 36,
    });
    await api.generateFertilizationPlan({
      language: "en",
      regime: "SEACHEM",
      volume_liters: 90,
    });
    await api.suggestHabitatForTank({
      language: "en",
      tank_liters: 120,
      planted_tank: true,
      limit: 3,
    });

    expect(fetchMock.mock.calls.map((call) => (call[0] as URL).pathname)).toEqual([
      "/api/public/mcp/v1/calculators/tank-volume",
      "/api/public/mcp/v1/fertilization/plan",
      "/api/public/mcp/v1/habitat-suggestions",
    ]);
    expect(fetchMock.mock.calls.every((call) => call[1]?.method === "POST")).toBe(true);
    expect(JSON.parse(fetchMock.mock.calls[1]?.[1]?.body as string)).toMatchObject({
      language: "en",
      regime: "SEACHEM",
      volume_liters: 90,
    });
  });

  it("uses the configured default language when a tool omits language", async () => {
    const api = new AtlariumApiClient(
      getRuntimeConfig({
        NODE_ENV: "test",
        ATLARIUM_API_BASE_URL: "http://localhost:43117/api/public/mcp/v1",
        MCP_DEFAULT_LANGUAGE: "it",
      }),
      fetchMock,
    );

    await api.searchPlants({ query: "anubias" });

    const url = fetchMock.mock.calls[0]?.[0] as URL;
    expect(Object.fromEntries(url.searchParams.entries())).toEqual({
      language: "it",
      query: "anubias",
    });
  });

  it("turns provider errors into sanitized tool errors", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: "not_found", message: "Resource not found." },
        }),
        { status: 404, headers: { "content-type": "application/json" } },
      ),
    );
    const api = new AtlariumApiClient(config, fetchMock);

    await expect(api.getFishProfile({ slug: "missing" })).rejects.toMatchObject({
      code: "not_found",
      message: "Resource not found.",
    } satisfies Partial<ToolExecutionError>);
  });

  it("does not expose upstream 5xx error details", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: "database_error", message: "internal storage detail" },
        }),
        { status: 503, headers: { "content-type": "application/json" } },
      ),
    );
    const api = new AtlariumApiClient(config, fetchMock);

    await expect(api.getFishProfile({ slug: "neon-tetra" })).rejects.toMatchObject({
      code: "atlarium_api_error",
      message: "Atlarium public API error.",
      status: 503,
    } satisfies Partial<ToolExecutionError>);
  });

  it("turns upstream timeouts into gateway timeout tool errors", async () => {
    fetchMock.mockRejectedValueOnce(
      Object.assign(new Error("signal timed out"), { name: "TimeoutError" }),
    );
    const api = new AtlariumApiClient(config, fetchMock);

    await expect(api.searchGuides({ query: "algae" })).rejects.toMatchObject({
      code: "atlarium_api_timeout",
      status: 504,
    } satisfies Partial<ToolExecutionError>);
  });

  it("classifies timeouts while streaming the response body", async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.error(new DOMException("private details", "TimeoutError"));
      },
    });
    fetchMock.mockResolvedValueOnce(new Response(body));
    const api = new AtlariumApiClient(config, fetchMock);
    await expect(api.searchGuides({ query: "algae" })).rejects.toMatchObject({
      code: "atlarium_api_timeout", status: 504,
    });
  });

  it("rejects invalid successful JSON responses", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("not json", {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const api = new AtlariumApiClient(config, fetchMock);

    await expect(api.searchGuides({ query: "algae" })).rejects.toMatchObject({
      code: "invalid_atlarium_response",
      status: 502,
    } satisfies Partial<ToolExecutionError>);
  });

  it("rejects upstream responses over the configured byte limit", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "content-length": "1025",
        },
      }),
    );
    const api = new AtlariumApiClient(
      getRuntimeConfig({
        NODE_ENV: "test",
        ATLARIUM_API_BASE_URL: "http://localhost:43117/api/public/mcp/v1",
        ATLARIUM_API_RESPONSE_MAX_BYTES: "1024",
      }),
      fetchMock,
    );

    await expect(api.searchGuides({ query: "algae" })).rejects.toMatchObject({
      code: "atlarium_response_too_large",
      status: 502,
    } satisfies Partial<ToolExecutionError>);
  });
});
