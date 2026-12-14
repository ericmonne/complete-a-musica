import { GuessScoreResult } from '../types/game';
import { normalizeApostrophes, normalizeWord, stripEditionSuffix } from './normalize';

export const MAX_GUESS_SCORE = 1000;
export const MIN_GUESS_SCORE = 100;
export const HINT_PENALTY_MULTIPLIER = 0.85;

const NOISE_PARENS_REGEX =
  /\s*[([]\s*[^)\]]*\b(?:ao vivo|ac[úu]stic[oa]|acoustic|official(?:\s+(?:hd|4k))?\s*(?:music\s*)?(?:video|audio)|karaoke(?:\s+version)?|remix|live(?:\s+version)?|radio edit|album version|single version|deluxe|remaster(?:ed|izado)?)\b[^)\]]*[)\]]/gi;
const TRAILING_NOISE_REGEX =
  /(?:\s*[-–—]\s*|\s+)(?:ao vivo|ac[úu]stic[oa]|acoustic|official(?:\s+(?:hd|4k))?\s*(?:music\s*)?(?:video|audio)|karaoke(?:\s+version)?|remix|live(?:\s+version)?)\s*$/i;
const PARENS_FEAT_REGEX = /\s*[([]\s*(?:ft\.?|feat\.?|featuring)\s+[^)\]]+[)\]]/gi;
const TRAILING_FEAT_REGEX = /\s+(?:ft\.?|feat\.?|featuring)\s+.+$/i;
const LEADING_TRACK_NUM_REGEX =
  /^(?:\d{1,2}[-–—]\d{1,2}(?:\s*[-–—.)]\s*|\s+)|\d{1,2}\s*[-–—.)](?!\d)\s*)/;
const LEADING_ARTICLE_REGEX = /^(?:the|a|an|o|os|as|el|la|los|las)\s+/i;
const INVERTED_ARTICLE_REGEX = /^(.*?),\s*(The|A|An|Os|As|Los|Las)$/i;
const NOISE_TEXT_REGEX =
  /\b(?:ao vivo|ac[úu]stic[oa]|acoustic|official|karaoke|remix|live|radio edit|album version|single version|deluxe|remaster(?:ed|izado)?|ft\.?|feat\.?|featuring)\b/i;

function getRankLabel(revealedPercentage: number): string {
  if (revealedPercentage <= 10) return 'Ouvido Absoluto';
  if (revealedPercentage <= 25) return 'Mestre Musical';
  if (revealedPercentage <= 50) return 'Bom de Memória';
  if (revealedPercentage <= 75) return 'Na Trave';
  return 'No Detalhe';
}

/**
 * Normalizes apostrophes/spacing and fixes inverted trailing articles such as
 * "Beatles, The" -> "The Beatles" without altering multi-artist collaborations.
 */
export function cleanArtistName(rawArtist: string): string {
  const collapsed = normalizeApostrophes(rawArtist).replace(/\s+/g, ' ').trim();
  const invertedMatch = collapsed.match(INVERTED_ARTICLE_REGEX);
  if (invertedMatch) {
    const main = invertedMatch[1].trim();
    const article = invertedMatch[2].trim();
    if (main) {
      return `${article} ${main}`;
    }
  }
  return collapsed;
}

function addNormalizedForms(target: Set<string>, text: string, minLength = 1): void {
  const norm = normalizeWord(text);
  if (norm.length >= minLength) {
    target.add(norm);
  }
  const withoutArticle = text.replace(LEADING_ARTICLE_REGEX, '').trim();
  const withoutArticleNorm = normalizeWord(withoutArticle);
  if (withoutArticleNorm.length >= minLength) {
    target.add(withoutArticleNorm);
  }
}

function getArtistMatchKeys(artist?: string): string[] {
  if (!artist) return [];
  const keys = new Set<string>();
  const forms = [artist, cleanArtistName(artist)];

  for (const form of forms) {
    addNormalizedForms(keys, form);
    const parts = form.split(/\s*(?:,|&|\+|\bfeat\.?|\bft\.?|\bfeaturing)\s*/i);
    for (const part of parts) {
      addNormalizedForms(keys, part, 3);
    }
  }

  return Array.from(keys);
}

function isArtistSegment(segment: string, artistKeys: readonly string[]): boolean {
  if (artistKeys.length === 0) return false;
  const candidates = new Set<string>();
  addNormalizedForms(candidates, segment);

  for (const c of candidates) {
    for (const key of artistKeys) {
      if (c === key) {
        return true;
      }
      if (
        c.length >= 5 &&
        key.length >= 5 &&
        (c.startsWith(key) || key.startsWith(c)) &&
        Math.min(c.length, key.length) / Math.max(c.length, key.length) >= 0.6
      ) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Calculates the guess-mode score: the smaller the revealed lyrics percentage,
 * the higher the score. Using the artist hint applies a 15% penalty.
 */
export function calculateGuessScore(
  revealedCount: number,
  totalCount: number,
  hintUsed: boolean
): GuessScoreResult {
  const ratio =
    totalCount > 0 ? Math.min(1, Math.max(0, revealedCount / totalCount)) : 1;
  const revealedPercentage = Math.round(ratio * 1000) / 10;
  const baseScore = Math.round(
    MIN_GUESS_SCORE + (MAX_GUESS_SCORE - MIN_GUESS_SCORE) * (1 - ratio)
  );
  const score = hintUsed
    ? Math.round(baseScore * HINT_PENALTY_MULTIPLIER)
    : baseScore;

  return {
    score,
    baseScore,
    revealedPercentage,
    hintPenaltyApplied: hintUsed,
    rankLabel: getRankLabel(revealedPercentage),
  };
}

/**
 * Formats a revealed percentage cleanly in pt-BR style (e.g., "0%", "25%", "12,5%").
 */
export function formatRevealedPercentage(percentage: number): string {
  const clamped = Math.min(100, Math.max(0, percentage));
  if (Number.isInteger(clamped)) {
    return `${clamped}%`;
  }
  return `${clamped.toFixed(1).replace('.', ',')}%`;
}

function stripCatalogNoise(raw: string): string {
  let current = normalizeApostrophes(raw).trim();
  let previous = '';

  while (current !== previous) {
    previous = current;
    current = stripEditionSuffix(current);
    current = current.replace(NOISE_PARENS_REGEX, ' ');
    current = current.replace(PARENS_FEAT_REGEX, ' ');
    current = current.replace(TRAILING_FEAT_REGEX, '');
    current = current.replace(TRAILING_NOISE_REGEX, '');
    current = current.replace(/\s+/g, ' ').trim();
  }

  return current;
}

function stripArtistSegments(raw: string, artistKeys: readonly string[]): string {
  let current = raw.trim();

  for (let i = 0; i < 5; i++) {
    const prev = current;

    // Strip leading numeric track numbers (e.g., "01-03 " or "16-")
    const withoutNum = current.replace(LEADING_TRACK_NUM_REGEX, '').trim();
    if (withoutNum && normalizeWord(withoutNum).length > 0) {
      current = withoutNum;
    }

    if (artistKeys.length > 0) {
      const spacedMatch = current.match(/^(.+?)\s+[-–—:]\s+(.+)$/);
      if (spacedMatch) {
        const left = spacedMatch[1].trim();
        const right = spacedMatch[2].trim();
        if (isArtistSegment(left, artistKeys) && normalizeWord(right).length > 0) {
          current = right;
          continue;
        }
      }

      const tightLeftMatch = current.match(/^([^-–—:]+?)\s*[-–—:]\s*(.+)$/);
      if (tightLeftMatch) {
        const left = tightLeftMatch[1].trim();
        const right = tightLeftMatch[2].trim();
        if (isArtistSegment(left, artistKeys) && normalizeWord(right).length > 0) {
          current = right;
          continue;
        }
      }

      const rightSepIdx = Math.max(
        current.lastIndexOf(' - '),
        current.lastIndexOf(' – '),
        current.lastIndexOf(' — ')
      );
      if (rightSepIdx > 0) {
        const left = current.slice(0, rightSepIdx).trim();
        const right = current.slice(rightSepIdx + 3).trim();
        if (isArtistSegment(right, artistKeys) && normalizeWord(left).length > 0) {
          current = left;
          continue;
        }
      }

      const tightRightMatch = current.match(/^(.+?)\s*[-–—]\s*([^-–—]+)$/);
      if (tightRightMatch) {
        const left = tightRightMatch[1].trim();
        const right = tightRightMatch[2].trim();
        if (isArtistSegment(right, artistKeys) && normalizeWord(left).length > 0) {
          current = left;
          continue;
        }
      }
    }

    if (current === prev) {
      break;
    }
  }

  return current;
}

/**
 * Strips artist prefixes/suffixes, track numbers, and catalog edition noise
 * so only the song title remains, while preserving legitimate hyphenated words.
 */
export function cleanSongTitle(rawTitle: string, artist?: string): string {
  const artistKeys = getArtistMatchKeys(artist);
  const stepNoise = stripCatalogNoise(rawTitle);
  const stepArtist = stripArtistSegments(stepNoise, artistKeys);
  const cleaned = stripCatalogNoise(stepArtist);

  return cleaned && normalizeWord(cleaned).length > 0
    ? cleaned
    : rawTitle.trim();
}

function addNormalizedWithConjunctions(target: Set<string>, rawText: string): void {
  const base = normalizeWord(rawText);
  if (base) {
    target.add(base);
  }

  if (/[&+]/.test(rawText)) {
    const withAnd = normalizeWord(rawText.replace(/[&+]/g, ' and '));
    const withE = normalizeWord(rawText.replace(/[&+]/g, ' e '));
    if (withAnd) target.add(withAnd);
    if (withE) target.add(withE);
  }
}

function addCandidateAndWithoutArticle(target: Set<string>, rawText: string): void {
  addNormalizedWithConjunctions(target, rawText);

  const withoutArticle = rawText.replace(LEADING_ARTICLE_REGEX, '').trim();
  if (withoutArticle && normalizeWord(withoutArticle).length >= 5) {
    addNormalizedWithConjunctions(target, withoutArticle);
  }
}

/**
 * Generates normalized title variants accepted as valid answers for a song.
 */
export function getAcceptedTitleVariants(title: string, artist?: string): string[] {
  const artistKeys = getArtistMatchKeys(artist);
  const cleaned = cleanSongTitle(title, artist);
  const stepNoise = stripCatalogNoise(title);

  const variants = new Set<string>();
  addCandidateAndWithoutArticle(variants, cleaned);

  // Also keep noise-cleaned title if it does not simply duplicate an artist-stripped change
  if (stepNoise && stepNoise !== cleaned && !artistKeys.length) {
    addCandidateAndWithoutArticle(variants, stepNoise);
  }

  // Variant without parenthetical/bracketed subtitles when outer part >= 3 normalized chars
  const withoutParens = cleaned
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (normalizeWord(withoutParens).length >= 3) {
    addCandidateAndWithoutArticle(variants, withoutParens);
  }

  // Variant from parenthetical/bracketed content if not noise and >= 5 normalized chars
  const parenRegex = /\(([^)]+)\)|\[([^\]]+)\]/g;
  let match: RegExpExecArray | null;
  while ((match = parenRegex.exec(cleaned)) !== null) {
    const inner = (match[1] ?? match[2] ?? '').trim();
    if (!inner || NOISE_TEXT_REGEX.test(inner)) {
      continue;
    }
    if (normalizeWord(inner).length >= 5) {
      addCandidateAndWithoutArticle(variants, inner);
    }
  }

  // Never allow artist key alone unless the cleaned title itself equals that key
  const cleanedNorm = normalizeWord(cleaned);
  for (const artistKey of artistKeys) {
    if (artistKey && cleanedNorm !== artistKey) {
      variants.delete(artistKey);
    }
  }

  return Array.from(variants).filter(Boolean);
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) {
    prev[j] = j;
  }

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const chA = a[i - 1];
    for (let j = 1; j <= n; j++) {
      const cost = chA === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }

  return prev[n];
}

function buildGuessCandidates(guess: string, artistKeys: readonly string[]): string[] {
  const trimmed = normalizeApostrophes(guess).trim();
  if (!trimmed) return [];

  const candidates = new Set<string>();
  addCandidateAndWithoutArticle(candidates, trimmed);

  if (artistKeys.length > 0) {
    const withoutArtist = stripArtistSegments(trimmed, artistKeys);
    if (withoutArtist && withoutArtist !== trimmed) {
      addCandidateAndWithoutArticle(candidates, withoutArtist);
    }
  }

  return Array.from(candidates).filter(Boolean);
}

/**
 * Checks whether the player's guess matches the song title, handling accents,
 * punctuation, subtitles, edition/artist suffixes, and small typos on longer titles.
 */
export function isSongTitleMatch(
  guess: string,
  title: string,
  artist?: string
): boolean {
  const normalizedGuess = normalizeWord(guess);
  if (!normalizedGuess) {
    return false;
  }

  const artistKeys = getArtistMatchKeys(artist);
  const acceptedVariants = getAcceptedTitleVariants(title, artist);
  if (acceptedVariants.length === 0) {
    return false;
  }

  if (
    artistKeys.includes(normalizedGuess) &&
    !acceptedVariants.includes(normalizedGuess)
  ) {
    return false;
  }

  const guessCandidates = buildGuessCandidates(guess, artistKeys);

  for (const g of guessCandidates) {
    for (const v of acceptedVariants) {
      if (g === v) {
        return true;
      }
      if (g.length >= 5 && v.length >= 6) {
        const maxDist = v.length >= 12 ? 2 : 1;
        if (
          Math.abs(g.length - v.length) <= maxDist &&
          levenshteinDistance(g, v) <= maxDist
        ) {
          return true;
        }
      }
    }
  }

  return false;
}
