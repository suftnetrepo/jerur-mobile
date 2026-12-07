/**
 * Formats a hymn for sharing — a pure function, no React, easy to reason
 * about independent of any screen.
 */
import { formatCreditLines, getHymnAttribution } from "./attribution";
import type { Hymn } from "./types";

/**
 * e.g.
 *   Hymn 001 · Holy, Holy, Holy
 *
 *   Verse 1
 *   Holy, holy, holy, Lord God Almighty! ...
 *
 *   Chorus
 *   ...
 *
 *   [Round]
 *
 *   Words: Heber, Reginald
 *   Music: Dykes, John Bacchus
 *   Public Domain
 *   (This hymn is free to use)
 *
 * Stanzas keep their source labels, order and exact text; the attribution
 * block (credits, copyright statement and any disclaimers) always travels
 * with the lyrics.
 */
export function formatHymnShareText(hymn: Hymn): string {
  const body = hymn.blocks.map((block) => (block.type === "stanza" ? `${block.label}\n${block.text}` : `[${block.label}]`));

  const attribution = getHymnAttribution(hymn);
  const footer = [...formatCreditLines(attribution), ...attribution.copyright, ...attribution.disclaimers];

  return [`Hymn ${hymn.id} · ${hymn.title}`, ...body, ...(footer.length ? [footer.join("\n")] : [])].join("\n\n");
}
