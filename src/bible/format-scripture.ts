/**
 * Display formatting for Scripture text that still carries editorial markup
 * in curly braces. The one place those rules live: apply it where annotated
 * text is loaded, never to the source files or to anything a member saved.
 *
 * What braces mean depends on the translation's source:
 *  - KJV: either words the translators supplied ("{him}" -> "him") or a
 *    margin note ("{mind: or, thought}" -> removed). A braced span with a
 *    colon that isn't a recognised note is left exactly as it is, so nothing
 *    is ever removed on a guess.
 *  - WEB: always a footnote (the same rule the Bible data build applies in
 *    scripts/lib/bible-source.mjs; a test keeps the two in step).
 *  - ASV, YLT and anything else: no brace markup, returned unchanged.
 */
type Annotation = "unwrap" | "remove" | "keep";

const KJV_MARGIN_NOTE = /^(?:(?:Heb|Gr|Chald)\.|or,\s)|:\s*(?:(?:Heb|Gr|Chald)\.|or,\s|that is,|the word in the original\b)/i;

const RULES: Record<string, (annotation: string) => Annotation> = {
  kjv: (annotation) => (KJV_MARGIN_NOTE.test(annotation) ? "remove" : annotation.includes(":") ? "keep" : "unwrap"),
  web: () => "remove",
};

export function formatScripture(text: string, translation: string): string {
  const classify = RULES[translation.trim().toLowerCase()];
  if (!classify || !text.includes("{")) return text;
  return text
    .replace(/(\s*)\{([^{}]*)\}/g, (match: string, space: string, annotation: string, offset: number, whole: string) => {
      const action = classify(annotation);
      if (action === "keep") return match;
      if (action === "unwrap") return space + annotation;
      // Removing a note takes the space before it along; put one back only
      // where two words would otherwise run together.
      const next = whole[offset + match.length] ?? "";
      if (space) return /[A-Za-z0-9"'(]/.test(next) ? " " : "";
      return /[A-Za-z]/.test(whole[offset - 1] ?? "") && /[A-Za-z]/.test(next) ? " " : "";
    })
    .trim();
}
