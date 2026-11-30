import { HeatLevel, RecipeStep, RecipeTroubleshooting } from '../types';

export interface OnlineRecipeLookupResult {
  steps: RecipeStep[];
  troubleshooting: RecipeTroubleshooting[];
  source: 'themealdb' | 'wikipedia' | 'fallback';
  sourceLabel: string;
  existsOnline: boolean;
  summary?: string;
}

const FOOD_KEYWORDS = [
  'dish',
  'recipe',
  'cuisine',
  'food',
  'stew',
  'soup',
  'noodle',
  'rice',
  'meat',
  'pork',
  'chicken',
  'beef',
  'fish',
  'shrimp',
  'vegetable',
  'curry',
  'fried',
  'grilled',
  'roasted',
  'baked',
  'cooked',
  'sauce',
  'filipino',
  'ulam',
  'adobo',
  'sinigang',
  'dessert',
  'cake',
  'pasta',
  'salad',
  'broth',
  'simmer',
  'marinate',
  'sauté',
  'saute',
  'coconut milk',
  'soy sauce',
];

function inferHeatLevel(text: string): HeatLevel {
  const lower = text.toLowerCase();
  if (lower.includes('simmer') || lower.includes('low heat') || lower.includes('gentle')) {
    return 'Low';
  }
  if (lower.includes('boil') || lower.includes('high heat') || lower.includes('sear') || lower.includes('fry')) {
    return 'Medium-High';
  }
  if (lower.includes('serve') || lower.includes('garnish') || lower.includes('turn off') || lower.includes('prep') || lower.includes('chop')) {
    return lower.includes('serve') || lower.includes('garnish') ? 'Off' : 'Medium';
  }
  return 'Medium';
}

function inferSensoryCue(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('garlic') || lower.includes('onion') || lower.includes('saute') || lower.includes('sauté') || lower.includes('gisa')) {
    return 'Fragrant aroma and onions turn translucent';
  }
  if (lower.includes('brown') || lower.includes('sear')) {
    return 'Lightly browned edges and sizzling sound';
  }
  if (lower.includes('simmer') || lower.includes('tender')) {
    return 'Gentle bubbles and tender texture when pierced';
  }
  if (lower.includes('boil')) {
    return 'Steady rolling boil';
  }
  if (lower.includes('serve')) {
    return 'Rich aroma, hot and ready to serve';
  }
  return 'Evenly cooked with balanced aroma';
}

function parseInstructionsToSteps(rawInstructions: string): RecipeStep[] {
  const normalized = rawInstructions
    .replace(/\r\n/g, '\n')
    .replace(/\bSTEP\s+\d+\b[:.]?/gi, '\n')
    .replace(/^\d+[.)]\s*/gm, '');

  let chunks = normalized
    .split(/\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 12);

  // If instructions came as one big paragraph, split into 2-sentence groups
  if (chunks.length <= 1) {
    const sentences = rawInstructions
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 10);
    chunks = [];
    for (let i = 0; i < sentences.length; i += 2) {
      chunks.push(sentences.slice(i, i + 2).join(' '));
    }
  }

  return chunks.slice(0, 8).map((instruction, idx) => ({
    stepNumber: idx + 1,
    instruction,
    heatLevel: inferHeatLevel(instruction),
    sensoryCue: inferSensoryCue(instruction),
    timerSeconds: 0,
  }));
}

function buildIngredientAwareSteps(
  dishName: string,
  ingredients: string[],
  contextSnippet?: string
): RecipeStep[] {
  const cleanIngs = ingredients.map((i) => i.trim()).filter(Boolean);
  const aromatics = cleanIngs.filter((i) =>
    /garlic|onion|ginger|tomato|scallion|leek|shallot|chili|pepper|bawang|sibuyas|luya|kamatis/i.test(i)
  );
  const liquidsOrSauces = cleanIngs.filter((i) =>
    /water|broth|stock|soy|vinegar|gata|coconut|milk|sauce|patis|bagoong|cream|wine|juice/i.test(i)
  );
  const mains = cleanIngs.filter(
    (i) => !aromatics.includes(i) && !liquidsOrSauces.includes(i)
  );

  const ingList = cleanIngs.length > 0 ? cleanIngs.join(', ') : 'your main ingredients and aromatics';
  const aromText = aromatics.length > 0 ? aromatics.join(', ') : 'garlic, onions, and aromatics';
  const mainText = mains.length > 0 ? mains.join(', ') : `the main ingredients for ${dishName}`;
  const liquidText =
    liquidsOrSauces.length > 0
      ? liquidsOrSauces.join(', ')
      : 'your cooking liquid or sauce';

  const introPrefix = contextSnippet ? `${contextSnippet} ` : '';

  return [
    {
      stepNumber: 1,
      instruction: `${introPrefix}Prepare and portion all ingredients for ${dishName}: ${ingList}. Wash produce, pat proteins dry, and slice evenly for uniform cooking.`,
      heatLevel: 'Off',
      sensoryCue: 'All ingredients prepped and within reach of the stove',
      timerSeconds: 0,
    },
    {
      stepNumber: 2,
      instruction: `Heat cooking oil in a pan over medium heat. Sauté ${aromText} until fragrant and lightly softened.`,
      heatLevel: 'Medium',
      sensoryCue: 'Aromatics turn translucent and smell savory',
      timerSeconds: 180,
    },
    {
      stepNumber: 3,
      instruction: `Add ${mainText} to the pan and sear or stir-fry for 3–5 minutes so the flavors meld and edges lightly brown.`,
      heatLevel: 'Medium-High',
      sensoryCue: 'Edges lightly browned and juices begin to release',
      timerSeconds: 300,
    },
    {
      stepNumber: 4,
      instruction: `Pour in ${liquidText}, lower the heat to a gentle simmer, and cook covered or uncovered until tender and well-blended.`,
      heatLevel: 'Low',
      sensoryCue: 'Gentle bubbles and ingredients are fork-tender',
      timerSeconds: 600,
    },
    {
      stepNumber: 5,
      instruction: `Taste and adjust seasoning with salt, pepper, or umami seasonings as needed. Turn off heat and serve ${dishName} hot with steamed rice.`,
      heatLevel: 'Off',
      sensoryCue: 'Balanced savory flavor and steaming hot',
      timerSeconds: 0,
    },
  ];
}

export function buildEmergencyRescues(
  dishName: string,
  ingredients: string[],
  contextText = ''
): RecipeTroubleshooting[] {
  const combined = `${dishName} ${ingredients.join(' ')} ${contextText}`.toLowerCase();
  const rescues: RecipeTroubleshooting[] = [];

  if (/gata|coconut|bicol|laing|curry|ginataan/.test(combined)) {
    rescues.push({
      issue: 'Coconut milk (gata) curdled or separated',
      fix: 'Lower heat immediately to the lowest setting, stir in 2–3 tbsp warm water or extra coconut cream, and whisk gently until smooth.',
    });
  }

  if (/chili|sili|spicy|bicol|sisig/.test(combined)) {
    rescues.push({
      issue: 'Dish turned out too spicy',
      fix: 'Balance the heat by stirring in a splash of coconut milk, sugar, calamansi juice, or extra sautéed tomatoes/onions.',
    });
  }

  if (/sinigang|soup|tinola|nilaga|broth|sabaw|caldo/.test(combined)) {
    rescues.push({
      issue: 'Broth is too sour or too salty',
      fix: 'Add 1/2 cup hot water and a few slices of potato or radish; simmer 5 minutes to absorb excess salt or tartness.',
    });
  } else {
    rescues.push({
      issue: 'Dish turned out too salty',
      fix: 'Add a splash of water or unsalted broth plus a pinch of sugar or squeeze of calamansi/vinegar to balance the saltiness.',
    });
  }

  if (/fry|fried|crispy|lechon|lumpia|pork|chicken/.test(combined)) {
    rescues.push({
      issue: 'Outside is browning too fast while inside is undercooked',
      fix: 'Drop heat to Medium-Low, cover the pan briefly for 3–4 minutes so steam finishes the inside, then uncover to re-crisp.',
    });
  }

  rescues.push({
    issue: 'Sauce is too watery / thin',
    fix: 'Simmer uncovered for 3–5 minutes to reduce, or stir in a slurry of 1 tsp cornstarch dissolved in 2 tbsp cold water.',
  });

  rescues.push({
    issue: 'Bottom of the pan started to scorch',
    fix: 'Do NOT scrape the burnt bottom. Immediately transfer the top unburned portion to a clean pot and add a splash of water/broth.',
  });

  return rescues.slice(0, 4);
}

async function fetchWithTimeout(url: string, timeoutMs = 5500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Looks up step-by-step cooking instructions and instant emergency rescues
 * on the internet (TheMealDB first, then Wikipedia food validation +
 * ingredient-aware cooking steps).
 */
export async function fetchOnlineRecipeSteps(
  dishName: string,
  ingredients: string[]
): Promise<OnlineRecipeLookupResult> {
  const trimmed = dishName.trim();
  const cleanIngs = ingredients.map((i) => i.trim()).filter(Boolean);

  if (!trimmed || trimmed.length < 2) {
    return {
      steps: buildIngredientAwareSteps('Custom Ulam', cleanIngs),
      troubleshooting: buildEmergencyRescues('Custom Ulam', cleanIngs),
      source: 'fallback',
      sourceLabel: 'Kusina Guide',
      existsOnline: false,
    };
  }

  // 1. Try TheMealDB free public recipe API by dish name
  try {
    const res = await fetchWithTimeout(
      `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(trimmed)}`
    );
    if (res.ok) {
      const data = await res.json();
      const meal = data?.meals?.[0];
      if (meal?.strInstructions) {
        const parsed = parseInstructionsToSteps(meal.strInstructions);
        if (parsed.length >= 2) {
          const steps = [...parsed];
          if (cleanIngs.length > 0) {
            steps[0] = {
              ...steps[0],
              instruction: `Using your ingredients (${cleanIngs.join(', ')}): ${steps[0].instruction}`,
            };
          }
          return {
            steps,
            troubleshooting: buildEmergencyRescues(trimmed, cleanIngs, meal.strInstructions),
            source: 'themealdb',
            sourceLabel: `Online Recipe (${meal.strMeal})`,
            existsOnline: true,
            summary: meal.strArea ? `${meal.strArea} · ${meal.strCategory || 'Dish'}` : undefined,
          };
        }
      }
    }
  } catch {
    // Fall through to Wikipedia / fallback
  }

  // 2. Try Wikipedia search to verify dish exists & get context
  let networkSucceeded = false;
  try {
    const wikiRes = await fetchWithTimeout(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        `${trimmed} dish OR recipe OR food`
      )}&format=json&origin=*&srlimit=3`
    );
    if (wikiRes.ok) {
      networkSucceeded = true;
      const wikiJson = await wikiRes.json();
      const hits: { title?: string; snippet?: string }[] = wikiJson?.query?.search || [];

      const dishTokens = trimmed
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => t.length >= 3);

      const matchingHit = hits.find((h) => {
        const titleLower = String(h.title || '').toLowerCase();
        const snippetLower = String(h.snippet || '').replace(/<[^>]+>/g, '').toLowerCase();
        const combined = `${titleLower} ${snippetLower}`;
        const hasFoodWord = FOOD_KEYWORDS.some((kw) => combined.includes(kw));
        const hasDishToken =
          dishTokens.length === 0 || dishTokens.some((tok) => combined.includes(tok));
        return hasFoodWord && hasDishToken;
      });

      if (matchingHit) {
        const cleanSnippet = String(matchingHit.snippet || '').replace(/<[^>]+>/g, '').trim();
        const steps = buildIngredientAwareSteps(trimmed, cleanIngs);
        return {
          steps,
          troubleshooting: buildEmergencyRescues(trimmed, cleanIngs, cleanSnippet),
          source: 'wikipedia',
          sourceLabel: `Online Dish Guide (${matchingHit.title})`,
          existsOnline: true,
          summary: cleanSnippet,
        };
      }
    }
  } catch {
    // Offline fallback
  }

  return {
    steps: buildIngredientAwareSteps(trimmed, cleanIngs),
    troubleshooting: buildEmergencyRescues(trimmed, cleanIngs),
    source: 'fallback',
    sourceLabel: 'Kusina Step-by-Step Guide',
    existsOnline: !networkSucceeded,
  };
}
