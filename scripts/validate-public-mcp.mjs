#!/usr/bin/env node
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const endpoint = process.env.MCP_VALIDATE_PUBLIC_URL ?? "https://mcp.atlarium.bio/mcp";

const expectedTools = [
  "search_fish",
  "get_fish_profile",
  "search_plants",
  "get_plant_profile",
  "search_products",
  "get_product_profile",
  "check_species_compatibility",
  "get_water_parameters",
  "suggest_species_for_tank",
  "search_guides",
  "get_guide",
  "search_algae",
  "get_algae_profile",
  "search_diseases",
  "get_disease_profile",
  "search_plant_problems",
  "get_plant_problem_profile",
  "search_medicines",
  "get_medicine_profile",
  "match_diagnostic_profiles",
  "list_product_categories",
  "list_product_brands",
  "search_equipment",
  "get_equipment_profile",
  "search_fertilizers",
  "get_fertilizer_profile",
  "search_fertilization_regimes",
  "get_fertilization_regime",
  "calculate_fertilizer_dose",
  "calculate_nutrient_gaps",
  "calculate_weekly_dose_totals",
  "generate_fertilization_plan",
  "calculate_tank_volume",
  "calculate_tank_weight",
  "calculate_water_change",
  "calculate_water_chemistry",
  "convert_units",
  "calculate_equipment_requirements",
  "suggest_habitat_for_tank",
  "search_atlas",
  "list_atlas_filters",
  "get_atlas_profile",
  "search_biological_issues",
  "get_biological_issue_profile",
  "get_brand_profile",
  "get_compatibility_recommendations",
  "prepare_species_game",
];

const detailTools = {
  search_fish: "get_fish_profile",
  search_plants: "get_plant_profile",
  search_products: "get_product_profile",
  search_algae: "get_algae_profile",
  search_diseases: "get_disease_profile",
  search_medicines: "get_medicine_profile",
  search_plant_problems: "get_plant_problem_profile",
  search_guides: "get_guide",
  search_fertilization_regimes: "get_fertilization_regime",
  search_fertilizers: "get_fertilizer_profile",
  search_equipment: "get_equipment_profile",
  search_atlas: "get_atlas_profile",
  search_biological_issues: "get_biological_issue_profile",
  list_product_brands: "get_brand_profile",
};

const plan = { language: "en", volume_liters: 90, regime: "SEACHEM" };
const toolCalls = [
  ["suggest_species_for_tank", { tank_liters: 90, limit: 1 }],
  ["match_diagnostic_profiles", { query: "green", limit: 1 }],
  ["calculate_fertilizer_dose", { volume_liters: 90, brand_name: "Seachem", product_name: "Flourish Comprehensive" }],
  ["calculate_nutrient_gaps", plan],
  ["calculate_weekly_dose_totals", plan],
  ["list_atlas_filters", { type: "REPTILE" }],
  ["search_atlas", { type: "REPTILE", limit: 1 }],
  ["search_biological_issues", { limit: 1 }],
  ["list_product_brands", { language: "en" }],
  ["get_compatibility_recommendations", { group: "plants", tank_liters: 90, limit: 1 }],
  ["prepare_species_game", { mode: "PUZZLE_15", scope: "FISH" }],
  ["search_fish", { query: "acara", language: "en", limit: 1 }],
  ["search_algae", { query: "green", language: "en", limit: 1 }],
  ["list_product_categories", { language: "en" }],
  ["search_equipment", { query: "filter", language: "en", limit: 1 }],
  ["search_fertilization_regimes", { language: "en", limit: 1 }],
  ["calculate_tank_volume", { shape: "rect", length_cm: 60, width_cm: 30, height_cm: 36 }],
  ["calculate_tank_weight", {
    shape: "rect", length_cm: 120, width_cm: 45, height_cm: 50, glass_thickness_mm: 8,
    glass_design: { safety_factor: 4, bracing: "centerBrace" },
  }],
  ["calculate_water_chemistry", {
    co2: { ph: 7, kh_dkh: 4 },
    general_hardness: { unit: "dgh", value: 8 },
    carbonate_hardness: { unit: "dkh", value: 4 },
    water_mix: { source1_gh: 12, source2_gh: 0, target_gh: 6, total_liters: 40 },
    salinity: { salinity_ppt: 35, temperature_c: 25, current_ppt: 34, target_ppt: 35, volume_liters: 50 },
  }],
  ["convert_units", {
    length: { unit: "cm", value: 10 }, weight: { unit: "kg", value: 1 },
    volume: { unit: "l", value: 1 }, temperature: { unit: "c", value: 20 },
    temperature_delta: { from_c: 18, to_c: 24 },
  }],
  ["calculate_equipment_requirements", {
    heater: { ambient_c: 18, target_c: 24, volume_liters: 100, insulation: "normal" },
    lighting: { volume_liters: 100, watts: 35, lumens: 3000 },
    electricity: { wattage: 100, hours_per_day: 10, duty_cycle_percent: 50, cost_per_kwh: 0.2 },
  }],
  ["calculate_water_change", { volume_liters: 120, change_percent: 30, changes_per_week: 1 }],
  ["generate_fertilization_plan", plan],
  ["suggest_habitat_for_tank", { language: "en", tank_liters: 120, planted_tank: true, limit: 3 }],
  ["search_guides", { query: "temperature", language: "en", limit: 1 }],
];

function previewToolText(result) {
  return (
    result.content
      ?.find((item) => item.type === "text")
      ?.text?.replace(/\s+/g, " ")
      .slice(0, 120) ?? ""
  );
}

function assertToolSurface(names) {
  const missing = expectedTools.filter((name) => !names.includes(name));
  const extra = names.filter((name) => !expectedTools.includes(name));
  const forbidden = names.filter((name) =>
    /(workspace|auth|admin|user|write|delete|create|update|secret|token)/i.test(name),
  );

  if (missing.length || extra.length || forbidden.length) {
    throw new Error(
      [
        `missing=${missing.join(",") || "-"}`,
        `extra=${extra.join(",") || "-"}`,
        `forbidden=${forbidden.join(",") || "-"}`,
      ].join(" "),
    );
  }
}

const client = new Client({
  name: "atlarium-public-validation",
  version: "1.0.0",
});
const transport = new StreamableHTTPClientTransport(new URL(endpoint), {
  requestInit: {
    headers: { "x-atlarium-probe": "public-validator" },
  },
});

try {
  await client.connect(transport);
  const toolsResult = await client.listTools();
  const toolNames = toolsResult.tools.map((tool) => tool.name);
  assertToolSurface(toolNames);
  console.log(`tools/list ok: ${toolNames.length} read-only tools`);

  const promptsResult = await client.listPrompts();
  const promptNames = promptsResult.prompts.map((prompt) => prompt.name);
  for (const prompt of ["atlarium_species_search", "atlarium_habitat_plan", "atlarium_tank_calculations"]) {
    if (!promptNames.includes(prompt)) {
      throw new Error(`missing prompt ${prompt}`);
    }
  }
  console.log(`prompts/list ok: ${promptNames.length} guided prompts`);

  const checked = new Set();
  for (const name of Object.keys(detailTools)) {
    if (!toolCalls.some(([tool]) => tool === name)) toolCalls.push([name, { language: "en", limit: 1 }]);
  }
  // Resolve details from the returned slugs so the release check follows catalog changes.
  for (const [name, args] of toolCalls) {
    const result = await client.callTool(
      { name, arguments: args },
      undefined,
      { timeout: 30_000 },
    );
    if (result.isError) {
      throw new Error(`${name} returned isError: ${previewToolText(result)}`);
    }
    const data = result.structuredContent?.data;
    if (!data || typeof data !== "object") throw new Error(`${name} lacks structured output`);
    assert.equal(result.structuredContent.tool, name);
    assert.deepEqual(data, JSON.parse(result.content.find(item => item.type === "text").text));
    checked.add(name);
    const detail = detailTools[name];
    if (detail) {
      const slug = (data.results ?? data.brands)?.[0]?.slug;
      if (!slug) throw new Error(`${name} returned no public slug`);
      if (name === "search_fish") {
        toolCalls.push(["get_water_parameters", { slug, type: "fish" }],
          ["check_species_compatibility", { species: [slug] }]);
      }
      toolCalls.push([detail, { slug, ...(name === "search_atlas" ? { type: args.type } : {}) }]);
    }
    if (name === "prepare_species_game" && new Set(data.tiles).size !== 16) throw new Error("Incomplete puzzle");
    if (name === "get_compatibility_recommendations" &&
      (!Array.isArray(data.results) || !Array.isArray(data.review))) throw new Error("Missing recommendation groups");
    if (name === "calculate_tank_weight" &&
      (!data?.glass_design?.isValid || data.glass_design.panels?.front?.effectiveSpanMm !== 600)) {
      throw new Error("Missing or incorrect center-braced glass panel estimate");
    }
    if (name === "calculate_equipment_requirements" &&
      (data?.heater?.recommendedWatts !== 150 || data.heater.minimumWatts !== 108 || data.heater.heaterCount !== 1)) {
      throw new Error("Incorrect heater estimate for 100 L and a 6 °C rise");
    }
    if (["calculate_water_chemistry", "convert_units", "calculate_equipment_requirements"].includes(name)) {
      for (const group of Object.keys(args)) {
        if (data?.[group] == null) throw new Error(`${name} is missing ${group}`);
      }
    }
    console.log(`${name} ok`);
  }
  assertToolSurface([...checked]);
  console.log(`Validated ${checked.size} tools end to end.`);
} finally {
  await client.close();
}
