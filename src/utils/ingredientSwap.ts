export interface ActiveSwap {
  ingredientId: string;
  originalName: string;
  substituteName: string;
}

const STRIP_PREFIXES = new Set([
  'canned',
  'large',
  'medium',
  'small',
  'fresh',
  'ripe',
  'long',
  'dried',
  'whole',
  'ground',
  'cracked',
  'sauteed',
  'sautéed',
  'beaten',
  'minced',
  'diced',
  'sliced',
  'chopped',
  'cooking',
  'red',
  'yellow',
  'white',
  'brown',
  'green',
  'firm',
  'soft',
  'lean',
  'boneless',
  'skinless',
  'cane',
  'pure',
  'raw',
  'frozen',
  'instant',
  'sweet',
  'young',
  'baby',
  'dark',
  'crushed',
  'hard-boiled',
]);

const STRIP_SUFFIXES = new Set([
  'cuts',
  'cut',
  'thighs',
  'thigh',
  'drumsticks',
  'drumstick',
  'breast',
  'breasts',
  'steaks',
  'steak',
  'chops',
  'chop',
  'belly',
  'ribs',
  'rib',
  'mask',
  'flakes',
  'flake',
  'noodles',
  'noodle',
  'root',
  'roots',
]);

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function addPluralVariants(candidates: Set<string>): void {
  for (const c of Array.from(candidates)) {
    if (c.endsWith('ies') && c.length > 4) {
      candidates.add(c.slice(0, -3) + 'y');
    } else if (c.endsWith('oes') && c.length > 4) {
      candidates.add(c.slice(0, -2));
    } else if (c.endsWith('s') && !c.endsWith('ss') && c.length > 3) {
      candidates.add(c.slice(0, -1));
    } else if (!c.endsWith('s')) {
      candidates.add(c + 's');
      if (c.endsWith('o')) {
        candidates.add(c + 'es');
      }
    }
  }
}

/**
 * Generates candidate phrases that may appear in recipe step instructions for a
 * given ingredient name (e.g. "Canned Sardines in Tomato Sauce" -> "can of sardines", "sardines").
 */
export function buildIngredientMatchCandidates(originalName: string): string[] {
  const candidates = new Set<string>();
  const clean = originalName.trim();
  if (!clean) return [];

  candidates.add(clean);

  // Extract parenthetical aliases, e.g. "Firm Tofu (Tokwa)" -> "Tokwa"
  for (const match of clean.matchAll(/\(([^)]+)\)/g)) {
    const alias = match[1].trim();
    if (alias.length >= 3) {
      candidates.add(alias);
    }
  }

  const noParen = clean.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  if (noParen.length >= 3) {
    candidates.add(noParen);
  }

  // Strip trailing qualifiers like "in Tomato Sauce", "for Frying", "on the Cob"
  const noTrailing = noParen
    .replace(/\s+(?:in|for|with|on\s+the)\s+.+$/i, '')
    .trim();
  if (noTrailing.length >= 3) {
    candidates.add(noTrailing);
  }

  // Split alternatives joined by "or", "/", or "&"
  const baseForms = new Set<string>([noParen, noTrailing]);
  for (const form of [noParen, noTrailing]) {
    if (/\s+(?:or|&)\s+|\s*\/\s*/i.test(form)) {
      const splitParts = form
        .split(/\s+(?:or|&)\s+|\s*\/\s*/i)
        .map((p) => p.trim())
        .filter(Boolean);

      for (const part of splitParts) {
        if (!STRIP_PREFIXES.has(part.toLowerCase()) && part.length >= 3) {
          baseForms.add(part);
        }
      }

      // Combine shared trailing noun for phrases like "Red or Yellow Onion" -> "Red Onion", "Onion"
      if (splitParts.length >= 2) {
        const lastWords = splitParts[splitParts.length - 1].split(/\s+/);
        if (lastWords.length > 1 && splitParts[0].split(/\s+/).length === 1) {
          const sharedNoun = lastWords.slice(1).join(' ');
          baseForms.add(`${splitParts[0]} ${sharedNoun}`);
          if (sharedNoun.length >= 3) {
            baseForms.add(sharedNoun);
          }
        }
      }
    }
  }

  for (const form of baseForms) {
    if (form.length >= 3) {
      candidates.add(form);
    }

    // Strip leading descriptors (e.g. "Canned Sardines" -> "Sardines", "Large Eggs" -> "Eggs")
    const words = form.split(/\s+/);
    let startIdx = 0;
    while (
      startIdx < words.length - 1 &&
      STRIP_PREFIXES.has(words[startIdx].toLowerCase())
    ) {
      startIdx++;
      const rest = words.slice(startIdx).join(' ');
      if (rest.length >= 3) {
        candidates.add(rest);
      }
    }

    // Strip trailing cut/form words when leaving a distinct core noun (e.g. "Chicken Cuts" -> "Chicken")
    const coreWords = words.slice(startIdx);
    while (
      coreWords.length > 1 &&
      STRIP_SUFFIXES.has(coreWords[coreWords.length - 1].toLowerCase())
    ) {
      coreWords.pop();
      const core = coreWords.join(' ');
      if (core.length >= 4) {
        candidates.add(core);
      }
    }

    // For canned ingredients, also match "can of <core>" / "cans of <core>"
    if (/^canned\s+/i.test(clean)) {
      const core = words
        .filter((w) => !STRIP_PREFIXES.has(w.toLowerCase()))
        .join(' ');
      if (core.length >= 3) {
        candidates.add(`can of ${core}`);
        candidates.add(`cans of ${core}`);
      }
    }
  }

  addPluralVariants(candidates);

  return Array.from(candidates)
    .filter((s) => s.length >= 3)
    .sort((a, b) => b.length - a.length);
}

/**
 * Applies all active ingredient swaps to step instructions or sensory cues in a
 * single regex pass so longer matches take precedence and substituted text is
 * never double-replaced.
 */
export function applyIngredientSwapsToText(
  text: string,
  swaps: Record<string, ActiveSwap>
): string {
  const swapList = Object.values(swaps);
  if (swapList.length === 0 || !text) return text;

  const replacementMap = new Map<string, string>();
  const allTerms: string[] = [];

  for (const swap of swapList) {
    const candidates = buildIngredientMatchCandidates(swap.originalName);
    for (const term of candidates) {
      const key = term.toLowerCase();
      if (!replacementMap.has(key)) {
        replacementMap.set(key, swap.substituteName);
        allTerms.push(term);
      }
    }
  }

  if (allTerms.length === 0) return text;

  allTerms.sort((a, b) => b.length - a.length);
  const combinedRegex = new RegExp(
    `\\b(?:${allTerms.map(escapeRegex).join('|')})\\b`,
    'gi'
  );

  return text.replace(combinedRegex, (match) => {
    return replacementMap.get(match.toLowerCase()) ?? match;
  });
}
