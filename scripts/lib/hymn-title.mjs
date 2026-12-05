/**
 * Display title for a hymn: consistent title case, applied once when the
 * library is generated (scripts/generate-hymns-data.mjs), so the app never
 * re-formats titles while rendering. The source title is kept alongside it
 * (Hymn.sourceTitle) and the Markdown source is never changed.
 *
 * Rules:
 *  - A title written in capitals ("AND CAN IT BE") is re-cased word by word.
 *    In a mixed-case title, words written in capitals or with inner capitals
 *    are kept as written (deliberate capitalisation).
 *  - Small words (articles, short conjunctions and prepositions; Spanish
 *    de/del/la/el/y/... for the Spanish hymns) are lowercase, except as the
 *    first or last word or right after ":", "!", "?", "." or a dash.
 *  - Everything else starts with a capital: "Glory to His Name".
 *  - Always kept: "I" and "O"; Roman numerals (II, IV, IX ...); acronyms
 *    without vowels ("LR"); single spelled-out letters ("B-I-B-L-E").
 *  - Punctuation, apostrophes ("I'm", "O'er"), hyphens and accents are kept;
 *    only letter case ever changes.
 */

const SMALL_WORDS = new Set([
  // English
  "a", "an", "the", "and", "but", "or", "nor", "for", "of", "in", "on", "at", "to", "by", "as",
  // Spanish (hymns 40001-40011)
  "de", "del", "la", "las", "el", "los", "y", "al", "en", "con",
]);

const ROMAN_NUMERAL = /^(?=[IVX]{2,}$)X{0,3}(IX|IV|V?I{0,3})$/;
const LETTER = /\p{L}/u;
const UPPER = /\p{Lu}/u;
const LOWER = /\p{Ll}/u;
const VOWEL = /[AEIOUYÁÉÍÓÚÜ]/i;

/** True when the title is written in capitals (allowing the odd stray lowercase letter, e.g. "SEñOR"). */
function isCapsTitle(title) {
  const letters = [...title].filter((c) => LETTER.test(c));
  if (letters.length < 2) return false;
  const lower = letters.filter((c) => LOWER.test(c)).length;
  return lower / letters.length < 0.2;
}

function capitalise(word) {
  // Leading punctuation such as an opening quote is kept; the first letter is capitalised.
  const chars = [...word.toLowerCase()];
  const first = chars.findIndex((c) => LETTER.test(c));
  if (first >= 0) chars[first] = chars[first].toUpperCase();
  return chars.join("");
}

function core(word) {
  return word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}']+$/gu, "");
}

/** Formats one hyphen-free token. */
function formatToken(token, { capsTitle, isFirst, isLast, afterBreak, spelled }) {
  const bare = core(token);
  if (!bare || !LETTER.test(bare)) return token;
  const upper = bare.toUpperCase();
  if (bare === "I" || bare === "O" || upper === "I" || upper === "O") return token.replace(bare, upper);
  if (ROMAN_NUMERAL.test(upper) && bare === upper) return token;
  if (spelled) return token.replace(bare, upper); // spelled-out letter, e.g. B-I-B-L-E
  if (bare === upper && bare.length >= 2 && !VOWEL.test(bare)) return token; // acronym, e.g. LR
  if (!capsTitle) {
    // Mixed-case title: keep deliberate capitals (ALL CAPS words, inner capitals such as "McKinney").
    const innerCaps = [...bare.slice(1)].some((c) => UPPER.test(c));
    if (innerCaps) return token;
  }
  const lower = bare.toLowerCase();
  if (SMALL_WORDS.has(lower) && !isFirst && !isLast && !afterBreak) return token.replace(bare, lower);
  return capitalise(token);
}

/** The display title for a hymn's source title. Pure and deterministic. */
export function formatHymnTitle(sourceTitle) {
  const title = String(sourceTitle ?? "").trim().replace(/\s+/g, " ");
  if (!title) return title;
  const capsTitle = isCapsTitle(title);
  const words = title.split(" ");
  const wordIndexes = words.map((w, i) => (LETTER.test(w) ? i : -1)).filter((i) => i >= 0);
  const firstWord = wordIndexes[0];
  const lastWord = wordIndexes[wordIndexes.length - 1];
  let afterBreak = false;
  return words
    .map((word, i) => {
      const parts = word.split("-");
      // "B-I-B-L-E": every part a single letter.
      const spelled = parts.length > 1 && parts.every((part) => core(part).length === 1);
      const formatted = parts
        .map((part, p) =>
          formatToken(part, {
            capsTitle,
            isFirst: i === firstWord && p === 0,
            isLast: i === lastWord && p === parts.length - 1,
            afterBreak: afterBreak || p > 0,
            spelled,
          }),
        )
        .join("-");
      afterBreak = /[:!?.–—]$/.test(word) || word === "-";
      return formatted;
    })
    .join(" ");
}
