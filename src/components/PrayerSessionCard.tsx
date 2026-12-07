import { Linking } from "react-native";
import { Feather as Icon } from "@expo/vector-icons";
import { Stack, useToast } from "fluent-styles";
import { webLink } from "../lib/links";
import { Text } from "./text";
import { PrayerReminderControl } from "./PrayerReminderControl";
import { ScalePressable } from "./ScalePressable";
import { sessionKey, type PrayerReminder } from "../notifications/prayer-reminders";
import type { SetReminderResult } from "../notifications/use-prayer-reminders";
import type { RegularService } from "../api/types";
import { COLORS } from "../theme/colors";
import { SHADOW_SOFT } from "../theme/shadows";

/**
 * One prayer session row - icon, title, time, description, and its
 * reminder control. Shared by the Prayer Hours screen (prayers.tsx) and
 * the Notifications settings screen (notifications.tsx) so a member can
 * manage the same Chop/Midday/KAPS reminders from either place without
 * this card being built (and drifting) twice.
 */
export function PrayerSessionCard({
  meeting,
  tone,
  reminders,
  onSetReminder,
  onRemoveReminder,
}: {
  meeting: RegularService;
  tone: { bg: string; fg: string };
  reminders: Record<string, PrayerReminder>;
  onSetReminder: (meeting: RegularService, offsetMinutes: number) => Promise<SetReminderResult>;
  onRemoveReminder: (meeting: RegularService) => Promise<void>;
}) {
  const toast = useToast();
  const remoteLink = meeting.remote && meeting.remote_link?.trim() ? meeting.remote_link.trim() : null;

  function joinOnline() {
    if (!remoteLink) return;
    const url = webLink(remoteLink);
    const failed = () => toast.error("Couldn't open the meeting link.");
    if (!url) return failed();
    Linking.openURL(url).catch(failed);
  }

  return (
    <Stack
      backgroundColor={COLORS.paper}
      borderRadius={20}
      padding={16}
      style={[SHADOW_SOFT, { borderWidth: 1, borderColor: COLORS.chromeBorder }]}
    >
      <Stack horizontal alignItems="center" justifyContent="space-between" gap={12} marginBottom={14}>
        <Stack horizontal alignItems="center" gap={11} flex={1}>
          <Stack width={42} height={42} borderRadius={21} backgroundColor={tone.bg} alignItems="center" justifyContent="center">
            <Icon name="clock" size={17} color={tone.fg} />
          </Stack>
          <Text variant="body" fontWeight="800" color={COLORS.ink} numberOfLines={2} flex={1}>
            {meeting.title}
          </Text>
        </Stack>
        {remoteLink && (
          <Stack
            horizontal
            alignItems="center"
            gap={5}
            paddingHorizontal={9}
            paddingVertical={5}
            borderRadius={99}
            backgroundColor={COLORS.paper}
            style={{ borderWidth: 1, borderColor: COLORS.chromeBorder }}
          >
            <Icon name="wifi" size={10} color={COLORS.inkSoft} />
            <Text variant="overline" fontSize={9} fontWeight="800" letterSpacing={0.8} color={COLORS.inkSoft}>
              ONLINE
            </Text>
          </Stack>
        )}
      </Stack>

      <Stack
        horizontal
        alignItems="center"
        backgroundColor={COLORS.paperSoftest}
        borderRadius={14}
        padding={12}
        marginBottom={12}
        style={{ borderWidth: 1, borderColor: COLORS.chromeBorder }}
      >
        <Stack width={36} height={36} borderRadius={11} backgroundColor={COLORS.paperAlt} alignItems="center" justifyContent="center">
          <Icon name="clock" size={15} color={COLORS.inkSoft} />
        </Stack>
        <Stack marginLeft={11} flex={1}>
          <Text variant="overline" fontSize={9} fontWeight="800" letterSpacing={0.9} color={COLORS.inkSoft} style={{ marginBottom: 2 }}>
            PRAYER TIME
          </Text>
          <Stack horizontal alignItems="center" gap={9}>
            <Text variant="bodySmall" fontSize={14} color={COLORS.ink}>{meeting.start_time}</Text>
            <Icon name="arrow-right" size={14} color={COLORS.inkSoft} />
            <Text variant="bodySmall" fontSize={14} color={COLORS.ink}>{meeting.end_time}</Text>
          </Stack>
        </Stack>
      </Stack>

      <Stack flex={1} gap={12}>
        {meeting.description && (
          <Text textAlign="auto" variant="body" fontSize={13} color={COLORS.inkSoft} style={{ marginBottom: 12, lineHeight: 19 }}>
            {meeting.description}
          </Text>
        )}
        <Stack horizontal alignItems="center" justifyContent="space-between" gap={8} flexWrap="wrap">
          <PrayerReminderControl
            sessionTitle={meeting.title}
            tone={tone}
            reminder={reminders[sessionKey(meeting)]}
            onSetReminder={(offset) => onSetReminder(meeting, offset)}
            onRemoveReminder={() => onRemoveReminder(meeting)}
          />
          {remoteLink && (
            <ScalePressable
              onPress={joinOnline}
              accessibilityRole="link"
              accessibilityLabel={`Join ${meeting.title} online`}
            >
              <Stack
                horizontal
                alignItems="center"
                gap={7}
                paddingHorizontal={14}
                paddingVertical={8}
                borderRadius={999}
                backgroundColor={COLORS.paper}
                style={{ borderWidth: 1, borderColor: COLORS.chromeBorder }}
              >
                <Icon name="video" size={13} color={COLORS.ink} />
                <Text variant="button" fontSize={12} fontWeight="800" color={COLORS.ink}>
                  Join online
                </Text>
                <Icon name="external-link" size={12} color={COLORS.inkSoft} />
              </Stack>
            </ScalePressable>
          )}
        </Stack>
      </Stack>
    </Stack>
  );
}
