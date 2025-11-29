import React from "react";
import {
  Alert,
  Animated as RNAnimated,
  Easing,
  Image,
  Linking,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View
} from "react-native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { CompositeNavigationProp, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { FontAwesome5 } from "@expo/vector-icons";
import Reanimated, {
  FadeInDown,
  FadeOutUp,
  Layout,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  interpolate,
  Easing as ReanimatedEasing
} from "react-native-reanimated";
import * as FileSystem from "expo-file-system";
import { MMKV } from "react-native-mmkv";

import { ScreenContainer } from "@components/ScreenContainer";
import { Button } from "@components/Button";
import { ThemeMode, useTheme, useThemeMode } from "@theme/index";
import { usePuppyStore } from "@state/puppyStore";
import { useJournalStore } from "@state/journalStore";
import { useTrainingStore } from "@state/trainingStore";
import { useDailyPlanStore } from "@state/dailyPlanStore";
import { useAuthStore } from "@state/authStore";
import { useSyncStore } from "@state/syncStore";
import { getWeekNumberFromDob } from "@lib/weekProgress";
import { RootStackParamList, RootTabParamList } from "@app/navigation/types";
import appConfig from "../../../app.json";

type SettingsNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<RootTabParamList, "Settings">,
  NativeStackNavigationProp<RootStackParamList>
>;

const appVersion =
  (appConfig as { expo?: { version?: string } })?.expo?.version ?? "1.0.0";
const puppyPreview = require("../../../assets/illustrations/default.png");
const surprisedPuppy = require("../../../assets/illustrations/leave-it.png");

const dataPrivacyPrefs = new MMKV({ id: "grp-data-privacy-prefs" });
const LAST_EXPORT_AT_KEY = "last-export-at";

type ThemeOption = {
  key: ThemeMode;
  label: string;
  emoji: string;
  description: string;
  tagline: string;
};

type SectionKey = "profile" | "theme" | "privacy" | "feedback";

const THEME_OPTIONS: ThemeOption[] = [
  {
    key: "light",
    label: "Daylight",
    emoji: "☀️",
    description: "Storybook pastels",
    tagline: "Illustrated checklists"
  },
  {
    key: "dark",
    label: "Evening",
    emoji: "🌙",
    description: "Cozy dusk palette",
    tagline: "Candlelight focus"
  }
];

export const SettingsScreen: React.FC = () => {
  const theme = useTheme();
  const { mode, setMode } = useThemeMode();
  const navigation = useNavigation<SettingsNavigation>();
  const puppy = usePuppyStore((state) => state.puppy);
  const clearPuppy = usePuppyStore((state) => state.clearPuppy);
  const journalEntries = useJournalStore((state) => state.entries);
  const clearJournal = useJournalStore((state) => state.clearAll);
  const trainingWeeks = useTrainingStore((state) => state.weeks);
  const resetTraining = useTrainingStore((state) => state.reset);
  const plans = useDailyPlanStore((state) => state.plans);
  const lessonEngagement = useDailyPlanStore((state) => state.lessonEngagement);
  const lastShownByWeek = useDailyPlanStore((state) => state.lastShownByWeek);
  const resetDailyPlan = useDailyPlanStore((state) => state.reset);
  const authUser = useAuthStore((state) => state.user);
  const authStatus = useAuthStore((state) => state.status);
  const authError = useAuthStore((state) => state.error);
  const signInWithEmail = useAuthStore((state) => state.signInWithEmail);
  const signInWithOAuth = useAuthStore((state) => state.signInWithOAuth);
  const signOut = useAuthStore((state) => state.signOut);
  const syncEnabled = useSyncStore((state) => state.syncEnabled);
  const setSyncEnabled = useSyncStore((state) => state.setSyncEnabled);
  const lastSyncedAt = usePuppyStore((state) => state.lastSyncedAt);
  const themeAnimation = React.useRef(new RNAnimated.Value(mode === "dark" ? 1 : 0)).current;
  const [isExporting, setIsExporting] = React.useState(false);
  const [isClearing, setIsClearing] = React.useState(false);
  const [showClearModal, setShowClearModal] = React.useState(false);
  const [lastExportAt, setLastExportAt] = React.useState<number | null>(() => {
    const stored = dataPrivacyPrefs.getNumber(LAST_EXPORT_AT_KEY);
    return typeof stored === "number" ? stored : null;
  });
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const toastOpacity = React.useRef(new RNAnimated.Value(0)).current;
  const toastTimeout = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [expandedSections, setExpandedSections] = React.useState<Record<SectionKey, boolean>>({
    profile: true,
    theme: true,
    privacy: true,
    feedback: true
  });
  const [emailInput, setEmailInput] = React.useState("");
  const [passkeyInput, setPasskeyInput] = React.useState("");
  const themeGlow = useSharedValue(0);

  React.useEffect(() => {
    RNAnimated.timing(themeAnimation, {
      toValue: mode === "dark" ? 1 : 0,
      duration: 240,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false
    }).start();
  }, [mode, themeAnimation]);
  React.useEffect(() => {
    themeGlow.value = 1;
    themeGlow.value = withTiming(0, {
      duration: 160,
      easing: ReanimatedEasing.out(ReanimatedEasing.quad)
    });
  }, [mode, themeGlow]);
  const themeGlowStyle = useAnimatedStyle(() => ({
    opacity: themeGlow.value * 0.6,
    transform: [
      {
        scale: 1 + themeGlow.value * 0.08
      }
    ]
  }));

  const friendlyDob = React.useMemo(() => {
    if (!puppy?.dob) {
      return "Add a birthday";
    }
    return new Date(puppy.dob).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }, [puppy?.dob]);

  const currentWeek = React.useMemo(() => {
    if (!puppy?.dob) {
      return null;
    }
    return getWeekNumberFromDob(puppy.dob);
  }, [puppy?.dob]);

  const formattedLastSync = React.useMemo(() => {
    if (!lastSyncedAt) {
      return null;
    }
    const date = new Date(lastSyncedAt);
    return `${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} on ${date.toLocaleDateString()}`;
  }, [lastSyncedAt]);

  const isAuthBusy = authStatus === "loading";

  const cardPalette = React.useMemo(
    () => ({
      profile: mode === "dark" ? "rgba(216,230,207,0.16)" : theme.palette.softSage,
      theme: mode === "dark" ? "rgba(214,224,232,0.14)" : theme.palette.softMist,
      privacy: mode === "dark" ? "rgba(249,226,195,0.16)" : theme.palette.warmHighlight,
      feedback: mode === "dark" ? "rgba(244,221,225,0.16)" : theme.palette.blush
    }),
    [mode, theme]
  );
  const handleToggleSection = React.useCallback((key: SectionKey) => {
    setExpandedSections((previous) => ({
      ...previous,
      [key]: !previous[key]
    }));
  }, []);

  React.useEffect(() => {
    return () => {
      if (toastTimeout.current) {
        clearTimeout(toastTimeout.current);
      }
    };
  }, []);

  const showToast = React.useCallback(
    (message: string) => {
      if (toastTimeout.current) {
        clearTimeout(toastTimeout.current);
      }
      setToastMessage(message);
      RNAnimated.timing(toastOpacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true
      }).start();
      toastTimeout.current = setTimeout(() => {
        RNAnimated.timing(toastOpacity, {
          toValue: 0,
          duration: 220,
          useNativeDriver: true
        }).start(({ finished }) => {
          if (finished) {
            setToastMessage(null);
          }
        });
      }, 2600);
    },
    [toastOpacity]
  );

  const handleToggleSync = React.useCallback(
    (enabled: boolean) => {
      setSyncEnabled(enabled);
      showToast(enabled ? "Cloud sync enabled" : "Cloud sync paused");
    },
    [setSyncEnabled, showToast]
  );

  const handlePasskeySignIn = React.useCallback(() => {
    if (!emailInput.trim() || !passkeyInput.trim()) {
      showToast("Add email and passkey to link cloud sync");
      return;
    }
    void signInWithEmail(emailInput, passkeyInput).then(() => {
      setEmailInput("");
      setPasskeyInput("");
    });
  }, [emailInput, passkeyInput, showToast, signInWithEmail]);

  const handleOAuthSignIn = React.useCallback(() => {
    void signInWithOAuth("google");
  }, [signInWithOAuth]);

  const handleSignOut = React.useCallback(() => {
    signOut();
    showToast("Signed out of cloud sync");
  }, [showToast, signOut]);

  const formattedLastExport = React.useMemo(() => {
    if (!lastExportAt) {
      return null;
    }
    return new Date(lastExportAt).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  }, [lastExportAt]);

  const handleExportData = React.useCallback(async () => {
    if (isExporting) {
      return;
    }
    setIsExporting(true);
    let exportFileUri: string | null = null;
    try {
      const metadata = {
        format: "grp-training-export/v1",
        generatedAt: new Date().toISOString()
      };
      const bundle = {
        metadata,
        puppyProfile: puppy ?? null,
        journalEntries,
        lessonLogs: {
          trainingWeeks,
          dailyPlans: plans,
          lessonEngagement,
          lastShownByWeek
        }
      };
      const payload = JSON.stringify(bundle, null, 2);
      const directory = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
      if (!directory) {
        throw new Error("No writable directory available");
      }
      const safeTimestamp = metadata.generatedAt.replace(/[:.]/g, "-");
      const fileName = `grp-training-export-${safeTimestamp}.json`;
      exportFileUri = `${directory}${fileName}`;
      await FileSystem.writeAsStringAsync(exportFileUri, payload, {
        encoding: FileSystem.EncodingType.UTF8
      });
      const result = await Share.share({
        title: "Export my puppy data",
        message: "Your puppy profile, journal entries, and lesson logs are ready.",
        url: exportFileUri
      });
      if (result.action === Share.sharedAction) {
        const timestamp = Date.now();
        dataPrivacyPrefs.set(LAST_EXPORT_AT_KEY, timestamp);
        setLastExportAt(timestamp);
        showToast("Your training memories are ready!");
      }
    } catch (error) {
      console.error("Failed to export data", error);
      Alert.alert(
        "Export failed",
        "We couldn't prepare your bundle. Please try again in a moment."
      );
    } finally {
      setIsExporting(false);
      if (exportFileUri) {
        try {
          await FileSystem.deleteAsync(exportFileUri, { idempotent: true });
        } catch {
          // Best-effort cleanup.
        }
      }
    }
  }, [
    isExporting,
    puppy,
    journalEntries,
    trainingWeeks,
    plans,
    lessonEngagement,
    lastShownByWeek,
    showToast
  ]);

  const handleClearData = React.useCallback(() => {
    setShowClearModal(true);
  }, []);

  const handleDismissClearModal = React.useCallback(() => {
    if (isClearing) {
      return;
    }
    setShowClearModal(false);
  }, [isClearing]);

  const handleConfirmClearData = React.useCallback(() => {
    if (isClearing) {
      return;
    }
    setIsClearing(true);
    try {
      clearPuppy();
      clearJournal();
      resetTraining();
      resetDailyPlan();
      dataPrivacyPrefs.delete(LAST_EXPORT_AT_KEY);
      setLastExportAt(null);
      showToast("Local data cleared.");
      setShowClearModal(false);
    } catch (error) {
      console.error("Failed to clear local data", error);
      Alert.alert(
        "Couldn't clear data",
        "Please restart the app and try again if this continues."
      );
    } finally {
      setIsClearing(false);
    }
  }, [clearPuppy, clearJournal, resetTraining, resetDailyPlan, showToast, isClearing]);

  const handleOpenFeedback = React.useCallback(() => {
    navigation.navigate("FeedbackModal");
  }, [navigation]);

  const handleVisitSite = React.useCallback(() => {
    Linking.openURL("https://goldenretriever.training");
  }, []);

  const previewBackground = themeAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: ["#FFF9F1", theme.palette.midnight]
  });
  const previewGlow = themeAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: ["rgba(255,255,255,0.85)", "rgba(255,255,255,0.16)"]
  });
  const previewSparkles = themeAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0.25, 0.7]
  });

  return (
    <View style={styles.screenWrapper}>
      <ScreenContainer scrollable>
        <Text style={[styles.heading, { color: theme.colors.textPrimary }]}>Settings</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          Tune your puppy profile, pick a theme, export memories, and send feedback.
        </Text>

      <CollapsibleCard
        label="Puppy Profile"
        backgroundColor={cardPalette.profile}
        borderColor={theme.colors.border}
        isExpanded={expandedSections.profile}
        onToggle={() => handleToggleSection("profile")}
        liftOnPress
      >
        <View style={styles.profileRow}>
          <View
            style={[
              styles.avatar,
              {
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface
              }
            ]}
          >
            {puppy?.photoUri ? (
              <Image source={{ uri: puppy.photoUri }} style={styles.avatarImage} />
            ) : (
              <FontAwesome5 name="paw" size={24} color={theme.colors.textMuted} />
            )}
          </View>
          <View style={styles.profileCopy}>
            <Text style={[styles.profileName, { color: theme.colors.textPrimary }]}>
              {puppy?.name ?? "Add a name"}
            </Text>
            <Text style={[styles.profileMeta, { color: theme.colors.textSecondary }]}>
              DOB · {friendlyDob}
            </Text>
            <Text style={[styles.profileMeta, { color: theme.colors.textSecondary }]}>
              Training week · {currentWeek ? `Week ${currentWeek}` : "Not set"}
            </Text>
          </View>
        </View>
        <Button
          label={puppy ? "Edit profile" : "Create profile"}
          onPress={() => navigation.navigate("EditPuppyProfile")}
          fullWidth
          style={{ marginTop: 16 }}
        />
      </CollapsibleCard>

      <CollapsibleCard
        label="Theme"
        backgroundColor={cardPalette.theme}
        borderColor={theme.colors.border}
        isExpanded={expandedSections.theme}
        onToggle={() => handleToggleSection("theme")}
      >
        <Text style={[styles.cardBody, { color: theme.colors.textSecondary }]}>
          Cozy pastels for daytime stories or a moonlit palette for evening snuggles.
        </Text>

        <View style={styles.themeOptionRow}>
          {THEME_OPTIONS.map((option) => {
            const selected = mode === option.key;
            return (
              <Pressable
                key={option.key}
                onPress={() => setMode(option.key)}
                style={styles.themeOptionPressable}
                accessibilityRole="button"
                accessibilityLabel={`${option.label} theme`}
                accessibilityState={{ selected }}
              >
                {({ pressed }) => (
                  <View
                    style={[
                      styles.themeOptionCard,
                      {
                        backgroundColor: selected ? theme.colors.card : theme.colors.surface,
                        borderColor: selected ? theme.colors.accent : theme.colors.overlay,
                        opacity: pressed ? 0.92 : 1
                      }
                    ]}
                  >
                    {selected ? (
                      <Reanimated.View
                        pointerEvents="none"
                        style={[
                          styles.themeGlow,
                          { backgroundColor: theme.palette.softSage },
                          themeGlowStyle
                        ]}
                      />
                    ) : null}
                    <Text style={styles.themeOptionEmoji}>{option.emoji}</Text>
                    <Text style={[styles.themeMoodTitle, { color: theme.colors.textPrimary }]}>
                      {option.label}
                    </Text>
                    <Text style={[styles.themeMoodCopy, { color: theme.colors.textSecondary }]}>
                      {option.description}
                    </Text>
                    <View
                      style={[
                        styles.themeOptionPill,
                        {
                          backgroundColor: selected
                            ? theme.palette.softSage
                            : theme.palette.softMist
                        }
                      ]}
                    >
                      <Text
                        style={[
                          styles.themeOptionPillText,
                          {
                            color: selected ? theme.colors.onPrimary : theme.colors.textSecondary
                          }
                        ]}
                      >
                        {option.tagline}
                      </Text>
                    </View>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        <RNAnimated.View
          style={[
            styles.themePreview,
            {
              backgroundColor: previewBackground,
              borderColor: theme.colors.overlay,
              shadowColor: theme.colors.overlay
            }
          ]}
        >
          <View style={styles.previewCopy}>
            <Text style={[styles.previewTitle, { color: theme.colors.textPrimary }]}>
              {mode === "light" ? "Daylight storybook" : "Evening wind-down"}
            </Text>
            <Text style={[styles.previewBody, { color: theme.colors.textSecondary }]}>
              {mode === "light"
                ? "Soft parchment backgrounds with gentle sage dividers."
                : "Twilight blues with ember accents for cozy reflection."}
            </Text>
          </View>
          <View style={styles.previewArt}>
            <RNAnimated.View style={[styles.previewHalo, { backgroundColor: previewGlow }]} />
            <Image source={puppyPreview} style={styles.previewImage} />
            <RNAnimated.View
              style={[
                styles.previewSparkle,
                styles.previewSparkleLeft,
                { opacity: previewSparkles }
              ]}
            />
            <RNAnimated.View
              style={[
                styles.previewSparkle,
                styles.previewSparkleRight,
                { opacity: previewSparkles }
              ]}
            />
          </View>
        </RNAnimated.View>
      </CollapsibleCard>

      <CollapsibleCard
        label="Data & Privacy"
        backgroundColor={cardPalette.privacy}
        borderColor={theme.colors.border}
        isExpanded={expandedSections.privacy}
        onToggle={() => handleToggleSection("privacy")}
      >
        <ActionRow
          title="Export My Data"
          body="Create a JSON bundle with your puppy profile, journal entries, and lesson logs."
          actionLabel={isExporting ? "Preparing…" : "Export"}
          onAction={handleExportData}
          disabled={isExporting}
          enableRipple
        />
        <Text style={[styles.exportMeta, { color: theme.colors.textSecondary }]}>
          {formattedLastExport ? `Last exported ${formattedLastExport}` : "No exports yet"}
        </Text>
        <View style={[styles.separator, { backgroundColor: theme.colors.overlay }]} />
        <ActionRow
          title="Clear All Local Data"
          body="Remove puppy details, journal entries, and lesson progress from this device."
          actionLabel={isClearing ? "Clearing…" : "Clear all"}
          destructive
          onAction={handleClearData}
          disabled={isClearing}
        />
        <View
          style={[
            styles.syncToggleRow,
            {
              borderColor: theme.colors.overlay
            }
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.syncToggleTitle, { color: theme.colors.textPrimary }]}>Cloud sync</Text>
            <Text style={[styles.syncToggleCopy, { color: theme.colors.textSecondary }]}>
              Keep your puppy profile, week math, and training streaks mirrored to our Supabase
              project whenever you sign in.
            </Text>
            <Text style={[styles.syncMeta, { color: theme.colors.textMuted }]}>
              {syncEnabled
                ? formattedLastSync
                  ? `Last synced ${formattedLastSync}`
                  : "Waiting for first sync"
                : "Sync paused on this device"}
            </Text>
          </View>
          <Switch
            value={syncEnabled}
            onValueChange={handleToggleSync}
            trackColor={{ true: theme.colors.primary, false: theme.colors.overlay }}
            thumbColor={syncEnabled ? theme.colors.onPrimary : theme.colors.surface}
          />
        </View>
        <View
          style={[
            styles.authPanel,
            {
              borderColor: theme.colors.overlay,
              backgroundColor: theme.colors.surface
            }
          ]}
        >
          <Text style={[styles.authTitle, { color: theme.colors.textPrimary }]}>Sign in to sync</Text>
          <Text style={[styles.authHint, { color: theme.colors.textSecondary }]}>
            {authUser
              ? `We’ll keep ${authUser.email} updated in the background.`
              : "Use a passkey or OAuth login to enable encrypted sync."}
          </Text>
          {!authUser ? (
            <>
              <View style={styles.authFieldGroup}>
                <Text style={[styles.authLabel, { color: theme.colors.textSecondary }]}>Email</Text>
                <TextInput
                  style={[
                    styles.authInput,
                    {
                      borderColor: theme.colors.overlay,
                      color: theme.colors.textPrimary
                    }
                  ]}
                  placeholder="pup-parent@example.com"
                  placeholderTextColor={theme.colors.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={emailInput}
                  onChangeText={setEmailInput}
                />
              </View>
              <View style={styles.authFieldGroup}>
                <Text style={[styles.authLabel, { color: theme.colors.textSecondary }]}>Passkey</Text>
                <TextInput
                  style={[
                    styles.authInput,
                    {
                      borderColor: theme.colors.overlay,
                      color: theme.colors.textPrimary
                    }
                  ]}
                  placeholder="••••••••"
                  placeholderTextColor={theme.colors.textMuted}
                  secureTextEntry
                  value={passkeyInput}
                  onChangeText={setPasskeyInput}
                />
              </View>
              <Button
                label={isAuthBusy ? "Linking…" : "Link my passkey"}
                onPress={handlePasskeySignIn}
                disabled={isAuthBusy}
                fullWidth
                style={{ marginTop: 8 }}
              />
              <Button
                label={isAuthBusy ? "Contacting Google…" : "Sign in with Google"}
                variant="secondary"
                onPress={handleOAuthSignIn}
                disabled={isAuthBusy}
                fullWidth
                style={{ marginTop: 8 }}
              />
            </>
          ) : (
            <Button
              label={isAuthBusy ? "Signing out…" : "Sign out"}
              variant="outline"
              onPress={handleSignOut}
              disabled={isAuthBusy}
              fullWidth
              style={{ marginTop: 12 }}
            />
          )}
          {authError ? (
            <Text style={[styles.authError, { color: theme.colors.warning }]}>{authError}</Text>
          ) : null}
        </View>
        <Text style={[styles.privacyCopy, { color: theme.colors.textMuted }]}>
          We only sync the puppy profile, DOB, and training-week math. Photos and journal entries
          stay local unless you export them. Supabase uses row-level security so only your account
          can read your data.
        </Text>
        <Button
          label="Privacy details"
          variant="outline"
          onPress={() => navigation.navigate("PrivacyModal")}
          style={{ marginTop: 18 }}
          fullWidth
        />
      </CollapsibleCard>

      <CollapsibleCard
        label="Feedback & About"
        backgroundColor={cardPalette.feedback}
        borderColor={theme.colors.border}
        isExpanded={expandedSections.feedback}
        onToggle={() => handleToggleSection("feedback")}
      >
        <Text style={[styles.cardBody, { color: theme.colors.textSecondary }]}>
          We read every note and use it to plan weekly improvements.
        </Text>
        <View style={styles.feedbackButtons}>
          <Button
            label="Share feedback in-app"
            onPress={handleOpenFeedback}
            fullWidth
            enableRipple
            rippleColor={theme.palette.softSage}
          />
          <Button
            label="Visit site"
            variant="secondary"
            onPress={handleVisitSite}
            fullWidth
            enableRipple
            rippleColor={theme.palette.softSage}
          />
        </View>
        <Text style={[styles.versionText, { color: theme.colors.textMuted }]}>
          Version {appVersion} · Crafted with extra belly rubs
        </Text>
      </CollapsibleCard>
      </ScreenContainer>
      {toastMessage ? (
        <RNAnimated.View
          pointerEvents="none"
          style={[
            styles.toast,
            {
              backgroundColor: theme.colors.card,
              borderColor: theme.colors.overlay,
              shadowColor: theme.colors.overlay,
              opacity: toastOpacity
            }
          ]}
        >
          <Text style={[styles.toastText, { color: theme.colors.textPrimary }]}>{toastMessage}</Text>
        </RNAnimated.View>
      ) : null}
      <Modal
        transparent
        animationType="fade"
        visible={showClearModal}
        onRequestClose={handleDismissClearModal}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border
              }
            ]}
          >
            <Image source={surprisedPuppy} style={styles.modalIllustration} />
            <Text style={[styles.modalTitle, { color: theme.colors.textPrimary }]}>Are you sure?</Text>
            <Text style={[styles.modalBody, { color: theme.colors.textSecondary }]}>
              Clearing local data removes your puppy profile, journal entries, and lesson logs from
              this device. This can't be undone.
            </Text>
            <View style={styles.modalActions}>
              <Button
                label="Keep data"
                variant="outline"
                onPress={handleDismissClearModal}
                fullWidth
                disabled={isClearing}
              />
              <Button
                label={isClearing ? "Clearing…" : "Clear everything"}
                variant="outline"
                onPress={handleConfirmClearData}
                fullWidth
                disabled={isClearing}
                style={[styles.modalDestructiveButton, { borderColor: theme.colors.error }]}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

type CollapsibleCardProps = {
  label: string;
  backgroundColor: string;
  borderColor: string;
  isExpanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  liftOnPress?: boolean;
};

const CollapsibleCard: React.FC<CollapsibleCardProps> = ({
  label,
  backgroundColor,
  borderColor,
  isExpanded,
  onToggle,
  children,
  liftOnPress = false
}) => {
  const theme = useTheme();
  const lift = useSharedValue(0);

  const liftStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: liftOnPress ? lift.value : 0
      }
    ],
    elevation: liftOnPress ? 6 + Math.abs(lift.value) : 0,
    shadowOpacity: liftOnPress ? 0.12 : 0.08
  }));

  const handlePressIn = React.useCallback(() => {
    if (!liftOnPress) {
      return;
    }
    lift.value = withSpring(-6, {
      damping: 18,
      stiffness: 280,
      mass: 0.5
    });
  }, [lift, liftOnPress]);

  const handlePressOut = React.useCallback(() => {
    if (!liftOnPress) {
      return;
    }
    lift.value = withSpring(0, {
      damping: 20,
      stiffness: 260,
      mass: 0.5
    });
  }, [lift, liftOnPress]);

  return (
    <Reanimated.View
      layout={Layout.springify().duration(180)}
      style={[
        styles.card,
        {
          backgroundColor,
          borderColor,
          shadowColor: theme.colors.overlay
        },
        liftStyle
      ]}
    >
      <SectionHeader
        label={label}
        isExpanded={isExpanded}
        onToggle={onToggle}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
      />
      {isExpanded ? (
        <Reanimated.View
          entering={FadeInDown.duration(180).springify()}
          exiting={FadeOutUp.duration(140)}
          style={styles.sectionBody}
        >
          {children}
        </Reanimated.View>
      ) : null}
    </Reanimated.View>
  );
};

type SectionHeaderProps = {
  label: string;
  isExpanded: boolean;
  onToggle: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
};

const SectionHeader: React.FC<SectionHeaderProps> = ({
  label,
  isExpanded,
  onToggle,
  onPressIn,
  onPressOut
}) => {
  const theme = useTheme();
  const progress = useSharedValue(isExpanded ? 1 : 0);

  React.useEffect(() => {
    progress.value = withTiming(isExpanded ? 1 : 0, {
      duration: 160,
      easing: ReanimatedEasing.out(ReanimatedEasing.quad)
    });
  }, [isExpanded, progress]);

  const chevronStyle = useAnimatedStyle(() => {
    const angle = interpolate(progress.value, [0, 1], [-90, 0]);
    return {
      transform: [{ rotate: `${angle}deg` }]
    };
  });

  return (
    <Pressable
      onPress={onToggle}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={styles.sectionHeaderPressable}
      accessibilityRole="button"
      accessibilityLabel={`${label} section`}
      accessibilityState={{ expanded: isExpanded }}
    >
      <View style={styles.sectionHeader}>
        <FontAwesome5
          name="paw"
          size={16}
          color={theme.colors.accent}
          style={{ marginRight: 8 }}
        />
        <Text style={[styles.sectionLabel, { color: theme.colors.textPrimary }]}>{label}</Text>
      </View>
      <Reanimated.View
        style={[
          styles.sectionChevron,
          {
            borderColor: theme.colors.overlay
          },
          chevronStyle
        ]}
      >
        <FontAwesome5 name="chevron-down" size={12} color={theme.colors.textSecondary} />
      </Reanimated.View>
    </Pressable>
  );
};

type ActionRowProps = {
  title: string;
  body: string;
  actionLabel: string;
  destructive?: boolean;
  disabled?: boolean;
  onAction: () => void;
  enableRipple?: boolean;
  rippleColor?: string;
};

const ActionRow: React.FC<ActionRowProps> = ({
  title,
  body,
  actionLabel,
  destructive,
  disabled,
  onAction,
  enableRipple,
  rippleColor
}) => {
  const theme = useTheme();
  return (
    <View style={styles.actionRow}>
      <View style={styles.actionCopy}>
        <Text style={[styles.actionTitle, { color: theme.colors.textPrimary }]}>{title}</Text>
        <Text style={[styles.actionBody, { color: theme.colors.textSecondary }]}>{body}</Text>
      </View>
      <Button
        label={actionLabel}
        size="sm"
        variant={destructive ? "outline" : "secondary"}
        onPress={onAction}
        disabled={disabled}
        enableRipple={enableRipple}
        rippleColor={rippleColor ?? theme.palette.softSage}
        style={[
          styles.actionButton,
          destructive && { borderColor: theme.colors.error },
          disabled && styles.actionButtonDisabled
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1
  },
  heading: {
    fontSize: 30,
    fontWeight: "700"
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 24
  },
  card: {
    borderRadius: 28,
    borderWidth: 1,
    padding: 20,
    marginBottom: 20
  },
  sectionHeaderPressable: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center"
  },
  sectionLabel: {
    fontSize: 18,
    fontWeight: "700"
  },
  sectionChevron: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12
  },
  sectionBody: {
    marginTop: 12
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center"
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 36
  },
  profileCopy: {
    flex: 1
  },
  profileName: {
    fontSize: 20,
    fontWeight: "700"
  },
  profileMeta: {
    fontSize: 14,
    marginTop: 2
  },
  cardBody: {
    fontSize: 15,
    lineHeight: 21,
    marginBottom: 16
  },
  themeOptionRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4
  },
  themeOptionPressable: {
    flex: 1
  },
  themeOptionCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16
  },
  themeGlow: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: 20
  },
  themeOptionEmoji: {
    fontSize: 24,
    marginBottom: 6
  },
  themeMoodTitle: {
    fontSize: 16,
    fontWeight: "700"
  },
  themeMoodCopy: {
    fontSize: 13,
    marginTop: 4
  },
  themeOptionPill: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginTop: 10
  },
  themeOptionPillText: {
    fontSize: 12,
    fontWeight: "600"
  },
  themePreview: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    marginTop: 16,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4
  },
  previewCopy: {
    flex: 1,
    paddingRight: 12
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: "700"
  },
  previewBody: {
    fontSize: 13,
    marginTop: 6,
    lineHeight: 18
  },
  previewArt: {
    width: 120,
    height: 120,
    alignItems: "center",
    justifyContent: "center"
  },
  previewHalo: {
    position: "absolute",
    width: "100%",
    height: "100%",
    borderRadius: 60
  },
  previewImage: {
    width: 110,
    height: 110,
    resizeMode: "contain"
  },
  previewSparkle: {
    position: "absolute",
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#FFFFFF"
  },
  previewSparkleLeft: {
    top: 18,
    left: 20
  },
  previewSparkleRight: {
    bottom: 20,
    right: 14
  },
  separator: {
    height: 1,
    marginVertical: 16
  },
  exportMeta: {
    fontSize: 12,
    marginTop: 8
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16
  },
  actionCopy: {
    flex: 1
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: "600"
  },
  actionBody: {
    fontSize: 13,
    marginTop: 2
  },
  actionButton: {
    minWidth: 110
  },
  actionButtonDisabled: {
    opacity: 0.6
  },
  feedbackButtons: {
    flexDirection: "column",
    gap: 12,
    marginTop: 16
  },
  versionText: {
    textAlign: "center",
    marginTop: 16,
    fontSize: 13
  },
  syncToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 20,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 20,
    marginTop: 24,
    gap: 16
  },
  syncToggleTitle: {
    fontSize: 16,
    fontWeight: "700"
  },
  syncToggleCopy: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6
  },
  syncMeta: {
    fontSize: 12,
    marginTop: 6
  },
  authPanel: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    marginTop: 20
  },
  authTitle: {
    fontSize: 16,
    fontWeight: "700"
  },
  authHint: {
    fontSize: 14,
    marginTop: 4
  },
  authFieldGroup: {
    marginTop: 12
  },
  authLabel: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 4
  },
  authInput: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    fontSize: 15
  },
  authError: {
    marginTop: 12,
    fontSize: 13,
    fontWeight: "600"
  },
  privacyCopy: {
    marginTop: 16,
    fontSize: 13,
    lineHeight: 18
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24
  },
  modalCard: {
    borderRadius: 28,
    borderWidth: 1,
    padding: 24,
    width: "100%"
  },
  modalIllustration: {
    width: 150,
    height: 130,
    alignSelf: "center",
    resizeMode: "contain",
    marginBottom: 12
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center"
  },
  modalBody: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 8
  },
  modalActions: {
    marginTop: 20,
    flexDirection: "column",
    gap: 12
  },
  modalDestructiveButton: {
    borderWidth: 1
  },
  toast: {
    position: "absolute",
    left: 24,
    right: 24,
    bottom: 32,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6
  },
  toastText: {
    textAlign: "center",
    fontWeight: "600"
  }
});
