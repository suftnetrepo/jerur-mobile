/**
 * Sermon list, share and transcript logic — pure functions, no React.
 */
import { extractYouTubeVideoId } from "../lib/youtube";
import type { LatestSermon } from "../api/types";

export const LATEST_SERMON_COUNT = 5;

const time = (sermon: LatestSermon) => (sermon.preachedAt ? Date.parse(sermon.preachedAt) || 0 : 0);

/**
 * The Home screen's sermons from a GET /sermon/get response: newest first,
 * at most five, and only ones with a playable YouTube link (a card does
 * nothing without one). A backend that doesn't support `limit` yet answers
 * with a single sermon object (or null), which is accepted too.
 */
export function toLatestSermons(data: LatestSermon[] | LatestSermon | null | undefined): LatestSermon[] {
  const list = Array.isArray(data) ? data : data ? [data] : [];
  return list
    .filter((sermon) => extractYouTubeVideoId(sermon.youtubeUrl))
    .sort((a, b) => time(b) - time(a))
    .slice(0, LATEST_SERMON_COUNT);
}

export function formatSermonShareText(
  sermon: Pick<LatestSermon, "title" | "speakerName" | "youtubeUrl">,
  churchName: string | null | undefined,
): string {
  return [sermon.title, sermon.speakerName, churchName, sermon.youtubeUrl]
    .map((line) => line?.trim())
    .filter(Boolean)
    .join("\n");
}

/**
 * The transcript in a response, or null when there is none for *this*
 * sermon. A backend without transcript support ignores the request and
 * returns the latest sermon, which has no `transcript` — also "none".
 */
export function readTranscript(id: string, data: { id?: string; transcript?: unknown } | null | undefined): string | null {
  if (!data || data.id !== id || typeof data.transcript !== "string") return null;
  return data.transcript.trim() || null;
}

/** Blank lines separate paragraphs; single line breaks are kept inside one. */
export function transcriptParagraphs(transcript: string): string[] {
  return transcript
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export function formatSermonDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
