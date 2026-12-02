import { PalengkeCategory, RecipeIngredient } from '../types';

export type NormalizedUnitKind =
  | 'grams'
  | 'pcs'
  | 'tali'
  | 'pack'
  | 'sachet'
  | 'pouch'
  | 'can'
  | 'bottle'
  | 'block'
  | 'head'
  | 'cloves'
  | 'tbsp'
  | 'ml';

export interface ParsedAmount {
  value: number;
  unit: NormalizedUnitKind;
}

interface IngredientMarketSpec {
  /** Preferred palengke buying unit when normalizing */
  buyingUnit: 'grams' | 'pcs' | 'tali' | 'pack' | 'sachet' | 'pouch' | 'can' | 'bottle' | 'block' | 'head' | 'bulb';
  /** Price in PHP per `unitSize` of `buyingUnit` */
  pricePhp: number;
  /** How many units of `buyingUnit` correspond to `pricePhp` (e.g. 500 for 500g, 1 for 1 pc) */
  unitSize: number;
  /** Optional custom unit label override (e.g. "small pack", "whole bulb") */
  unitLabelSingular?: string;
  unitLabelPlural?: string;
  /** If recipe uses tbsp/tsp/ml/cup, how many tbsp are in 1 buyingUnit (e.g. 13 tbsp per 200ml pack) */
  tbspPerUnit?: number;
  /** If recipe uses cloves, how many cloves per bulb (default 10) */
  clovesPerBulb?: number;
}

/**
 * Realistic Philippine wet-market (palengke) & sari-sari store unit prices (PHP).
 * All final item estimates are rounded to practical ₱5 increments.
 */
const INGREDIENT_MARKET_SPECS: Record<string, IngredientMarketSpec> = {
  // Karne & Poultry
  pork: { buyingUnit: 'grams', pricePhp: 195, unitSize: 500 },
  chicken: { buyingUnit: 'grams', pricePhp: 120, unitSize: 500 },
  ground_pork: { buyingUnit: 'grams', pricePhp: 170, unitSize: 500 },
  egg: { buyingUnit: 'pcs', pricePhp: 9.5, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  corned_beef: { buyingUnit: 'can', pricePhp: 40, unitSize: 1, unitLabelSingular: 'can', unitLabelPlural: 'cans' },
  chicharon: { buyingUnit: 'pack', pricePhp: 25, unitSize: 1, unitLabelSingular: 'small pack', unitLabelPlural: 'small packs' },

  // Isda & Seafood
  fish: { buyingUnit: 'grams', pricePhp: 185, unitSize: 500 },
  squid: { buyingUnit: 'grams', pricePhp: 210, unitSize: 500 },
  canned_sardines: { buyingUnit: 'can', pricePhp: 25, unitSize: 1, unitLabelSingular: 'can', unitLabelPlural: 'cans' },
  canned_tuna: { buyingUnit: 'can', pricePhp: 40, unitSize: 1, unitLabelSingular: 'can', unitLabelPlural: 'cans' },

  // Gulay & Aromatics
  onion: { buyingUnit: 'pcs', pricePhp: 18, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  garlic: {
    buyingUnit: 'bulb',
    pricePhp: 15,
    unitSize: 1,
    clovesPerBulb: 10,
    unitLabelSingular: 'whole bulb',
    unitLabelPlural: 'whole bulbs',
  },
  tomato: { buyingUnit: 'pcs', pricePhp: 9, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  ginger: { buyingUnit: 'pcs', pricePhp: 15, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  calamansi: { buyingUnit: 'pcs', pricePhp: 2, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  chili: { buyingUnit: 'pcs', pricePhp: 2, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  eggplant: { buyingUnit: 'pcs', pricePhp: 15, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  potato: { buyingUnit: 'pcs', pricePhp: 30, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  carrot: { buyingUnit: 'pcs', pricePhp: 30, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  radish: { buyingUnit: 'pcs', pricePhp: 25, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  sayote: { buyingUnit: 'pcs', pricePhp: 20, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  gabi: { buyingUnit: 'pcs', pricePhp: 20, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  corn: { buyingUnit: 'pcs', pricePhp: 25, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  bell_pepper: { buyingUnit: 'pcs', pricePhp: 25, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  cabbage: { buyingUnit: 'head', pricePhp: 60, unitSize: 1, unitLabelSingular: 'head', unitLabelPlural: 'heads' },
  kangkong: { buyingUnit: 'tali', pricePhp: 20, unitSize: 1, unitLabelSingular: 'tali', unitLabelPlural: 'tali' },
  pechay: { buyingUnit: 'tali', pricePhp: 20, unitSize: 1, unitLabelSingular: 'tali', unitLabelPlural: 'tali' },
  string_beans: { buyingUnit: 'tali', pricePhp: 25, unitSize: 1, unitLabelSingular: 'tali', unitLabelPlural: 'tali' },
  dahon_sili: { buyingUnit: 'tali', pricePhp: 15, unitSize: 1, unitLabelSingular: 'tali', unitLabelPlural: 'tali' },
  spring_onion: { buyingUnit: 'tali', pricePhp: 15, unitSize: 1, unitLabelSingular: 'tali', unitLabelPlural: 'tali' },

  // Sari-Sari Staples & Condiments
  soy_sauce: {
    buyingUnit: 'pack',
    pricePhp: 15,
    unitSize: 1,
    tbspPerUnit: 13,
    unitLabelSingular: 'small pack',
    unitLabelPlural: 'packs',
  },
  vinegar: {
    buyingUnit: 'pack',
    pricePhp: 15,
    unitSize: 1,
    tbspPerUnit: 13,
    unitLabelSingular: 'small pack',
    unitLabelPlural: 'packs',
  },
  fish_sauce: {
    buyingUnit: 'pack',
    pricePhp: 15,
    unitSize: 1,
    tbspPerUnit: 10,
    unitLabelSingular: 'small pack',
    unitLabelPlural: 'packs',
  },
  oyster_sauce: {
    buyingUnit: 'sachet',
    pricePhp: 12,
    unitSize: 1,
    tbspPerUnit: 2,
    unitLabelSingular: 'sachet',
    unitLabelPlural: 'sachets',
  },
  cooking_oil: {
    buyingUnit: 'pouch',
    pricePhp: 25,
    unitSize: 1,
    tbspPerUnit: 16,
    unitLabelSingular: 'pouch',
    unitLabelPlural: 'pouches',
  },
  coconut_milk: {
    buyingUnit: 'pack',
    pricePhp: 35,
    unitSize: 1,
    tbspPerUnit: 13,
    unitLabelSingular: 'pack',
    unitLabelPlural: 'packs',
  },
  sinigang_mix: {
    buyingUnit: 'pack',
    pricePhp: 15,
    unitSize: 1,
    unitLabelSingular: 'pack',
    unitLabelPlural: 'packs',
  },
  bay_leaves: {
    buyingUnit: 'pack',
    pricePhp: 10,
    unitSize: 1,
    unitLabelSingular: 'small pack',
    unitLabelPlural: 'small packs',
  },
  black_pepper: {
    buyingUnit: 'pack',
    pricePhp: 10,
    unitSize: 1,
    tbspPerUnit: 6,
    unitLabelSingular: 'small pack',
    unitLabelPlural: 'small packs',
  },
  salt: {
    buyingUnit: 'pack',
    pricePhp: 10,
    unitSize: 1,
    tbspPerUnit: 12,
    unitLabelSingular: 'small pack',
    unitLabelPlural: 'small packs',
  },
  sugar: {
    buyingUnit: 'pack',
    pricePhp: 15,
    unitSize: 1,
    tbspPerUnit: 16,
    unitLabelSingular: 'small pack',
    unitLabelPlural: 'small packs',
  },
  mayonnaise: {
    buyingUnit: 'pouch',
    pricePhp: 25,
    unitSize: 1,
    tbspPerUnit: 6,
    unitLabelSingular: 'small pouch',
    unitLabelPlural: 'pouches',
  },
  tofu: {
    buyingUnit: 'block',
    pricePhp: 20,
    unitSize: 1,
    unitLabelSingular: 'block',
    unitLabelPlural: 'blocks',
  },
  taro_leaves: {
    buyingUnit: 'pack',
    pricePhp: 25,
    unitSize: 1,
    unitLabelSingular: 'pack',
    unitLabelPlural: 'packs',
  },
  mung_beans: {
    buyingUnit: 'pack',
    pricePhp: 35,
    unitSize: 1,
    tbspPerUnit: 16,
    unitLabelSingular: 'pack (250g)',
    unitLabelPlural: 'packs (250g)',
  },
  rice: {
    buyingUnit: 'grams',
    pricePhp: 55,
    unitSize: 1000,
  },
  peas_raisins: {
    buyingUnit: 'pack',
    pricePhp: 25,
    unitSize: 1,
    tbspPerUnit: 8,
    unitLabelSingular: 'small pack',
    unitLabelPlural: 'small packs',
  },
};

const CATEGORY_FALLBACK_SPECS: Record<PalengkeCategory, IngredientMarketSpec> = {
  Karne: { buyingUnit: 'grams', pricePhp: 175, unitSize: 500 },
  'Isda & Seafood': { buyingUnit: 'grams', pricePhp: 160, unitSize: 500 },
  'Gulay & Prutas': { buyingUnit: 'pcs', pricePhp: 20, unitSize: 1, unitLabelSingular: 'pc', unitLabelPlural: 'pcs' },
  'Sari-Sari Staples': {
    buyingUnit: 'pack',
    pricePhp: 15,
    unitSize: 1,
    tbspPerUnit: 10,
    unitLabelSingular: 'small pack',
    unitLabelPlural: 'packs',
  },
};

export function roundToNearest5(value: number): number {
  if (value <= 0) return 5;
  return Math.max(5, Math.round(value / 5) * 5);
}

/**
 * Parses a numeric token like "1/2", "1.5", "2-3", "2" into a number.
 */
function parseNumericToken(token: string): number | null {
  const cleaned = token.trim();
  if (!cleaned) return null;

  // Range e.g. "2-3" -> use upper bound or midpoint rounded up
  const rangeMatch = cleaned.match(/^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/);
  if (rangeMatch) {
    const a = parseFloat(rangeMatch[1]);
    const b = parseFloat(rangeMatch[2]);
    return (a + b) / 2;
  }

  // Mixed fraction e.g. "1 1/2"
  const mixedMatch = cleaned.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixedMatch) {
    const whole = parseFloat(mixedMatch[1]);
    const num = parseFloat(mixedMatch[2]);
    const den = parseFloat(mixedMatch[3]);
    return den > 0 ? whole + num / den : whole;
  }

  // Simple fraction e.g. "1/2", "1/4", "1/3"
  const fracMatch = cleaned.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fracMatch) {
    const num = parseFloat(fracMatch[1]);
    const den = parseFloat(fracMatch[2]);
    return den > 0 ? num / den : null;
  }

  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Extracts a quantity + unit from a raw recipe ingredient amount string.
 */
export function parseRawIngredientAmount(
  rawAmount: string,
  ingId: string
): ParsedAmount {
  const text = (rawAmount || '').trim().toLowerCase();
  const id = ingId.toLowerCase();

  // Special case: calamansi notes like "3 tbsp (about 6-8 pcs)" or "2 tbsp (about 4 pcs)"
  if (id === 'calamansi') {
    const aboutPcs = text.match(/about\s+(\d+(?:-\d+)?)\s*pcs?/);
    if (aboutPcs) {
      const val = parseNumericToken(aboutPcs[1]) ?? 4;
      return { value: Math.ceil(val), unit: 'pcs' };
    }
    const tbspMatch = text.match(/^(\d+(?:\.\d+)?|\d+\/\d+)\s*tbsp/);
    if (tbspMatch) {
      const tbsp = parseNumericToken(tbspMatch[1]) ?? 1;
      return { value: Math.ceil(tbsp * 2), unit: 'pcs' };
    }
  }

  // Special case: fish with grams in parentheses e.g. "2 medium steaks (approx. 350g)" or "2 medium whole fish (or 300g fillets)"
  if (id === 'fish') {
    const gramsInParen = text.match(/(\d+(?:\.\d+)?)\s*g\b/);
    if (gramsInParen) {
      return { value: parseFloat(gramsInParen[1]), unit: 'grams' };
    }
  }

  // Special case: canned items e.g. "1 can (155g)"
  const canMatch = text.match(/^(\d+(?:\.\d+)?|\d+\/\d+)\s*cans?\b/);
  if (canMatch) {
    return { value: parseNumericToken(canMatch[1]) ?? 1, unit: 'can' };
  }

  // Extract leading number
  const leadingMatch = text.match(
    /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?(?:\s*-\s*\d+(?:\.\d+)?)?)\s*(.*)$/
  );
  const qty = leadingMatch ? parseNumericToken(leadingMatch[1]) ?? 1 : 1;
  const rest = leadingMatch ? leadingMatch[2].trim() : text;

  // Weight: kg / g
  if (/^kg\b|^kilos?\b/.test(rest)) {
    return { value: qty * 1000, unit: 'grams' };
  }
  if (/^g\b|^grams?\b/.test(rest)) {
    return { value: qty, unit: 'grams' };
  }

  // Volume: ml / l
  if (/^ml\b/.test(rest)) {
    return { value: qty, unit: 'ml' };
  }
  if (/^l\b|^liters?\b/.test(rest)) {
    return { value: qty * 1000, unit: 'ml' };
  }

  // Cooking measures: cup / tbsp / tsp / pinch
  if (/^cups?\b/.test(rest)) {
    if (id === 'tomato') return { value: Math.max(1, Math.round(qty * 2)), unit: 'pcs' };
    if (id === 'rice') return { value: qty * 200, unit: 'grams' };
    return { value: qty * 16, unit: 'tbsp' };
  }
  if (/^tbsp\b|^tablespoons?\b/.test(rest)) {
    return { value: qty, unit: 'tbsp' };
  }
  if (/^tsp\b|^teaspoons?\b/.test(rest)) {
    return { value: qty / 3, unit: 'tbsp' };
  }
  if (/^pinch/.test(rest)) {
    return { value: 0.1, unit: 'tbsp' };
  }

  // Cloves (garlic)
  if (/\bcloves?\b/.test(rest)) {
    return { value: qty, unit: 'cloves' };
  }

  // Leafy bundles / tali / bunch
  if (/\b(tali|bundles?|bunch|bunches)\b/.test(rest)) {
    return { value: qty, unit: 'tali' };
  }

  // Packs / sachets / pouches / bottles / blocks / heads
  if (/\b(sachets?)\b/.test(rest)) {
    return { value: qty, unit: 'sachet' };
  }
  if (/\b(pouch|pouches)\b/.test(rest)) {
    return { value: qty, unit: 'pouch' };
  }
  if (/\b(packs?|packets?)\b/.test(rest)) {
    return { value: qty, unit: 'pack' };
  }
  if (/\b(bottles?)\b/.test(rest)) {
    return { value: qty, unit: 'bottle' };
  }
  if (/\b(blocks?)\b/.test(rest)) {
    return { value: qty, unit: 'block' };
  }
  if (/\b(heads?)\b/.test(rest)) {
    return { value: qty, unit: 'head' };
  }

  // Pieces / whole items / thumbs / stalks / sizes (medium, large, small)
  if (
    /\b(pcs?|pieces?|steaks?|stalks?|thumbs?|thumb-sized|medium|large|small|ripe|whole)\b/.test(
      rest
    ) ||
    rest.includes('-inch')
  ) {
    return { value: qty, unit: 'pcs' };
  }

  // Default fallback
  return { value: qty, unit: 'pcs' };
}

function formatWeightGrams(grams: number): string {
  const roundedGrams = Math.max(50, Math.round(grams / 50) * 50);
  if (roundedGrams >= 1000) {
    const kg = roundedGrams / 1000;
    const formatted = Number.isInteger(kg) ? `${kg}` : `${Number(kg.toFixed(2))}`;
    return `${formatted}kg`;
  }
  return `${roundedGrams}g`;
}

function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

/**
 * Given an ingredient and all its parsed occurrences across planned meals,
 * produces a clean palengke buying quantity string and a realistic ~₱ estimate.
 */
export function normalizeAndPriceIngredient(
  ing: Pick<RecipeIngredient, 'id' | 'name'>,
  parsedList: ParsedAmount[],
  category: PalengkeCategory
): { buyingAmount: string; estimatedCostPhp: number } {
  const id = ing.id.toLowerCase();
  const spec = INGREDIENT_MARKET_SPECS[id] ?? CATEGORY_FALLBACK_SPECS[category];

  // Aggregate raw quantities by unit
  const totals: Partial<Record<NormalizedUnitKind, number>> = {};
  for (const p of parsedList) {
    totals[p.unit] = (totals[p.unit] ?? 0) + p.value;
  }

  // 1. Grams / Weight-based items (meats, fish, squid, rice)
  if (spec.buyingUnit === 'grams') {
    let totalGrams = totals.grams ?? 0;
    if (totals.pcs) {
      // e.g. fish in pcs without gram annotation (~250g per medium piece)
      totalGrams += totals.pcs * 250;
    }
    if (totalGrams <= 0) totalGrams = 250;
    const buyingAmount = formatWeightGrams(totalGrams);
    const rawPrice = (totalGrams / spec.unitSize) * spec.pricePhp;
    return {
      buyingAmount,
      estimatedCostPhp: roundToNearest5(rawPrice),
    };
  }

  // 2. Garlic bulbs (from cloves)
  if (spec.buyingUnit === 'bulb') {
    const totalCloves = (totals.cloves ?? 0) + (totals.pcs ?? 0) * 10;
    const perBulb = spec.clovesPerBulb ?? 10;
    const bulbs = Math.max(1, Math.ceil(totalCloves / perBulb));
    const label = pluralize(
      bulbs,
      spec.unitLabelSingular ?? 'whole bulb',
      spec.unitLabelPlural ?? 'whole bulbs'
    );
    return {
      buyingAmount: `${bulbs} ${label}`,
      estimatedCostPhp: roundToNearest5(bulbs * spec.pricePhp),
    };
  }

  // 3. Leafy greens / bundles -> tali
  if (spec.buyingUnit === 'tali') {
    const totalBundles =
      (totals.tali ?? 0) +
      (totals.tbsp ? Math.ceil(totals.tbsp / 16) : 0) +
      (totals.pcs ? Math.ceil(totals.pcs / 3) : 0);
    const taliCount = Math.max(1, Math.ceil(totalBundles));
    return {
      buyingAmount: `${taliCount} tali`,
      estimatedCostPhp: roundToNearest5(taliCount * spec.pricePhp),
    };
  }

  // 4. Head (e.g. cabbage)
  if (spec.buyingUnit === 'head') {
    const totalHeads = Math.max(0.5, totals.head ?? totals.pcs ?? 0.5);
    const roundedHalves = Math.ceil(totalHeads * 2) / 2;
    const buyingAmount =
      roundedHalves === 0.5
        ? '1/2 head'
        : `${roundedHalves} ${pluralize(roundedHalves, 'head', 'heads')}`;
    return {
      buyingAmount,
      estimatedCostPhp: roundToNearest5(roundedHalves * spec.pricePhp),
    };
  }

  // 5. Cans / Blocks
  if (spec.buyingUnit === 'can' || spec.buyingUnit === 'block') {
    const count = Math.max(
      1,
      Math.ceil((totals[spec.buyingUnit] ?? 0) + (totals.pcs ?? 0))
    );
    const singular = spec.unitLabelSingular ?? spec.buyingUnit;
    const plural = spec.unitLabelPlural ?? `${spec.buyingUnit}s`;
    return {
      buyingAmount: `${count} ${pluralize(count, singular, plural)}`,
      estimatedCostPhp: roundToNearest5(count * spec.pricePhp),
    };
  }

  // 6. Packs / Sachets / Pouches / Bottles (condiments & sari-sari staples)
  if (
    spec.buyingUnit === 'pack' ||
    spec.buyingUnit === 'sachet' ||
    spec.buyingUnit === 'pouch' ||
    spec.buyingUnit === 'bottle'
  ) {
    let units =
      (totals.pack ?? 0) +
      (totals.sachet ?? 0) +
      (totals.pouch ?? 0) +
      (totals.bottle ?? 0);

    if (totals.ml) {
      // Standard small pack/can is ~200ml
      units += totals.ml / 200;
    }
    if (totals.tbsp) {
      const tbspPerUnit = spec.tbspPerUnit ?? 12;
      units += totals.tbsp / tbspPerUnit;
    }
    if (totals.grams) {
      units += totals.grams / 100;
    }
    if (totals.pcs) {
      units += totals.pcs / 4;
    }

    const finalCount = Math.max(1, Math.ceil(units));
    const singular = spec.unitLabelSingular ?? spec.buyingUnit;
    const plural = spec.unitLabelPlural ?? `${spec.buyingUnit}s`;
    return {
      buyingAmount: `${finalCount} ${pluralize(finalCount, singular, plural)}`,
      estimatedCostPhp: roundToNearest5(finalCount * spec.pricePhp),
    };
  }

  // 7. Piece-based items (eggs, onions, tomatoes, ginger, calamansi, potatoes, carrots, etc.)
  const totalPcs = Math.max(
    1,
    Math.ceil(
      (totals.pcs ?? 0) +
        (totals.tbsp ? totals.tbsp / 2 : 0) +
        (totals.grams ? totals.grams / 100 : 0)
    )
  );
  const singular = spec.unitLabelSingular ?? 'pc';
  const plural = spec.unitLabelPlural ?? 'pcs';
  return {
    buyingAmount: `${totalPcs} ${pluralize(totalPcs, singular, plural)}`,
    estimatedCostPhp: roundToNearest5((totalPcs / spec.unitSize) * spec.pricePhp),
  };
}
