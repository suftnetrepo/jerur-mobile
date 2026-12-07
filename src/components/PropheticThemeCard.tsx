import { Feather as Icon } from "@expo/vector-icons";
import { Stack } from "fluent-styles";
import { Text } from "./text";
import { useFeatureFlags } from "../hooks/useFeatureFlags";
import { SHADOW_SOFT } from "../theme/shadows";
import { COLORS } from "../theme/colors";
import { CARD_H_PAD } from "../theme/layout";
import { toTitleCase, toSentenceCase } from "../utils/textCase";
import { formatScripture } from "../bible/format-scripture";
import type { ChurchSettings } from "../api/types";

/**
 * Home screen's "Prophetic Theme of the Month" card — modeled on the
 * Believers Foundation Class weekly-class card (see resources/bfc.tsx),
 * repurposed for this content: the outer card's title is the month
 * itself (`prophetic_focus.month`), the inner card drops its own heading
 * entirely and shows the theme's description as plain body copy, with
 * the verse reference where a time/schedule row would otherwise sit.
 *
 * Fully self-contained: Home just hands over whatever useSettings()
 * already returned (no fetching in here), and this component owns every
 * visibility decision — collapsing to literally nothing (not even a
 * wrapper) for hasFeature("prophetic-theme")=false, or when the church
 * hasn't set a prophetic focus for any month yet (all three of
 * month/verse/description empty) — same reasoning as SermonCard.
 */
export function PropheticThemeCard({
  settings,
}: {
  settings: ChurchSettings | null | undefined;
}) {
  const { hasFeature } = useFeatureFlags();
  if (!hasFeature("prophetic-theme")) return null;

  const focus = settings?.prophetic_focus;
  const month = focus?.month?.trim();
  // Admin portal doesn't enforce a case on this field — churches have
  // typed it ALL CAPS, all lowercase, or mixed. Normalize to Title Case
  // for display so it reads as a proper reference ("Jeremiah 29:11")
  // no matter how it was entered.
  // Churches may paste Scripture from an annotated KJV.
  const rawVerse = formatScripture(focus?.verse?.trim() ?? "", "KJV");
  const verse = rawVerse ? toTitleCase(rawVerse) : rawVerse;
  // The statement itself (shown in the white inner card) — sentence
  // case, not title case: only the very first word capitalized, same
  // reasoning as verse above but a full statement reads oddly with
  // every word capitalized the way a short reference doesn't.
  const rawDescription = formatScripture(focus?.description?.trim() ?? "", "KJV");
  const description = rawDescription
    ? toSentenceCase(rawDescription)
    : rawDescription;
  if (!month && !verse && !description) return null;

  return (
    <>
      <Stack
        horizontal
        alignItems="center"
        justifyContent="space-between"
        paddingHorizontal={32}
        marginVertical={16}
      >
        <Stack>
          <Text variant="subtitle" fontWeight="400" color={COLORS.inkSoftest}>
            Prophetic Theme of the Month
          </Text>
        </Stack>
      </Stack>
      <Stack paddingHorizontal={CARD_H_PAD}>
        <Stack
          backgroundColor={COLORS.sageSoft}
          borderRadius={24}
          padding={8}
          overflow="hidden"
        >
          {description && verse && (
            <Stack
              backgroundColor={COLORS.white}
              borderRadius={18}
              padding={16}
            >
              <Stack horizontal alignItems="center" gap={6} marginBottom={8}>
                <Icon name="compass" size={24} color={COLORS.inkDeep} />
                <Text variant="metric" color={COLORS.ink}>
                  {month}
                </Text>
              </Stack>
              <Text
                variant="bodyLarge"
                color={COLORS.inkSoft}
                style={{ lineHeight: 20 }}
              >
                {description}
              </Text>

              <Stack
                horizontal
                alignItems="center"
                gap={7}
                marginTop={description ? 4 : 0}
              >
                <Icon name="book" size={13} color={COLORS.goldDeep} />
                <Text variant="button" fontSize={11.5} color={COLORS.goldDeep}>
                  {verse}
                </Text>
              </Stack>
            </Stack>
          )}
        </Stack>
      </Stack>
    </>
  );
}
