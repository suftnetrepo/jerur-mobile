import { useEffect, useMemo, useState } from "react";
import { Animated, Platform, ScrollView } from "react-native";
import { router } from "expo-router";
import { Feather as Icon } from "@expo/vector-icons";
import {
  StyledPage,
  StyledForm,
  StyledShape,
  StyledPressable,
  StyledChip,
  Popup,
  Stack,
  Loader,
} from "fluent-styles";
import { Text } from "../../src/components/text";
import { useSelectedChurch } from "../../src/church/SelectedChurchContext";
import {
  searchChurchesByQuery,
  searchChurchesByRadius,
} from "../../src/api/churchSearch";
import { getCurrentCoordinates } from "../../src/lib/location";
import { apiErrorMessage } from "../../src/api/client";
import { ScalePressable } from "../../src/components/ScalePressable";
import { ChurchResultCard } from "../../src/components/ChurchResultCard";
import { ChurchResultsSkeleton } from "../../src/components/skeleton";
import { useFadeUp } from "../../src/hooks/useFadeUp";
import { useDenominations } from "../../src/hooks/useDenominations";
import { SHADOW_SOFT, SHADOW_CARD, shadowCta } from "../../src/theme/shadows";
import { COLORS, isDarkTheme } from "../../src/theme/colors";
import type { ChurchSearchResult } from "../../src/api/types";
import { FormInput, FormScrollView } from "../../src/components/forms";

const DEFAULT_RADIUS_KM = 50;
const ALL_DENOMINATIONS = "all";

export default function SelectChurchScreen() {
  const { selectChurch } = useSelectedChurch();
  const { denominations } = useDenominations();
  const [query, setQuery] = useState("");
  // The raw, unmodified response from the backend — the ONLY thing that
  // ever comes from a network call. Denomination filtering never touches
  // this; it only ever reads from it (see `filteredResults` below).
  const [results, setResults] = useState<ChurchSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selecting, setSelecting] = useState<string | null>(null);
  const [selectedDenomination, setSelectedDenomination] =
    useState(ALL_DENOMINATIONS);
  const [filterOpen, setFilterOpen] = useState(false);

  const heroAnim = useFadeUp(0);
  const listAnim = useFadeUp(120);

  // Derived, not fetched: filtering happens entirely in memory against
  // whatever `results` already holds. No API call is made or re-made when
  // `selectedDenomination` changes — this recomputes only when `results`
  // (a new search/near-me response) or `selectedDenomination` actually
  // changes, and clearing the filter (back to "all") is just another pass
  // over the same cached `results`, not a network round-trip.
  const filteredResults = useMemo(() => {
    if (selectedDenomination === ALL_DENOMINATIONS) return results;
    return results.filter(
      (church) => church.denomination === selectedDenomination,
    );
  }, [results, selectedDenomination]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    setError(null);
    const timeout = setTimeout(async () => {
      try {
        const found = await searchChurchesByQuery(q);
        setResults(found);
        if (found.length === 0) {
          setError("No churches match that search. Try a name, city or postcode.");
        }
      } catch (err) {
        setError(apiErrorMessage(err, "Couldn't search churches right now."));
      } finally {
        setLoading(false);
      }
    }, 400);
    return () => clearTimeout(timeout);
  }, [query]);

  async function handleNearMe() {
    setLoading(true);
    setError(null);
    try {
      const coords = await getCurrentCoordinates();
      if (!coords) {
        setError("Location permission is needed to find churches near you.");
        return;
      }
      const nearby = await searchChurchesByRadius(
        coords.latitude,
        coords.longitude,
        DEFAULT_RADIUS_KM,
      );
      setResults(nearby);
      if (nearby.length === 0) {
        setError("No churches found near you. Search by name, city or postcode instead.");
      }
    } catch (err) {
      setError(
        apiErrorMessage(err, "Couldn't find churches near you right now."),
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSelect(church: ChurchSearchResult) {
    setSelecting(church.externalId);
    await selectChurch(church);
    router.replace("/");
  }

  return (
    <StyledPage showStatusBar flex={1} backgroundColor={COLORS.chrome} statusBarStyle={isDarkTheme ? "light-content" : "dark-content"} statusBarBackgroundColor={Platform.OS === "android" ? COLORS.chrome : undefined}>
      {/* NOTE: everything below — intro, search bar, and results — was
          previously plain Views with no scroll container at all, which is
          why a longer results list just overflowed off-screen with no way
          to scroll to it. Wrapped the whole body in a single ScrollView,
          same pattern used on every other screen in this app. */}
      <FormScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <Stack paddingHorizontal={20} paddingTop={20}>
          <Animated.View style={heroAnim}>
            <Stack alignItems="center" marginBottom={22} gap={4}>
              <StyledShape size={52} cycle backgroundColor={COLORS.goldPale}>
                <Icon name="compass" size={22} color={COLORS.goldDeep} />
              </StyledShape>
              <Text
                variant="header"
                fontSize={22}
                fontWeight="800"
                color={COLORS.ink}
              >
                Find your church
              </Text>
              <Text
                fontSize={13.5}
                color={COLORS.inkSoft}
                style={{ textAlign: "center" }}
              >
                Find a church community near you.
              </Text>
            </Stack>

            <Stack marginHorizontal={8} horizontal alignItems="center" gap={10}>
              <StyledForm flex={1} gap={8} avoidKeyboard={false}>
                <FormInput
                  leftIcon={<Icon name="search" size={15} color={COLORS.inkSoft} />}
                  placeholder="Church, city or postcode"
                  value={query}
                  onChangeText={setQuery}
                  clearable
                />
              </StyledForm>

              {/* Denomination filter — opens a bottom sheet of chips built
                  from the local denomination catalogue (no backend call).
                  Filled/indigo whenever a denomination other than "All
                  Churches" is active, so the button itself shows filter
                  state at a glance. */}
              <StyledPressable
                onPress={() => setFilterOpen(true)}
                accessibilityLabel="Filter by denomination"
                accessibilityRole="button"
              >
                <Stack
                  width={56}
                  height={56}
                  borderRadius={28}
                  alignItems="center"
                  justifyContent="center"
                  backgroundColor={
                    selectedDenomination === ALL_DENOMINATIONS
                      ? COLORS.white
                      : COLORS.indigo
                  }
                  style={[
                    SHADOW_SOFT,
                    selectedDenomination === ALL_DENOMINATIONS
                      ? { borderWidth: 1, borderColor: COLORS.chromeBorder }
                      : null,
                  ]}
                >
                  <Icon
                    name="filter"
                    size={18}
                    color={
                      selectedDenomination === ALL_DENOMINATIONS
                        ? COLORS.ink
                        : COLORS.onPrimary
                    }
                  />
                </Stack>
              </StyledPressable>
            </Stack>
          </Animated.View>
        </Stack>

        <Stack paddingHorizontal={20} paddingTop={22}>
          {results.length === 0 && !loading && (
            <Stack
              backgroundColor={COLORS.paperWarm}
              borderRadius={24}
              padding={24}
              alignItems="center"
              gap={12}
              style={[
                SHADOW_SOFT,
                { borderWidth: 1, borderColor: COLORS.chromeBorder },
              ]}
            >
              <Stack
                width={44}
                height={44}
                borderRadius={16}
                alignItems="center"
                justifyContent="center"
                backgroundColor="rgba(27,35,64,0.1)"
              >
                <Icon name="navigation" size={20} color={COLORS.indigo} />
              </Stack>
              <Text
                variant="subtitle"
                fontWeight="700"
                color={COLORS.ink}
                style={{ textAlign: "center" }}
              >
                Show churches near me
              </Text>
              <Text
                fontSize={13}
                color={COLORS.inkSoft}
                style={{ textAlign: "center", lineHeight: 19, marginTop: -6 }}
              >
                Use your location to discover churches in your area.
              </Text>
              <ScalePressable onPress={handleNearMe} style={{ width: "100%" }}>
                <Stack
                  backgroundColor={COLORS.indigo}
                  borderRadius={17}
                  height={54}
                  alignItems="center"
                  justifyContent="center"
                  style={shadowCta(COLORS.indigo)}
                >
                  <Text variant="button" fontSize={15} color={COLORS.onPrimary}>
                    Find churches near me
                  </Text>
                </Stack>
              </ScalePressable>
              <Stack
                horizontal
                alignItems="center"
                gap={5}
                style={{ marginTop: -6 }}
              >
                <Icon name="lock" size={11} color={COLORS.inkSoft} />
                <Text fontSize={11} color={COLORS.inkSoft}>
                  Location is only used to find nearby churches.
                </Text>
              </Stack>
            </Stack>
          )}

          {/* First fetch of a search/near-me request, nothing to show yet
              — card-shaped skeletons instead of a bare spinner. Once a
              result set exists, a new search keeps it on screen (see the
              `filteredResults.map` below, which always renders off
              `results` regardless of `loading`) and just shows a small
              inline indicator instead of hiding valid content. */}
          {loading && results.length === 0 && <ChurchResultsSkeleton />}
          {loading && results.length > 0 && (
            <Stack alignItems="center" paddingVertical={12}>
              <Loader color={COLORS.indigo} />
            </Stack>
          )}

          {error && (
            <Stack
              backgroundColor={COLORS.errorLight}
              borderRadius={12}
              padding={14}
              marginTop={16}
            >
              <Text variant="label" fontSize={13.5} color={COLORS.error}>
                {error}
              </Text>
            </Stack>
          )}

          {/* Search found churches, but none of them match the selected
              denomination — distinct from the "no search yet" prompt
              above, which only depends on the raw (unfiltered) results. */}
          {!loading && results.length > 0 && filteredResults.length === 0 && (
            <Stack
              backgroundColor={COLORS.white}
              borderRadius={20}
              padding={22}
              alignItems="center"
              gap={10}
              style={SHADOW_CARD}
            >
              <Icon name="filter" size={26} color={COLORS.inkSoft} />
              <Text
                variant="subtitle"
                fontSize={14.5}
                fontWeight="700"
                color={COLORS.ink}
                style={{ textAlign: "center" }}
              >
                No{" "}
                {denominations.find((d) => d.id === selectedDenomination)
                  ?.label ?? ""}{" "}
                churches in these results
              </Text>
              <ScalePressable
                onPress={() => setSelectedDenomination(ALL_DENOMINATIONS)}
              >
                <Text variant="button" fontSize={13.5} color={COLORS.goldDeep}>
                  Clear filter
                </Text>
              </ScalePressable>
            </Stack>
          )}

          <Animated.View style={listAnim}>
            <Stack gap={16} marginTop={filteredResults.length > 0 ? 0 : 20}>
              {filteredResults.map((church, i) => (
                <ChurchResultCard
                  key={church.externalId}
                  church={church}
                  index={i}
                  selecting={selecting === church.externalId}
                  onSelect={() => handleSelect(church)}
                />
              ))}
            </Stack>
          </Animated.View>
        </Stack>
      </FormScrollView>

      <Popup
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter by denomination"
        subtitle="Applies instantly to your current search results"
        showClose
        safeAreaBottom
      >
        <Stack horizontal flexWrap="wrap" gap={10} padding={20}>
          {denominations.map((denomination) => (
            <StyledChip
              key={denomination.id}
              label={denomination.label}
              variant="ingredient"
              selected={selectedDenomination === denomination.id}
              onPress={() => {
                setSelectedDenomination(denomination.id);
                setFilterOpen(false);
              }}
            />
          ))}
        </Stack>
      </Popup>
    </StyledPage>
  );
}
