/** Builds Markdown hymn files in the assets/hymns format for converter tests. */
export function hymnMarkdown({
  id = "001",
  title = "Holy, Holy, Holy",
  notation = "Eb - 4/4 on 1 - DO",
  stanzas = [
    ["Verse 1", "Holy, holy, holy, Lord God Almighty!"],
    ["Chorus", "Glory to His name."],
  ],
  scriptures = ["- [Isaiah 6:3](https://www.biblegateway.com/passage/?search=Isaiah%206%3A3)"],
  topics = ["- Praise/Adoration", "- Worship"],
  stakeholders = ["- Dykes, John Bacchus (Composer)", "- Heber, Reginald (Lyricist)", "- Public Domain (Copyright Holder)"],
  copyright = ["Public Domain", "(This hymn is free to use)"],
  disclaimers = ["None"],
  sections,
} = {}) {
  const lyrics = stanzas.map(([label, text]) => `### ${label}\n\n${text}\n`).join("\n");
  const body = sections ?? [
    ["Notation", notation],
    ["Lyrics", lyrics],
    ["Scriptures", scriptures.join("\n")],
    ["Topics", topics.join("\n")],
    ["Stakeholders", stakeholders.join("\n")],
    ["Copyright", copyright.join("\n")],
    ["Disclaimers", disclaimers.join("\n")],
  ];
  return `# ${id} - ${title}\n\n${body.map(([name, content]) => `## ${name}\n\n${content}\n`).join("\n")}\n`;
}

export const file = (id, options = {}) => ({ name: `${id}.md`, text: hymnMarkdown({ id, ...options }) });
