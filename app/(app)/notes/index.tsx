import { ThemeHeader } from "@/src/components/ThemeHeader";
import { useCallback, useState } from "react";
import { FlatList, Platform } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Feather as Icon } from "@expo/vector-icons";
import {
  StyledPage,
  StyledButton,
  Stack,
  Loader,
} from "fluent-styles";
import { Text } from "../../../src/components/text";
import { FeatureGate } from "../../../src/components/FeatureGate";
import { NoteCard } from "../../../src/components/NoteCard";
import { getNotes } from "../../../src/notes/notes-repository";
import { searchNotes } from "../../../src/notes/notes-search";
import { COLORS, ICON_TONES, isDarkTheme } from "../../../src/theme/colors";
import { SHADOW_SOFT } from "../../../src/theme/shadows";
import type { Note } from "../../../src/notes/types";
import { FormInput, KeyboardAwareView } from "../../../src/components/forms";

export default function NotesScreen() {
  return (
    <FeatureGate feature="note">
      <NotesScreenContent />
    </FeatureGate>
  );
}

function NotesScreenContent() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getNotes().then((result) => {
        if (!cancelled) {
          setNotes(result);
          setLoading(false);
        }
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const filtered = searchNotes(notes, query);

  return (
    <StyledPage showStatusBar flex={1} backgroundColor={COLORS.paper} statusBarStyle={isDarkTheme ? "light-content" : "dark-content"} statusBarBackgroundColor={Platform.OS === "android" ? COLORS.paper : undefined}>
      <ThemeHeader
        showBackArrow
        shapeProps={{
          cycle: true,
          size: 46,
          borderRadius: 23,
          borderWidth: 1,
          borderColor: COLORS.chromeBorder,
        }}
        marginHorizontal={16}
        title="Notes"
        titleAlignment="center"
        onBackPress={() => router.back()}
        backgroundColor={COLORS.paper}
        titleProps={{
          fontSize: 17,
          fontWeight: "800",
          color: COLORS.ink,
        }}
        rightIcon={
          <StyledButton
            icon
            compact
            backgroundColor={COLORS.goldPale}
            onPress={() => router.push("/notes/new" as any)}
            accessibilityLabel="Create note"
          >
            <Icon name="plus" size={20} color={COLORS.goldDeep} />
          </StyledButton>
        }
      />

      {/* ── Intro ─────────────────────────────────────────────────────── */}
      <Stack paddingHorizontal={16} paddingTop={2} paddingBottom={16}>
        <Stack alignItems="center" marginBottom={18}>
          <Text
            fontSize={13}
            color={COLORS.inkSoft}
            style={{ textAlign: "center", lineHeight: 19 }}
          >
            Write, reflect and grow in God's Word
          </Text>
        </Stack>

        {/* Search is deliberately contained and elevated instead of spanning
            edge-to-edge like a generic form control. */}
        <Stack
          backgroundColor={COLORS.white}
          borderRadius={18}
          paddingHorizontal={4}
          style={SHADOW_SOFT}
        >
          <FormInput
            variant="filled"
            placeholder="Search your notes..."
            leftIcon={<Icon name="search" size={15} color={COLORS.inkSoft} />}
            value={query}
            onChangeText={setQuery}
            clearable
            maxLength={60}
          />
        </Stack>
      </Stack>

      {/* ── Library heading ───────────────────────────────────────────── */}
      {notes.length > 0 && (
        <Stack
          horizontal
          alignItems="center"
          justifyContent="space-between"
          paddingHorizontal={16}
          paddingTop={4}
          paddingBottom={12}
        >
          <Stack horizontal alignItems="center" gap={8}>
            <Stack
              width={28}
              height={28}
              borderRadius={14}
              backgroundColor={COLORS.goldPale}
              alignItems="center"
              justifyContent="center"
            >
              <Icon name="book-open" size={12} color={COLORS.goldDeep} />
            </Stack>
            <Text variant="overline" letterSpacing={0.35} color={COLORS.ink}>
              {query.trim() ? "Search results" : "Your notes"}
            </Text>
          </Stack>

          <Stack
            paddingHorizontal={10}
            paddingVertical={5}
            borderRadius={12}
            backgroundColor={COLORS.paperAlt}
          >
            <Text
              variant="subLabel"
              fontSize={11.5}
              fontWeight="700"
              color={COLORS.inkSoft}
            >
              {filtered.length} note{filtered.length === 1 ? "" : "s"}
            </Text>
          </Stack>
        </Stack>
      )}

      {loading ? (
        <Stack flex={1} alignItems="center" justifyContent="center">
          <Loader color={COLORS.indigo} />
        </Stack>
      ) : (
        <KeyboardAwareView>
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={filtered}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => (
              <NoteCard
                note={item}
                accentColor={ICON_TONES[index % ICON_TONES.length].fg}
                onPress={() => router.push(`/notes/${item.id}` as any)}
              />
            )}
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingTop: 4,
              paddingBottom: 42,
              gap: 12,
              flexGrow: 1,
            }}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              notes.length === 0 ? (
                <Stack
                  flex={1}
                  alignItems="center"
                  justifyContent="center"
                  paddingVertical={42}
                  paddingHorizontal={30}
                >
                  <Stack
                    width={132}
                    height={132}
                    borderRadius={66}
                    backgroundColor={COLORS.goldPale}
                    alignItems="center"
                    justifyContent="center"
                    marginBottom={22}
                  >
                    <Stack
                      width={88}
                      height={88}
                      borderRadius={44}
                      backgroundColor={COLORS.white}
                      alignItems="center"
                      justifyContent="center"
                      style={SHADOW_SOFT}
                    >
                      <Icon name="book-open" size={32} color={COLORS.goldDeep} />
                    </Stack>

                    <Icon
                      name="star"
                      size={12}
                      color={COLORS.gold}
                      style={{ position: "absolute", top: 10, right: 18 }}
                    />
                    <Icon
                      name="star"
                      size={8}
                      color={COLORS.goldDeep}
                      style={{ position: "absolute", bottom: 18, left: 13 }}
                    />
                  </Stack>

                  <Text
                    variant="title"
                    fontSize={18}
                    fontWeight="800"
                    color={COLORS.ink}
                    style={{ marginBottom: 7 }}
                  >
                    Your notes start here
                  </Text>

                  <Text
                    fontSize={13}
                    color={COLORS.inkSoft}
                    style={{
                      textAlign: "center",
                      lineHeight: 20,
                      marginBottom: 20,
                      maxWidth: 280,
                    }}
                  >
                    Capture what God is speaking to you as you read, study and
                    reflect on His Word.
                  </Text>

                  <Stack horizontal alignItems="center" gap={7}>
                    <StyledButton
                      backgroundColor={COLORS.gold}
                      compact
                      justifyContent="center"
                      alignItems="center"
                      onPress={() => router.push("/notes/new" as any)}
                    >
                      <Stack horizontal alignItems="center" gap={7}>
                        <Icon name="plus" size={14} color={COLORS.onAccent} />
                        <Text
                          variant="button"
                          fontSize={13}
                          fontWeight="800"
                          color={COLORS.onAccent}
                        >
                          Create your first note
                        </Text>
                      </Stack>
                    </StyledButton>
                  </Stack>

                  <Stack
                    horizontal
                    alignItems="flex-start"
                    gap={10}
                    backgroundColor={COLORS.goldPale}
                    borderRadius={18}
                    padding={15}
                    marginTop={24}
                  >
                    <Stack flex={1} vertical gap={2}>
                      <Stack
                        horizontal
                        alignItems="center"
                        justifyContent="flex-start"
                        gap={5}
                      >
                        <Icon name="bookmark" size={16} color={COLORS.goldDeep} />
                        <Text
                          variant="label"
                          fontSize={12}
                          fontWeight="800"
                          color={COLORS.goldDeep}
                          style={{ marginBottom: 3 }}
                        >
                          Make one your Bible Note
                        </Text>
                      </Stack>

                      <Text
                        fontSize={11.5}
                        color={COLORS.goldDeep}
                        style={{ opacity: 0.82, lineHeight: 17 }}
                        textAlign="left"
                      >
                        Save verses from the Bible directly into one dedicated
                        note.
                      </Text>
                    </Stack>
                  </Stack>
                </Stack>
              ) : (
                <Stack
                  flex={1}
                  alignItems="center"
                  justifyContent="center"
                  paddingVertical={56}
                  paddingHorizontal={32}
                >
                  <Stack
                    width={54}
                    height={54}
                    borderRadius={27}
                    backgroundColor={COLORS.paperAlt}
                    alignItems="center"
                    justifyContent="center"
                    marginBottom={12}
                  >
                    <Icon name="search" size={21} color={COLORS.inkSoft} />
                  </Stack>
                  <Text
                    variant="subtitle"
                    fontSize={15}
                    fontWeight="800"
                    color={COLORS.ink}
                    style={{ marginBottom: 5 }}
                  >
                    No matching notes
                  </Text>
                  <Text
                    fontSize={12.5}
                    color={COLORS.inkSoft}
                    style={{ textAlign: "center" }}
                  >
                    Try a different title, verse or keyword.
                  </Text>
                </Stack>
              )
            }
          />
        </KeyboardAwareView>
      )}
    </StyledPage>
  );
}
