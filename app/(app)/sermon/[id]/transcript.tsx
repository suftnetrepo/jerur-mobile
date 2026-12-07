import { Platform } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Feather as Icon } from "@expo/vector-icons";
import { Stack, StyledPage, StyledPressable, StyledScrollView } from "fluent-styles";
import { Text } from "../../../../src/components/text";
import { AppBackHeader } from "../../../../src/components/AppBackHeader";
import { FeatureGate } from "../../../../src/components/FeatureGate";
import { ArticleDetailSkeleton } from "../../../../src/components/skeleton";
import { useLatestSermons, useSermonTranscript } from "../../../../src/hooks/useChurchData";
import { formatSermonDate, transcriptParagraphs } from "../../../../src/sermons/sermons";
import { COLORS, isDarkTheme } from "../../../../src/theme/colors";

const H_PAD = 24;

export default function SermonTranscriptScreen() {
  return (
    <FeatureGate feature="sermons">
      <SermonTranscriptContent />
    </FeatureGate>
  );
}

function SermonTranscriptContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: transcript, isLoading, isError, isFetching, refetch } = useSermonTranscript(id);
  // Title and speaker come from the list Home already loaded.
  const { data: sermons } = useLatestSermons();
  const sermon = sermons?.find((item) => item.id === id);
  const meta = [sermon?.speakerName, formatSermonDate(sermon?.preachedAt ?? null)].filter(Boolean).join(" · ");

  return (
    <StyledPage showStatusBar flex={1} backgroundColor={COLORS.paper} statusBarStyle={isDarkTheme ? "light-content" : "dark-content"} statusBarBackgroundColor={Platform.OS === "android" ? COLORS.paper : undefined}>
      <AppBackHeader title="Transcript" />

      {sermon ? (
        <Stack paddingHorizontal={H_PAD} marginTop={8} paddingBottom={12} gap={4}>
          <Text variant="header" fontWeight="800" color={COLORS.ink} style={{ lineHeight: 30 }} accessibilityRole="header">
            {sermon.title}
          </Text>
          {meta ? (
            <Text variant="subLabel" fontSize={12.5} color={COLORS.inkSoft}>
              {meta}
            </Text>
          ) : null}
        </Stack>
      ) : null}

      {isLoading ? (
        <ArticleDetailSkeleton />
      ) : transcript ? (
        <StyledScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: 6, paddingBottom: 40 }}
        >
          {transcriptParagraphs(transcript).map((paragraph, index) => (
            <Text key={index} variant="body" fontSize={16} color={COLORS.ink} style={{ lineHeight: 27, marginBottom: 16 }} selectable>
              {paragraph}
            </Text>
          ))}
        </StyledScrollView>
      ) : isError ? (
        <Message icon="alert-circle" title="Couldn't load the transcript" body="Check your connection and try again.">
          <StyledPressable onPress={() => refetch()} disabled={isFetching} accessibilityRole="button" accessibilityLabel="Try again">
            <Stack backgroundColor={COLORS.white} borderRadius={999} borderWidth={1} borderColor={COLORS.paperAlt} paddingHorizontal={18} paddingVertical={10}>
              <Text variant="button" fontSize={13} color={COLORS.ink}>
                {isFetching ? "Trying…" : "Try again"}
              </Text>
            </Stack>
          </StyledPressable>
        </Message>
      ) : (
        <Message icon="file-text" title="No transcript yet" body="A transcript hasn't been added for this message." />
      )}
    </StyledPage>
  );
}

function Message({ icon, title, body, children }: { icon: "alert-circle" | "file-text"; title: string; body: string; children?: React.ReactNode }) {
  return (
    <Stack flex={1} alignItems="center" justifyContent="center" paddingHorizontal={32} gap={8}>
      <Icon name={icon} size={30} color={COLORS.inkSoft} />
      <Text variant="subtitle" fontSize={15} fontWeight="700" color={COLORS.ink} style={{ textAlign: "center" }}>
        {title}
      </Text>
      <Text fontSize={13} color={COLORS.inkSoft} style={{ textAlign: "center", marginBottom: 8 }}>
        {body}
      </Text>
      {children}
    </Stack>
  );
}
