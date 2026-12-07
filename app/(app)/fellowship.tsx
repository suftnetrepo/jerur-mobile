import { ThemeHeader } from "@/src/components/ThemeHeader";
import { useMemo, useState } from "react";
import { Linking, Platform, TouchableOpacity } from "react-native";
import { Feather as Icon } from "@expo/vector-icons";
import {
  StyledPage,
  StyledScrollView,
  Stack,
  Popup,
  StyledSpacer,
  StyledShape,
} from "fluent-styles";
import { Text } from "../../src/components/text";
import { router } from "expo-router";
import { BottomTabBar } from "../../src/components/BottomTabBar";
import { FeatureGate } from "../../src/components/FeatureGate";
import { useFellowship } from "../../src/hooks/useChurchData";
import { FellowshipSkeleton } from "../../src/components/skeleton";
import { COLORS, isDarkTheme } from "../../src/theme/colors";
import { SHADOW_CARD, SHADOW_CHIP } from "../../src/theme/shadows";
import { ScalePressable } from "../../src/components/ScalePressable";
import { FormInput, KeyboardAwareView } from "../../src/components/forms";

// ── Per-card accent palette — cycles by index ────────────────────────────────
const CARD_ACCENTS = [
  { pale: "#FFF3E0", accent: "#F97316" },
  { pale: "#EEF2FF", accent: "#4F6BF6" },
  { pale: "#ECFDF5", accent: "#10B981" },
  { pale: "#F5F3FF", accent: "#8B5CF6" },
  { pale: "#FEF2F2", accent: "#EF4444" },
  { pale: "#F0FDF4", accent: "#16A34A" },
  { pale: "#FFF1F2", accent: "#F43F5E" },
  { pale: "#FFFBEB", accent: "#D97706" },
] as const;

export default function FellowshipScreen() {
  return (
    <FeatureGate feature="house-fellowship">
      <FellowshipScreenContent />
    </FeatureGate>
  );
}

function FellowshipScreenContent() {
  const { data: groups, isLoading } = useFellowship();
  const [query, setQuery] = useState("");
  const [cityFilter, setCityFilter] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);

  const active = useMemo(
    () => (groups ?? []).filter((g) => g.status !== false),
    [groups],
  );

  const cities = useMemo(() => {
    const set = new Set<string>();
    active.forEach((g) => {
      if (g.town) set.add(g.town);
    });
    return Array.from(set).sort();
  }, [active]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return active.filter((g) => {
      const matchesSearch =
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.town?.toLowerCase().includes(q) ||
        g.addressLine1?.toLowerCase().includes(q);
      const matchesCity = !cityFilter || g.town === cityFilter;
      return matchesSearch && matchesCity;
    });
  }, [active, query, cityFilter]);

  function openInMaps(group: (typeof active)[0]) {
    const coords = group.location?.coordinates;
    if (coords) {
      const [lng, lat] = coords;
      Linking.openURL(`https://maps.google.com/?q=${lat},${lng}`);
    } else if (group.addressLine1) {
      Linking.openURL(
        `https://maps.google.com/?q=${encodeURIComponent(`${group.addressLine1}, ${group.town ?? ""}`)}`,
      );
    }
  }

  return (
    <StyledPage flex={1} backgroundColor={COLORS.paper} statusBarStyle={isDarkTheme ? "light-content" : "dark-content"} statusBarBackgroundColor={Platform.OS === "android" ? COLORS.paper : undefined}>
      <ThemeHeader
        shapeProps={{
          cycle: true,
          size: 48,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: COLORS.chromeBorder,
        }}
        marginHorizontal={16}
        title="Fellowship"
        titleAlignment="center"
        showBackArrow
        onBackPress={() => router.back()}
        backgroundColor={COLORS.paper}
      />
      <Stack paddingHorizontal={24} paddingTop={20} paddingBottom={16}>
        <Text
          variant="header"
          fontSize={26}
          fontWeight="800"
          color={COLORS.ink}
          style={{ marginBottom: 6 }}
        >
          Find your people
        </Text>
        <Text
          fontSize={13.5}
          color={COLORS.inkSoft}
          style={{ marginBottom: 18, lineHeight: 20 }}
        >
          Small groups meeting through the week for prayer, Bible study, and
          friendship.
        </Text>

        {/* Search + Filter row */}
        <Stack horizontal alignItems="center" gap={10}>
          <Stack flex={1}>
            <FormInput
              variant="outline"
              placeholder="Search fellowships (e.g. Manchester)"
              leftIcon={<Icon name="search" size={15} color={COLORS.inkSoft} />}
              value={query}
              onChangeText={setQuery}
              clearable
              maxLength={50}
            />
          </Stack>
          <ScalePressable onPress={() => setFilterOpen(true)}>
            <StyledShape
              cycle
              size={48}
              borderWidth={1.5}
              borderColor={cityFilter ? COLORS.gold : COLORS.chromeBorder}
              backgroundColor={cityFilter ? COLORS.goldPale : COLORS.white}
              style={{
                ...SHADOW_CHIP,
              }}
            >
              <Icon
                name="filter"
                size={24}
                color={cityFilter ? COLORS.goldDeep : COLORS.inkSoft}
              />
            </StyledShape>
          </ScalePressable>
        </Stack>
        {/* Count badge — only once loading has actually finished, so it
            never flashes "0 fellowships" while the real count is still
            in flight. */}
        {!isLoading && (
          <Stack
            horizontal
            alignItems="center"
            gap={7}
            marginTop={16}
            alignSelf="flex-start"
            paddingHorizontal={12}
            paddingVertical={7}
            borderRadius={50}
            backgroundColor={COLORS.goldPale}
          >
            <Icon name="users" size={13} color={COLORS.goldDeep} />
            <Text
              variant="subLabel"
              fontSize={13}
              fontWeight="700"
              color={COLORS.goldDeep}
            >
              {filtered.length} fellowship{filtered.length === 1 ? "" : "s"}
            </Text>
          </Stack>
        )}
      </Stack>

      <KeyboardAwareView>
        <StyledScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: 32,
          }}
        >
          {isLoading && !groups ? (
            <FellowshipSkeleton />
          ) : (
            <Stack gap={14}>
              {filtered.length === 0 && (
                <Text
                  fontSize={14}
                  color={COLORS.inkSoft}
                  textAlign="center"
                  paddingVertical={32}
                >
                  No fellowship groups match your search.
                </Text>
              )}
              {filtered.map((group, i) => {
                const tone = CARD_ACCENTS[i % CARD_ACCENTS.length];
                const address = [group.addressLine1, group.postcode]
                  .filter(Boolean)
                  .join(", ");

                return (
                  <ScalePressable
                    key={group._id ?? i}
                    onPress={() => openInMaps(group)}
                  >
                    <Stack
                      backgroundColor={COLORS.white}
                      borderRadius={16}
                      padding={16}
                      horizontal
                      alignItems="center"
                      gap={14}

                    >
                      {/* Content */}
                      <Stack flex={1} gap={3}>
                        {/* Left circle icon */}
                        <Stack horizontal alignItems="center" gap={5}>
                          <StyledShape
                            size={32}
                            cycle
                            backgroundColor={tone.pale}
                            alignItems="center"
                            justifyContent="center"
                            flexShrink={0}
                          >
                            <Icon name="home" size={16} color={tone.accent} />
                          </StyledShape>
                          <Text
                            variant="subtitle"
                            fontWeight="800"
                            color={COLORS.ink}
                            style={{ lineHeight: 22 }}
                          >
                            {group.name}
                          </Text>
                        </Stack>

                        {address ? (
                          <Stack
                            horizontal
                            alignItems="flex-start"
                            marginHorizontal={8}
                            gap={6}
                            marginTop={2}
                          >
                            <Icon
                              name="map-pin"
                              size={12}
                              color={COLORS.inkSoft}
                              style={{ marginTop: 2 }}
                            />
                            <Text
                              fontSize={12.5}
                              color={COLORS.inkSoft}
                              style={{ flex: 1, lineHeight: 18 }}
                            >
                              {address}
                            </Text>
                          </Stack>
                        ) : null}
                        {group.mobile ? (
                          <Stack   marginHorizontal={8} horizontal alignItems="center" gap={6}>
                            <Icon name="phone" size={12} color={COLORS.inkSoft} />
                            <Text fontSize={12.5} color={COLORS.inkSoft}>
                              {group.mobile}
                            </Text>
                          </Stack>
                        ) : null}
                      </Stack>

                      {/* Right: map pin button + chevron */}
                      <Stack
                        horizontal
                        alignItems="center"
                        gap={6}
                        flexShrink={0}
                      >
                        <Icon
                          name="chevron-right"
                          size={16}
                          color={COLORS.inkSoft}
                        />
                      </Stack>
                    </Stack>
                  </ScalePressable>
                );
              })}
            </Stack>
          )}
        </StyledScrollView>
      </KeyboardAwareView>

      {/* City Filter Popup */}
      <Popup
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter by City"
        showClose
        safeAreaBottom
        colors={{
          background: COLORS.paper,
          overlay: isDarkTheme ? "rgba(0, 0, 0, 0.72)" : "rgba(15, 23, 42, 0.45)",
          handle: COLORS.chromeBorder,
          headerTitle: COLORS.ink,
          headerSubtitle: COLORS.inkSoft,
          headerBorder: COLORS.chromeBorder,
          closeIcon: COLORS.ink,
          closeIconBg: COLORS.paperAlt,
        }}
      >
        <Stack padding={20} gap={10}>
          <TouchableOpacity
            onPress={() => {
              setCityFilter(null);
              setFilterOpen(false);
            }}
            activeOpacity={0.75}
          >
            <Stack
              paddingHorizontal={16}
              paddingVertical={12}
              borderRadius={12}
              backgroundColor={!cityFilter ? COLORS.goldPale : COLORS.chrome}
              style={
                !cityFilter
                  ? { borderWidth: 1.5, borderColor: COLORS.gold }
                  : undefined
              }
            >
              <Text
                variant="button"
                color={!cityFilter ? COLORS.goldDeep : COLORS.ink}
              >
                All cities
              </Text>
            </Stack>
          </TouchableOpacity>

          {cities.map((city) => (
            <TouchableOpacity
              key={city}
              onPress={() => {
                setCityFilter(city);
                setFilterOpen(false);
              }}
              activeOpacity={0.75}
            >
              <Stack
                paddingHorizontal={16}
                paddingVertical={12}
                borderRadius={12}
                backgroundColor={
                  cityFilter === city ? COLORS.goldPale : COLORS.chrome
                }
                style={
                  cityFilter === city
                    ? { borderWidth: 1.5, borderColor: COLORS.gold }
                    : undefined
                }
              >
                <Text
                  variant="button"
                  color={cityFilter === city ? COLORS.goldDeep : COLORS.ink}
                >
                  {city}
                </Text>
              </Stack>
            </TouchableOpacity>
          ))}
        </Stack>
      </Popup>

      <BottomTabBar active="more" />
    </StyledPage>
  );
}
