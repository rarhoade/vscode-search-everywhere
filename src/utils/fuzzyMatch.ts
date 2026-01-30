export interface FuzzyMatchResult {
  score: number;
  matches: number[];
}

const WORD_SEPARATORS_PATTERN = /[_\-\s]+/g;
const HAS_WORD_SEPARATORS = /[_\-\s]/;

/**
 * Normalize a pattern by removing word separators (underscores, hyphens, spaces).
 * Example: "find_by_constraints" → "findbyconstraints"
 */
export function normalizePattern(pattern: string): string {
  return pattern.replace(WORD_SEPARATORS_PATTERN, '');
}

/**
 * Tokenize a pattern into words by splitting on word separators.
 * Example: "find_by_constraints" → ["find", "by", "constraints"]
 */
export function tokenizePattern(pattern: string): string[] {
  return pattern.split(WORD_SEPARATORS_PATTERN).filter((word) => word.length > 0);
}

/**
 * Find word boundary positions in text (camelCase, snake_case, etc.).
 * Returns array of indices where new words start.
 * Example: "FindByConstraints" → [0, 4, 6] (positions of F, B, C)
 */
export function findWordBoundaries(text: string): number[] {
  const boundaries: number[] = [];

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const prevChar = i > 0 ? text[i - 1] : '';

    // Start of string is always a boundary
    if (i === 0) {
      boundaries.push(i);
      continue;
    }

    // After path separators (/, \, .)
    if (prevChar === '/' || prevChar === '\\' || prevChar === '.') {
      boundaries.push(i);
      continue;
    }

    // After word separators (_, -, space)
    if (prevChar === '_' || prevChar === '-' || prevChar === ' ') {
      boundaries.push(i);
      continue;
    }

    // CamelCase boundary: lowercase followed by uppercase, or letter followed by uppercase
    const isUpperCase = char === char.toUpperCase() && char !== char.toLowerCase();
    const prevIsLower = prevChar === prevChar.toLowerCase() && prevChar !== prevChar.toUpperCase();
    if (isUpperCase && prevIsLower) {
      boundaries.push(i);
    }
  }

  return boundaries;
}

/**
 * Try to match pattern tokens against word boundaries in text.
 * Each token must start at a word boundary in the target.
 * Returns match result or null if no match.
 */
function matchTokensAtBoundaries(
  tokens: string[],
  text: string,
  boundaries: number[]
): FuzzyMatchResult | null {
  if (tokens.length === 0) {
    return null;
  }

  const textLower = text.toLowerCase();
  const matches: number[] = [];
  let score = 0;
  let boundaryIdx = 0;
  let consecutiveBonus = 0;

  for (const token of tokens) {
    const tokenLower = token.toLowerCase();
    let matched = false;

    // Find a boundary where this token can match
    while (boundaryIdx < boundaries.length) {
      const startPos = boundaries[boundaryIdx];

      // Check if the token matches starting at this boundary
      let tokenMatches = true;
      for (let i = 0; i < tokenLower.length; i++) {
        if (startPos + i >= textLower.length || textLower[startPos + i] !== tokenLower[i]) {
          tokenMatches = false;
          break;
        }
      }

      if (tokenMatches) {
        // Record all matched positions
        for (let i = 0; i < tokenLower.length; i++) {
          const pos = startPos + i;
          matches.push(pos);

          // Scoring
          if (i === 0) {
            score += 10; // Token start at boundary
          }

          // Consecutive match bonus within token
          if (matches.length > 1 && matches[matches.length - 2] === pos - 1) {
            consecutiveBonus += 3;
            score += consecutiveBonus;
          } else {
            consecutiveBonus = 0;
          }

          score += 1; // Base score for each match
        }

        boundaryIdx++;
        matched = true;
        break;
      }

      boundaryIdx++;
    }

    if (!matched) {
      return null; // Could not match this token at any remaining boundary
    }
  }

  // Bonus for matching all tokens at word boundaries
  score += tokens.length * 5;

  // Penalize longer strings
  score -= text.length * 0.1;

  return { score, matches };
}

/**
 * Core character-by-character fuzzy matching algorithm.
 */
function fuzzyMatchCore(pattern: string, text: string): FuzzyMatchResult | null {
  const patternLower = pattern.toLowerCase();
  const textLower = text.toLowerCase();

  let patternIdx = 0;
  let textIdx = 0;
  const matches: number[] = [];
  let score = 0;
  let consecutiveBonus = 0;

  while (patternIdx < patternLower.length && textIdx < textLower.length) {
    if (patternLower[patternIdx] === textLower[textIdx]) {
      matches.push(textIdx);

      // Scoring bonuses
      if (textIdx === 0) {
        score += 10; // Start of string
      } else if (text[textIdx - 1] === '/' || text[textIdx - 1] === '\\' || text[textIdx - 1] === '.') {
        score += 8; // After path separator or dot
      } else if (text[textIdx - 1] === '_' || text[textIdx - 1] === '-') {
        score += 5; // After word separator
      } else if (text[textIdx] === text[textIdx].toUpperCase() && text[textIdx] !== text[textIdx].toLowerCase()) {
        score += 5; // Camel case boundary
      }

      // Consecutive match bonus
      if (matches.length > 1 && matches[matches.length - 2] === textIdx - 1) {
        consecutiveBonus += 3;
        score += consecutiveBonus;
      } else {
        consecutiveBonus = 0;
      }

      score += 1; // Base score for each match
      patternIdx++;
    }
    textIdx++;
  }

  if (patternIdx !== patternLower.length) {
    return null; // Pattern not fully matched
  }

  // Penalize longer strings (prefer shorter matches)
  score -= text.length * 0.1;

  return { score, matches };
}

export function fuzzyMatch(pattern: string, text: string): FuzzyMatchResult | null {
  // Check if pattern contains word separators
  const hasWordSeparators = HAS_WORD_SEPARATORS.test(pattern);

  if (!hasWordSeparators) {
    // No separators - use standard fuzzy matching
    return fuzzyMatchCore(pattern, text);
  }

  // Pattern has word separators - try multiple matching strategies
  const boundaries = findWordBoundaries(text);
  const tokens = tokenizePattern(pattern);
  const results: FuzzyMatchResult[] = [];

  // Strategy 1: Match tokens at word boundaries
  // e.g., "find_by_constraints" matches "FindByConstraints" at word boundaries
  if (tokens.length > 0) {
    const tokenResult = matchTokensAtBoundaries(tokens, text, boundaries);
    if (tokenResult) {
      results.push(tokenResult);
    }
  }

  // Strategy 2: Match normalized pattern (separators stripped) with core fuzzy
  // e.g., "find_by_constraints" → "findbyconstraints" matches "FindByConstraints"
  const normalizedPattern = normalizePattern(pattern);
  if (normalizedPattern.length > 0) {
    const normalizedResult = fuzzyMatchCore(normalizedPattern, text);
    if (normalizedResult) {
      results.push(normalizedResult);
    }
  }

  // Return the best result (highest score)
  if (results.length === 0) {
    return null;
  }

  return results.reduce((best, current) => (current.score > best.score ? current : best));
}

export function sortByFuzzyScore<T>(
  items: T[],
  getText: (item: T) => string,
  pattern: string
): T[] {
  if (!pattern) {
    return items;
  }

  const scored = items
    .map((item) => ({
      item,
      result: fuzzyMatch(pattern, getText(item)),
    }))
    .filter((x) => x.result !== null)
    .sort((a, b) => b.result!.score - a.result!.score);

  return scored.map((x) => x.item);
}
