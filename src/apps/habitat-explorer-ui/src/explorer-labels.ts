import { asRecord } from "./data.js";
import type { Language } from "./copy.js";

const reasons: Record<string, Record<Language, string>> = {
  adultSize: {"it": "Taglia adatta al contesto", "en": "Adult size fits the context", "es": "Tamaño adulto adecuado al contexto"},
  bioloadCaution: {"it": "Carico organico o temperamento da valutare", "en": "Bioload or temperament needs review", "es": "Carga biologica o temperamento a revisar"},
  co2Match: {"it": "CO2 coerente", "en": "CO2 is coherent", "es": "CO2 coherente"},
  co2Warning: {"it": "CO2 probabilmente insufficiente", "en": "CO2 is probably insufficient", "es": "CO2 probablemente insuficiente"},
  copperWarning: {"it": "Attenzione al rame con invertebrati", "en": "Watch copper with invertebrates", "es": "Cuidado con el cobre en invertebrados"},
  dataMissing: {"it": "Dati incompleti", "en": "Incomplete data", "es": "Datos incompletos"},
  difficultyMatch: {"it": "Difficoltà coerente", "en": "Difficulty fits", "es": "Dificultad coherente"},
  difficultyWarning: {"it": "Difficoltà sopra il livello scelto", "en": "Difficulty is above your target", "es": "Dificultad superior al nivel elegido"},
  fertilizerMatch: {"it": "Fertilizzazione coerente", "en": "Fertilization is coherent", "es": "Fertilización coherente"},
  ghMatch: {"it": "GH compatibile", "en": "GH is compatible", "es": "GH compatible"},
  ghWarning: {"it": "GH fuori range", "en": "GH is out of range", "es": "GH fuera de rango"},
  groupSize: {"it": "Specie da gruppo", "en": "Group-living species", "es": "Especie de grupo"},
  hardnessMissing: {"it": "GH/KH non disponibili", "en": "GH/KH unavailable", "es": "GH/KH no disponibles"},
  heaterMatch: {"it": "Potenza riscaldatore coerente", "en": "Heater power is coherent", "es": "Potencia del calentador coherente"},
  khMatch: {"it": "KH compatibile", "en": "KH is compatible", "es": "KH compatible"},
  khWarning: {"it": "KH fuori range", "en": "KH is out of range", "es": "KH fuera de rango"},
  lightMatch: {"it": "Luce coerente", "en": "Light is coherent", "es": "Luz coherente"},
  lightWarning: {"it": "Luce probabilmente insufficiente", "en": "Light is probably insufficient", "es": "Luz probablemente insuficiente"},
  phMatch: {"it": "pH compatibile", "en": "pH is compatible", "es": "pH compatible"},
  phWarning: {"it": "pH fuori range", "en": "pH is out of range", "es": "pH fuera de rango"},
  salinityMatch: {"it": "Salinità compatibile", "en": "Salinity is compatible", "es": "Salinidad compatible"},
  salinityWarning: {"it": "Salinità fuori range", "en": "Salinity is out of range", "es": "Salinidad fuera de rango"},
  specificGravityMatch: {"it": "Peso specifico compatibile", "en": "Specific gravity is compatible", "es": "Gravedad específica compatible"},
  specificGravityWarning: {"it": "Peso specifico fuori range", "en": "Specific gravity is out of range", "es": "Gravedad específica fuera de rango"},
  productIntent: {"it": "Utile per l'obiettivo scelto", "en": "Useful for the selected goal", "es": "Util para el objetivo elegido"},
  tdsMatch: {"it": "TDS compatibili", "en": "TDS is compatible", "es": "TDS compatible"},
  tdsWarning: {"it": "TDS fuori range", "en": "TDS is out of range", "es": "TDS fuera de rango"},
  temperatureMatch: {"it": "Temperatura compatibile", "en": "Temperature is compatible", "es": "Temperatura compatible"},
  temperatureWarning: {"it": "Temperatura fuori range", "en": "Temperature is out of range", "es": "Temperatura fuera de rango"},
  volumeMatch: {"it": "Volume coerente", "en": "Volume is coherent", "es": "Volumen coherente"},
  volumeWarning: {"it": "Volume insufficiente o da verificare", "en": "Volume is insufficient or needs review", "es": "Volumen insuficiente o a revisar"},
  waterTypeMatch: {"it": "Tipo acqua compatibile", "en": "Water type is compatible", "es": "Tipo de agua compatible"},
  waterTypeMismatch: {"it": "Tipo acqua incompatibile", "en": "Water type is incompatible", "es": "Tipo de agua incompatible"},
};

const facets: Record<string, Record<Language, string>> = {
  family: {"it": "Famiglia", "en": "Family", "es": "Familia"},
  waterType: {"it": "Tipo di acqua", "en": "Water type", "es": "Tipo de agua"},
  originRegion: {"it": "Provenienza", "en": "Origin", "es": "Procedencia"},
  growthRate: {"it": "Crescita", "en": "Growth", "es": "Crecimiento"},
  lightDemand: {"it": "Luce", "en": "Light", "es": "Luz"},
  tankLevel: {"it": "Zona nuoto", "en": "Tank level", "es": "Nivel de nado"},
  sociality: {"it": "Socialità", "en": "Sociality", "es": "Socialidad"},
  adultSize: {"it": "Taglia adulta", "en": "Adult size", "es": "Tamaño adulto"},
  invertebrateType: {"it": "Tipo invertebrato", "en": "Invertebrate type", "es": "Tipo de invertebrado"},
  ecologicalRole: {"it": "Ruolo ecologico", "en": "Ecological role", "es": "Rol ecológico"},
  uvbDemand: {"it": "UVB", "en": "UVB", "es": "UVB"},
  humidityLevel: {"it": "Umidità", "en": "Humidity", "es": "Humedad"},
  category: {"it": "Categoria", "en": "Category", "es": "Categoría"},
  plantLayout: {"it": "Posizione", "en": "Plant layout", "es": "Ubicación"},
};

export function explorerLabel(group: "reasons" | "facets", key: string, language: Language) {
  const dict = group === "reasons" ? reasons : facets;
  return dict[key]?.[language] ?? key.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ");
}

const requirements: Record<string, Record<Language | "unit", string>> = {
  WATER_TEMPERATURE: {"it": "Temperatura acqua", "en": "Water temperature", "es": "Temperatura del agua", "unit": "°C"},
  PH: {"it": "pH", "en": "pH", "es": "pH", "unit": ""},
  GH: {"it": "GH", "en": "GH", "es": "GH", "unit": "dGH"},
  KH: {"it": "KH", "en": "KH", "es": "KH", "unit": "dKH"},
  TDS: {"it": "TDS", "en": "TDS", "es": "TDS", "unit": "ppm"},
  CONDUCTIVITY: {"it": "Conducibilità", "en": "Conductivity", "es": "Conductividad", "unit": "uS/cm"},
  SALINITY: {"it": "Salinità", "en": "Salinity", "es": "Salinidad", "unit": "ppt"},
  SPECIFIC_GRAVITY: {"it": "Peso specifico (SG)", "en": "Specific gravity (SG)", "es": "Gravedad específica (SG)", "unit": ""},
  HUMIDITY: {"it": "Umidità", "en": "Humidity", "es": "Humedad", "unit": "%"},
  DAY_TEMPERATURE: {"it": "Temperatura giorno", "en": "Day temperature", "es": "Temperatura diurna", "unit": "°C"},
  NIGHT_TEMPERATURE: {"it": "Temperatura notte", "en": "Night temperature", "es": "Temperatura nocturna", "unit": "°C"},
  AMBIENT_TEMPERATURE: {"it": "Temperatura ambiente", "en": "Ambient temperature", "es": "Temperatura ambiente", "unit": "°C"},
  BASKING_TEMPERATURE: {"it": "Temperatura basking", "en": "Basking temperature", "es": "Temperatura de asoleo", "unit": "°C"},
  BRUMATION_TEMPERATURE: {"it": "Temperatura brumazione", "en": "Brumation temperature", "es": "Temperatura de brumación", "unit": "°C"},
  MIN_TANK_VOLUME: {"it": "Volume minimo acquario", "en": "Minimum tank volume", "es": "Volumen mínimo del acuario", "unit": "L"},
  MIN_GROUP_SIZE: {"it": "Gruppo minimo", "en": "Minimum group size", "es": "Grupo mínimo", "unit": ""},
  MIN_ENCLOSURE_VOLUME: {"it": "Volume minimo terrario", "en": "Minimum enclosure volume", "es": "Volumen mínimo del terrario", "unit": "L"},
  SUBSTRATE_DEPTH: {"it": "Profondità substrato", "en": "Substrate depth", "es": "Profundidad del sustrato", "unit": "cm"},
  LIGHT_DEMAND: {"it": "Richiesta luce", "en": "Light demand", "es": "Necesidad de luz", "unit": ""},
  CO2_DEMAND: {"it": "Richiesta CO2", "en": "CO2 demand", "es": "Necesidad de CO2", "unit": ""},
  CO2_CONCENTRATION: {"it": "Concentrazione CO2", "en": "CO2 concentration", "es": "Concentración de CO2", "unit": "mg/L"},
};

export function atlasMetrics(value: unknown, language: Language) {
  return Object.entries(asRecord(value)).flatMap(([kind, raw]) => {
    const definition = requirements[kind];
    const { evidenceStatus, min, max, displayValue } = asRecord(raw);
    if (!definition || evidenceStatus !== "VERIFIED") return [];
    const numbers = min != null && max != null ? (min === max ? String(min) : `${min}–${max}`) :
      min != null ? `≥ ${min}` : max != null ? `≤ ${max}` : "";
    const text = displayValue || (numbers && `${numbers} ${definition.unit}`.trim());
    return text ? [{ label: definition[language], value: String(text) }] : [];
  });
}
