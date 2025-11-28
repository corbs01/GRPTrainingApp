import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  ActivityIndicator,
  Animated,
  Image,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
  NativeScrollEvent,
  NativeSyntheticEvent,
  useWindowDimensions
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Feather } from "@expo/vector-icons";
import { useNavigation, useRoute, RouteProp, useFocusEffect } from "@react-navigation/native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";

import { ScreenContainer } from "@components/ScreenContainer";
import { Button } from "@components/Button";
import { useTheme } from "@theme/index";
import type { AppTheme } from "@theme/theme";
import {
  getAllWeeks,
  getWeekLessonSummaries,
  LessonSummary,
  WeekSummary
} from "@data/index";
import { useJournalStore, JournalEntry } from "@state/journalStore";
import { processJournalPhoto, deleteJournalMedia } from "@lib/media";
import { RootTabParamList } from "@app/navigation/types";

type JournalTabNavigation = BottomTabNavigationProp<RootTabParamList, "Journal">;
type JournalRoute = RouteProp<RootTabParamList, "Journal">;
type PhotoAsset = {
  photoUri: string;
  thumbnailUri: string;
  isNew?: boolean;
};

export const JournalScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<JournalTabNavigation>();
  const route = useRoute<JournalRoute>();

  const [modalVisible, setModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [entryText, setEntryText] = useState("");
  const [selectedWeekId, setSelectedWeekId] = useState<string>();
  const [selectedLessonId, setSelectedLessonId] = useState<string>();
  const [photoAsset, setPhotoAsset] = useState<PhotoAsset>();
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [isSavingEntry, setIsSavingEntry] = useState(false);
  const [filterWeekId, setFilterWeekId] = useState<string | "all">("all");
  const [filterLessonId, setFilterLessonId] = useState<string | "all">("all");
  const [lightboxVisible, setLightboxVisible] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [entryPendingDelete, setEntryPendingDelete] = useState<JournalEntry | null>(null);
  const [isDeletingEntry, setIsDeletingEntry] = useState(false);
  const lightboxListRef = useRef<FlatList<JournalEntry>>(null);
  const window = useWindowDimensions();
  const gridColumns = window.width >= 820 ? 3 : 2;
  const gridGap = theme.spacing(0.75);
  const containerPadding = theme.spacing(2.5);
  const cardWidth = useMemo(() => {
    const availableWidth =
      window.width - containerPadding * 2 - gridGap * (gridColumns - 1);
    return Math.max(160, availableWidth / gridColumns);
  }, [containerPadding, gridColumns, gridGap, window.width]);
  const buildGridRows = useCallback(
    (entries: JournalEntry[]) => {
      const rows: JournalEntry[][] = [];
      for (let i = 0; i < entries.length; i += gridColumns) {
        rows.push(entries.slice(i, i + gridColumns));
      }
      return rows;
    },
    [gridColumns]
  );

  const entries = useJournalStore((state) => state.entries);
  const addEntry = useJournalStore((state) => state.addEntry);
  const updateEntry = useJournalStore((state) => state.updateEntry);
  const removeEntry = useJournalStore((state) => state.removeEntry);

  const weeks = useMemo<WeekSummary[]>(() => getAllWeeks(), []);
  const weekMap = useMemo(
    () => new Map(weeks.map((week) => [week.id, week])),
    [weeks]
  );
  const lessonsLookup = useMemo(() => {
    const map = new Map<string, Map<string, LessonSummary>>();
    weeks.forEach((week) => {
      const lessons = getWeekLessonSummaries(week.id);
      map.set(
        week.id,
        new Map(lessons.map((lesson) => [lesson.id, lesson]))
      );
    });
    return map;
  }, [weeks]);

  const weekOptions = useMemo(
    () =>
      weeks.map((week) => ({
        id: week.id,
        label: `Week ${week.number}`
      })),
    [weeks]
  );
  const defaultWeekId = weekOptions[0]?.id;

  const weekFilterOptions = useMemo(
    () => [
      { id: "all", label: "All weeks" },
      ...weekOptions
    ],
    [weekOptions]
  );

  const lessonFilterOptions = useMemo(() => {
    if (filterWeekId === "all") {
      return [];
    }
    const map = lessonsLookup.get(filterWeekId);
    if (!map) {
      return [];
    }
    return Array.from(map.values()).map((lesson) => ({
      id: lesson.id,
      label: lesson.title
    }));
  }, [filterWeekId, lessonsLookup]);

  useEffect(() => {
    if (filterWeekId === "all") {
      setFilterLessonId("all");
      return;
    }
    if (filterLessonId === "all") {
      return;
    }
    const lessonExists = lessonsLookup.get(filterWeekId)?.has(filterLessonId);
    if (!lessonExists) {
      setFilterLessonId("all");
    }
  }, [filterWeekId, filterLessonId, lessonsLookup]);

  const sections = useMemo(() => {
    const grouped = new Map<
      string,
      { title: string; data: JournalEntry[]; week?: WeekSummary }
    >();
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const entryMatches = (entry: JournalEntry) => {
      if (filterWeekId !== "all" && entry.weekId !== filterWeekId) {
        return false;
      }
      if (filterLessonId !== "all" && entry.lessonId !== filterLessonId) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      const weekTitle = weekMap.get(entry.weekId)?.title ?? "";
      const lessonTitle = entry.lessonId
        ? lessonsLookup.get(entry.weekId)?.get(entry.lessonId)?.title ?? ""
        : "";
      return `${entry.text} ${weekTitle} ${lessonTitle}`
        .toLowerCase()
        .includes(normalizedQuery);
    };

    entries.forEach((entry) => {
      if (!entryMatches(entry)) {
        return;
      }
      const week = weekMap.get(entry.weekId);
      const label = week
        ? `Week ${week.number} • ${week.title}`
        : "Unassigned Week";
      const key = week?.id ?? "unassigned";
      const existing = grouped.get(key);
      if (existing) {
        existing.data.push(entry);
      } else {
        grouped.set(key, {
          title: label,
          week,
          data: [entry]
        });
      }
    });

    return Array.from(grouped.values())
      .map((section) => ({
        ...section,
        data: [...section.data].sort((a, b) => b.createdAt - a.createdAt)
      }))
      .sort((a, b) => (b.week?.number ?? 0) - (a.week?.number ?? 0));
  }, [entries, filterLessonId, filterWeekId, lessonsLookup, searchQuery, weekMap]);

  const gridSections = useMemo(
    () =>
      sections.map((section) => ({
        ...section,
        data: buildGridRows(section.data)
      })),
    [buildGridRows, sections]
  );
  const flattenedEntries = useMemo(
    () => sections.flatMap((section) => section.data),
    [sections]
  );
  const photoEntries = useMemo(
    () => flattenedEntries.filter((entry) => Boolean(entry.photoUri)),
    [flattenedEntries]
  );

  const lessonsForSelectedWeek = useMemo(() => {
    if (!selectedWeekId) {
      return [];
    }

    return Array.from(
      lessonsLookup.get(selectedWeekId)?.values() ?? []
    );
  }, [lessonsLookup, selectedWeekId]);
  const resetComposer = useCallback(
    async (options?: { retainMedia?: boolean }) => {
      if (!options?.retainMedia && photoAsset?.isNew) {
        await deleteJournalMedia(photoAsset.photoUri);
        if (photoAsset.thumbnailUri) {
          await deleteJournalMedia(photoAsset.thumbnailUri);
        }
      }
      setEntryText("");
      setSelectedWeekId(undefined);
      setSelectedLessonId(undefined);
      setPhotoAsset(undefined);
      setEditingEntry(null);
    },
    [photoAsset]
  );

  const openModal = useCallback(
    (payload?: { weekId?: string; lessonId?: string; prefillText?: string }) => {
      setEditingEntry(null);
      setSelectedWeekId(payload?.weekId ?? defaultWeekId);
      setSelectedLessonId(payload?.lessonId);
      setEntryText(payload?.prefillText ?? "");
      setPhotoAsset(undefined);
      setModalVisible(true);
    },
    [defaultWeekId]
  );

  const closeModal = useCallback(() => {
    setModalVisible(false);
    void resetComposer();
  }, [resetComposer]);

  const handlePickerResult = useCallback(
    async (result: ImagePicker.ImagePickerResult) => {
      if (result.canceled || !result.assets?.length) {
        return;
      }
      try {
        setIsProcessingPhoto(true);
        if (photoAsset?.isNew) {
          await deleteJournalMedia(photoAsset.photoUri);
          if (photoAsset.thumbnailUri) {
            await deleteJournalMedia(photoAsset.thumbnailUri);
          }
        }
        const processed = await processJournalPhoto(result.assets[0].uri);
        setPhotoAsset({ ...processed, isNew: true });
      } catch (error) {
        Alert.alert(
          "Could not attach photo",
          "Try again or choose a different image."
        );
      } finally {
        setIsProcessingPhoto(false);
      }
    },
    [photoAsset]
  );

  const handlePickFromLibrary = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission needed",
        "Media library access is required to attach a photo."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: false,
      quality: 0.9
    });

    await handlePickerResult(result);
  }, [handlePickerResult]);

  const handleCapturePhoto = useCallback(async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission needed",
        "Camera access is required to capture a photo."
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.9
    });

    await handlePickerResult(result);
  }, [handlePickerResult]);

  const handleClearPhoto = useCallback(async () => {
    if (!photoAsset) {
      return;
    }
    if (photoAsset.isNew) {
      setIsProcessingPhoto(true);
      await deleteJournalMedia(photoAsset.photoUri);
      if (photoAsset.thumbnailUri) {
        await deleteJournalMedia(photoAsset.thumbnailUri);
      }
      setIsProcessingPhoto(false);
    }
    setPhotoAsset(undefined);
  }, [photoAsset]);

  const handleSaveEntry = useCallback(async () => {
    if (isSavingEntry) {
      return;
    }
    const trimmed = entryText.trim();

    if (!selectedWeekId) {
      Alert.alert("Incomplete entry", "Please choose a training week.");
      return;
    }

    if (!trimmed) {
      Alert.alert("Empty entry", "Add some notes before saving.");
      return;
    }

    try {
      setIsSavingEntry(true);
      if (editingEntry) {
        updateEntry(editingEntry.id, {
          weekId: selectedWeekId,
          lessonId: selectedLessonId,
          text: trimmed,
          photoUri: photoAsset?.photoUri,
          thumbnailUri: photoAsset?.thumbnailUri
        });
        if (
          editingEntry.photoUri &&
          editingEntry.photoUri !== photoAsset?.photoUri
        ) {
          await deleteJournalMedia(editingEntry.photoUri);
        }
        if (
          editingEntry.thumbnailUri &&
          editingEntry.thumbnailUri !== photoAsset?.thumbnailUri
        ) {
          await deleteJournalMedia(editingEntry.thumbnailUri);
        }
      } else {
        addEntry({
          weekId: selectedWeekId,
          lessonId: selectedLessonId,
          text: trimmed,
          photoUri: photoAsset?.photoUri,
          thumbnailUri: photoAsset?.thumbnailUri
        });
      }
      setModalVisible(false);
      await resetComposer({ retainMedia: true });
    } finally {
      setIsSavingEntry(false);
    }
  }, [addEntry, editingEntry, entryText, isSavingEntry, photoAsset, resetComposer, selectedLessonId, selectedWeekId, updateEntry]);

  const handleEditEntry = useCallback((entry: JournalEntry) => {
    setEditingEntry(entry);
    setSelectedWeekId(entry.weekId);
    setSelectedLessonId(entry.lessonId);
    setEntryText(entry.text);
    if (entry.photoUri) {
      setPhotoAsset({
        photoUri: entry.photoUri,
        thumbnailUri: entry.thumbnailUri ?? entry.photoUri,
        isNew: false
      });
    } else {
      setPhotoAsset(undefined);
    }
    setModalVisible(true);
  }, []);

  const performEntryDeletion = useCallback(
    async (entry: JournalEntry) => {
      removeEntry(entry.id);
      await deleteJournalMedia(entry.photoUri);
      if (entry.thumbnailUri && entry.thumbnailUri !== entry.photoUri) {
        await deleteJournalMedia(entry.thumbnailUri);
      }
      if (editingEntry?.id === entry.id) {
        setModalVisible(false);
        await resetComposer({ retainMedia: true });
      }
    },
    [editingEntry, removeEntry, resetComposer, setModalVisible]
  );

  const handleDeleteEntryRequest = useCallback((entry: JournalEntry) => {
    setEntryPendingDelete(entry);
  }, []);

  const handleConfirmDeleteEntry = useCallback(async () => {
    if (!entryPendingDelete || isDeletingEntry) {
      return;
    }
    const target = entryPendingDelete;
    setEntryPendingDelete(null);
    try {
      setIsDeletingEntry(true);
      await performEntryDeletion(target);
    } finally {
      setIsDeletingEntry(false);
    }
  }, [entryPendingDelete, isDeletingEntry, performEntryDeletion]);

  const handleCancelDeleteEntry = useCallback(() => {
    if (isDeletingEntry) {
      return;
    }
    setEntryPendingDelete(null);
  }, [isDeletingEntry]);

  const openLightboxAtEntry = useCallback(
    (entryId: string) => {
      const index = photoEntries.findIndex((entry) => entry.id === entryId);
      if (index === -1) {
        return;
      }
      setLightboxIndex(index);
      setLightboxVisible(true);
    },
    [photoEntries]
  );

  const closeLightbox = useCallback(() => setLightboxVisible(false), []);

  useEffect(() => {
    if (!lightboxVisible) {
      return;
    }
    requestAnimationFrame(() => {
      lightboxListRef.current?.scrollToIndex({
        index: lightboxIndex,
        animated: false
      });
    });
  }, [lightboxIndex, lightboxListRef, lightboxVisible]);

  const handleLightboxScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, layoutMeasurement } = event.nativeEvent;
      if (!layoutMeasurement.width) {
        return;
      }
      const rawIndex = Math.round(contentOffset.x / layoutMeasurement.width);
      const maxIndex = Math.max(photoEntries.length - 1, 0);
      const nextIndex = Math.min(Math.max(rawIndex, 0), maxIndex);
      if (!Number.isNaN(nextIndex) && nextIndex !== lightboxIndex) {
        setLightboxIndex(nextIndex);
      }
    },
    [lightboxIndex, photoEntries.length]
  );

  const getLightboxItemLayout = useCallback(
    (_: unknown, index: number) => ({
      length: window.width,
      offset: window.width * index,
      index
    }),
    [window.width]
  );

  const handleLightboxEdit = useCallback(() => {
    const target = photoEntries[lightboxIndex];
    if (!target) {
      return;
    }
    closeLightbox();
    requestAnimationFrame(() => {
      handleEditEntry(target);
    });
  }, [closeLightbox, handleEditEntry, lightboxIndex, photoEntries]);

  useFocusEffect(
    useCallback(() => {
      if (!route.params?.quickAdd) {
        return;
      }
      openModal({
        weekId: route.params.weekId,
        lessonId: route.params.lessonId,
        prefillText: route.params.prompt
      });
      navigation.setParams({ quickAdd: undefined, prompt: undefined });
    }, [
      navigation,
      openModal,
      route.params?.lessonId,
      route.params?.prompt,
      route.params?.quickAdd,
      route.params?.weekId
    ])
  );

  useEffect(() => {
    return () => {
      if (modalVisible && photoAsset?.isNew) {
        void deleteJournalMedia(photoAsset.photoUri);
        if (photoAsset.thumbnailUri) {
          void deleteJournalMedia(photoAsset.thumbnailUri);
        }
      }
    };
  }, [modalVisible, photoAsset]);

  const renderSectionHeader = ({
    section
  }: {
    section: { title: string; week?: WeekSummary };
  }) => (
    <View
      style={[
        styles.sectionHeader,
        {
          borderColor: theme.colors.border
        }
      ]}
    >
      <Text
        style={[
          styles.sectionTitle,
          { color: theme.colors.textPrimary }
        ]}
      >
        {section.title}
      </Text>
    </View>
  );

  const activeLightboxEntry = lightboxVisible
    ? photoEntries[lightboxIndex]
    : undefined;
  const activeLightboxWeek = activeLightboxEntry
    ? weekMap.get(activeLightboxEntry.weekId)
    : undefined;
  const activeLightboxDate = activeLightboxEntry
    ? new Date(activeLightboxEntry.createdAt).toLocaleDateString(undefined, {
        month: "long",
        day: "numeric",
        year: "numeric"
      })
    : undefined;

  type PhotoCardProps = {
    entry: JournalEntry;
    week?: WeekSummary;
    width: number;
    gridGap: number;
    theme: AppTheme;
    onOpenLightbox: (entryId: string) => void;
    onEdit: (entry: JournalEntry) => void;
    onDelete: (entry: JournalEntry) => void;
  };

  const PhotoCard: React.FC<PhotoCardProps> = ({
    entry,
    week,
    width,
    gridGap,
    theme,
    onOpenLightbox,
    onEdit,
    onDelete
  }) => {
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const hasPhoto = Boolean(entry.photoUri);
    const imageUri = entry.thumbnailUri ?? entry.photoUri;

    const handleLoad = useCallback(() => {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true
      }).start();
    }, [fadeAnim]);

    const handlePress = useCallback(() => {
      if (hasPhoto && entry.photoUri) {
        onOpenLightbox(entry.id);
        return;
      }
      onEdit(entry);
    }, [entry, hasPhoto, onEdit, onOpenLightbox]);

    return (
      <Pressable
        onPress={handlePress}
        onLongPress={() => onEdit(entry)}
        style={[
          styles.entryCard,
          {
            width,
            margin: gridGap / 2,
            backgroundColor: theme.colors.card,
            borderColor: theme.palette.softMist
          },
          theme.shadow.soft
        ]}
      >
        <View
          style={[
            styles.photoShell,
            {
              borderColor: `${theme.palette.softMist}55`,
              backgroundColor: theme.palette.pastelBeige
            }
          ]}
        >
          {hasPhoto && imageUri ? (
            <Animated.Image
              source={{ uri: imageUri }}
              style={[styles.photoImage, { opacity: fadeAnim }]}
              resizeMode="cover"
              onLoad={handleLoad}
            />
          ) : (
            <View
              style={[
                styles.photoPlaceholder,
                { backgroundColor: theme.palette.softMist }
              ]}
            >
              <Feather name="image" size={20} color={theme.colors.textSecondary} />
            </View>
          )}
          <View
            style={[
              styles.weekBadge,
              {
                backgroundColor: theme.colors.card,
                borderColor: theme.palette.softMist
              }
            ]}
          >
            <Text
              style={[
                styles.weekBadgeText,
                { color: theme.colors.textPrimary }
              ]}
            >
              {week ? `Week ${week.number}` : "Week ?"}
            </Text>
          </View>
          {entry.text ? (
            <View
              style={[
                styles.noteBadge,
                { backgroundColor: theme.colors.card }
              ]}
            >
              <Feather name="edit-3" size={12} color={theme.colors.textSecondary} />
            </View>
          ) : null}
          <Pressable
            onPress={(event) => {
              event.stopPropagation();
              onDelete(entry);
            }}
            hitSlop={12}
            style={styles.photoDeleteButton}
          >
            <Feather name="trash-2" size={14} color="#fff" />
          </Pressable>
        </View>
        {entry.text ? (
          <Text
            style={[styles.gridCaption, { color: theme.colors.textPrimary }]}
            numberOfLines={2}
          >
            {entry.text}
          </Text>
        ) : (
          <Text
            style={[styles.entryHint, { color: theme.colors.textMuted }]}
            numberOfLines={1}
          >
            Tap to add a note
          </Text>
        )}
      </Pressable>
    );
  };

  const isEditing = Boolean(editingEntry);

  const renderEntry = ({ item }: { item: JournalEntry[] }) => {
    return (
      <View style={styles.gridRow}>
        {item.map((entry) => {
          const week = weekMap.get(entry.weekId);
          return (
            <PhotoCard
              key={entry.id}
              entry={entry}
              week={week}
              width={cardWidth}
              gridGap={gridGap}
              theme={theme}
              onOpenLightbox={openLightboxAtEntry}
              onEdit={handleEditEntry}
              onDelete={handleDeleteEntryRequest}
            />
          );
        })}
        {item.length < gridColumns
          ? Array.from({ length: gridColumns - item.length }).map((_, fillerIndex) => (
              <View
                key={`spacer-${item[0]?.id ?? "row"}-${fillerIndex}`}
                style={{ width: cardWidth, margin: gridGap / 2 }}
              />
            ))
          : null}
      </View>
    );
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View style={styles.headingBlock}>
          <Text
            style={[
              styles.heading,
              { color: theme.colors.textPrimary }
            ]}
          >
            Daily Journal
          </Text>
          <Text
            style={[
              styles.body,
              { color: theme.colors.textSecondary }
            ]}
          >
            Log wins, challenges, and insights for each training lesson.
          </Text>
        </View>
        <Button
          label="Add Entry"
          icon={
            <Feather
              name="plus"
              size={18}
              color={theme.colors.onPrimary}
            />
          }
          onPress={() => openModal()}
        />
      </View>

      <View
        style={[
          styles.searchBar,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border
          }
        ]}
      >
        <Feather
          name="search"
          size={18}
          color={theme.colors.textSecondary}
          style={styles.searchIcon}
        />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search notes or lesson names"
          placeholderTextColor={theme.colors.textMuted}
          style={[
            styles.searchInput,
            { color: theme.colors.textPrimary }
          ]}
        />
      </View>

      <View style={styles.filterSection}>
        <Text style={[styles.filterLabel, { color: theme.colors.textSecondary }]}>Week filter</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {weekFilterOptions.map((option) => {
            const isSelected = filterWeekId === option.id;
            return (
              <Pressable
                key={option.id}
                onPress={() => setFilterWeekId(option.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isSelected
                      ? theme.colors.accent
                      : theme.colors.surface,
                    borderColor: theme.colors.border
                  }
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: isSelected
                        ? theme.colors.onAccent
                        : theme.colors.textPrimary
                    }
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {filterWeekId !== "all" && lessonFilterOptions.length > 0 && (
        <View style={styles.filterSection}>
          <Text style={[styles.filterLabel, { color: theme.colors.textSecondary }]}>Lesson filter</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            <Pressable
              key="lesson-all"
              onPress={() => setFilterLessonId("all")}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    filterLessonId === "all"
                      ? theme.colors.accent
                      : theme.colors.surface,
                  borderColor: theme.colors.border
                }
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color:
                      filterLessonId === "all"
                        ? theme.colors.onAccent
                        : theme.colors.textPrimary
                  }
                ]}
              >
                All lessons
              </Text>
            </Pressable>
            {lessonFilterOptions.map((option) => {
              const isSelected = filterLessonId === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => setFilterLessonId(option.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: isSelected
                        ? theme.colors.secondary
                        : theme.colors.surface,
                      borderColor: theme.colors.border
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color: isSelected
                          ? theme.colors.onSecondary
                          : theme.colors.textPrimary
                      }
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {sections.length > 0 ? (
        <SectionList
          sections={gridSections}
          keyExtractor={(item) => item.map((entry) => entry.id).join("-")}
          renderSectionHeader={renderSectionHeader}
          renderItem={renderEntry}
          contentContainerStyle={[
            styles.listContent,
            { paddingHorizontal: containerPadding }
          ]}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <View style={styles.emptyState}>
          <Feather
            name="book-open"
            size={32}
            color={theme.colors.textSecondary}
            style={styles.emptyIcon}
          />
          <Text
            style={[
              styles.emptyHeading,
              { color: theme.colors.textPrimary }
            ]}
          >
            No journal entries yet
          </Text>
          <Text
            style={[
              styles.emptyBody,
              { color: theme.colors.textSecondary }
            ]}
          >
            Start tracking your progress by adding notes for a week or lesson.
          </Text>
        </View>
      )}

      <Modal
        visible={Boolean(entryPendingDelete)}
        animationType="fade"
        transparent
        onRequestClose={handleCancelDeleteEntry}
      >
        <View style={styles.confirmOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={handleCancelDeleteEntry} />
          <View
            style={[
              styles.confirmCard,
              {
                backgroundColor: theme.colors.card,
                borderColor: theme.colors.border
              }
            ]}
          >
            <View
              style={[
                styles.confirmIconShell,
                { backgroundColor: theme.palette.softMist }
              ]}
            >
              <Feather name="trash-2" size={18} color={theme.colors.error} />
            </View>
            <Text style={[styles.confirmTitle, { color: theme.colors.textPrimary }]}>Delete this entry?</Text>
            <Text style={[styles.confirmBody, { color: theme.colors.textSecondary }]}>This action can&apos;t be undone.</Text>
            <View style={styles.confirmActions}>
              <Pressable
                style={[
                  styles.confirmButton,
                  {
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface
                  }
                ]}
                onPress={handleCancelDeleteEntry}
                disabled={isDeletingEntry}
              >
                <Text style={[styles.confirmButtonText, { color: theme.colors.textPrimary }]}>Keep entry</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.confirmButton,
                  styles.confirmDeleteButton,
                  {
                    backgroundColor: theme.colors.error,
                    borderColor: theme.colors.error,
                    opacity: isDeletingEntry ? 0.7 : 1
                  }
                ]}
                onPress={handleConfirmDeleteEntry}
                disabled={isDeletingEntry}
              >
                <Text style={[styles.confirmButtonText, { color: theme.colors.onError }]}>
                  {isDeletingEntry ? "Deleting..." : "Delete"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={lightboxVisible}
        animationType="fade"
        transparent
        onRequestClose={closeLightbox}
      >
        <View style={styles.lightboxOverlay}>
          <View style={styles.lightboxControls}>
            <Pressable style={styles.lightboxCloseButton} hitSlop={16} onPress={closeLightbox}>
              <Feather name="x" size={22} color="#fff" />
            </Pressable>
          </View>
          <FlatList
            ref={lightboxListRef}
            data={photoEntries}
            horizontal
            pagingEnabled
            style={styles.lightboxList}
            initialScrollIndex={lightboxIndex}
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleLightboxScroll}
            getItemLayout={getLightboxItemLayout}
            renderItem={({ item }) => (
              <View style={[styles.lightboxSlide, { width: window.width }]}>
                <Image
                  source={{ uri: item.photoUri }}
                  style={styles.lightboxImage}
                  resizeMode="contain"
                />
              </View>
            )}
          />
          {activeLightboxEntry ? (
            <View
              style={[styles.lightboxMeta, { backgroundColor: theme.colors.card }]}
            >
              <Text
                style={[styles.lightboxWeek, { color: theme.colors.textSecondary }]}
              >
                {activeLightboxWeek
                  ? `Week ${activeLightboxWeek.number}`
                  : "Week ?"}
              </Text>
              {activeLightboxDate ? (
                <Text
                  style={[styles.lightboxDate, { color: theme.colors.textMuted }]}
                >
                  {activeLightboxDate}
                </Text>
              ) : null}
              {activeLightboxEntry.text ? (
                <Text
                  style={[styles.lightboxCaption, { color: theme.colors.textPrimary }]}
                >
                  {activeLightboxEntry.text}
                </Text>
              ) : (
                <Text
                  style={[styles.lightboxCaption, { color: theme.colors.textSecondary }]}
                >
                  Add a note to remember this moment.
                </Text>
              )}
              <View style={styles.lightboxActions}>
                <Button
                  label="Edit entry"
                  variant="outline"
                  onPress={handleLightboxEdit}
                  style={styles.lightboxActionButton}
                />
                <Button
                  label="Delete"
                  variant="outline"
                  onPress={() => {
                    closeLightbox();
                    handleDeleteEntryRequest(activeLightboxEntry);
                  }}
                  style={styles.lightboxActionButton}
                />
              </View>
            </View>
          ) : null}
        </View>
      </Modal>

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={closeModal}
      >
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.modalWrapper}
          >
            <View
              style={[
                styles.modalContent,
                { backgroundColor: theme.colors.card }
              ]}
            >
              <View style={styles.modalHeader}>
                <Text
                  style={[
                    styles.modalTitle,
                    { color: theme.colors.textPrimary }
                  ]}
                >
                  {isEditing ? "Edit Journal Entry" : "New Journal Entry"}
                </Text>
                <Pressable onPress={closeModal} hitSlop={16}>
                  <Feather
                    name="x"
                    size={22}
                    color={theme.colors.textSecondary}
                  />
                </Pressable>
              </View>
              <ScrollView
                contentContainerStyle={styles.modalScrollContent}
                showsVerticalScrollIndicator={false}
              >
                <Text
                  style={[
                    styles.label,
                    { color: theme.colors.textSecondary }
                  ]}
                >
                  Training Week
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  {weekOptions.map((option) => {
                    const isSelected = selectedWeekId === option.id;
                    return (
                      <Pressable
                        key={option.id}
                        onPress={() => {
                          setSelectedWeekId(option.id);
                          setSelectedLessonId(undefined);
                        }}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: isSelected
                              ? theme.colors.accent
                              : theme.colors.surface,
                            borderColor: theme.colors.border
                          }
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            {
                              color: isSelected
                                ? theme.colors.onAccent
                                : theme.colors.textPrimary
                            }
                          ]}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {selectedWeekId && lessonsForSelectedWeek.length > 0 && (
                  <>
                    <Text
                      style={[
                        styles.label,
                        { color: theme.colors.textSecondary }
                      ]}
                    >
                      Lesson (optional)
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.chipRow}
                    >
                      {lessonsForSelectedWeek.map((lesson) => {
                        const isSelected =
                          selectedLessonId === lesson.id;
                        return (
                          <Pressable
                            key={lesson.id}
                            onPress={() =>
                              setSelectedLessonId(
                                isSelected ? undefined : lesson.id
                              )
                            }
                            style={[
                              styles.chip,
                              {
                                backgroundColor: isSelected
                                  ? theme.colors.secondary
                                  : theme.colors.surface,
                                borderColor: theme.colors.border
                              }
                            ]}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                {
                                  color: isSelected
                                    ? theme.colors.onSecondary
                                    : theme.colors.textPrimary
                                }
                              ]}
                            >
                              {lesson.title}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </>
                )}

                <Text
                  style={[
                    styles.label,
                    { color: theme.colors.textSecondary }
                  ]}
                >
                  Notes
                </Text>
                <TextInput
                  value={entryText}
                  onChangeText={setEntryText}
                  placeholder="What happened during training?"
                  placeholderTextColor={theme.colors.textMuted}
                  multiline
                  textAlignVertical="top"
                  style={[
                    styles.textArea,
                    {
                      borderColor: theme.colors.border,
                      backgroundColor: theme.colors.surface,
                      color: theme.colors.textPrimary
                    }
                  ]}
                />

                <View style={styles.photoRow}>
                  <Button
                    label="Use camera"
                    variant="outline"
                    icon={<Feather name="camera" size={16} color={theme.colors.textPrimary} />}
                    onPress={handleCapturePhoto}
                    disabled={isProcessingPhoto}
                    style={[styles.photoButton, { marginRight: theme.spacing(0.75) }]}
                  />
                  <Button
                    label={photoAsset ? "Replace from library" : "Choose from library"}
                    variant="outline"
                    icon={<Feather name="image" size={16} color={theme.colors.textPrimary} />}
                    onPress={handlePickFromLibrary}
                    disabled={isProcessingPhoto}
                    style={[styles.photoButton, { marginLeft: theme.spacing(0.75) }]}
                  />
                  {photoAsset && (
                    <Pressable
                      onPress={handleClearPhoto}
                      style={styles.clearPhoto}
                      hitSlop={16}
                      disabled={isProcessingPhoto}
                    >
                      <Feather
                        name="trash-2"
                        size={18}
                        color={theme.colors.textSecondary}
                      />
                    </Pressable>
                  )}
                </View>
                {isProcessingPhoto && (
                  <View style={styles.processingRow}>
                    <ActivityIndicator size="small" color={theme.colors.accent} />
                    <Text
                      style={[
                        styles.processingText,
                        { color: theme.colors.textSecondary }
                      ]}
                    >
                      Preparing photo...
                    </Text>
                  </View>
                )}
                {photoAsset?.photoUri && (
                  <Image
                    source={{ uri: photoAsset.photoUri }}
                    style={styles.previewImage}
                    resizeMode="cover"
                  />
                )}
              </ScrollView>

              <View style={styles.modalActions}>
                <Button
                  label="Cancel"
                  variant="outline"
                  onPress={closeModal}
                  style={styles.modalActionButton}
                />
                <Button
                  label={
                    isEditing
                      ? isSavingEntry
                        ? "Updating..."
                        : "Save Changes"
                      : isSavingEntry
                      ? "Saving..."
                      : "Save Entry"
                  }
                  onPress={handleSaveEntry}
                  disabled={
                    !selectedWeekId || entryText.trim().length === 0 || isSavingEntry || isProcessingPhoto
                  }
                  style={styles.modalActionButton}
                />
              </View>
              {isEditing && editingEntry ? (
                <Pressable
                  onPress={() => handleDeleteEntryRequest(editingEntry)}
                  style={styles.deleteEntryButton}
                >
                  <Feather name="trash-2" size={16} color={theme.colors.error} style={styles.deleteEntryIcon} />
                  <Text style={[styles.deleteEntryText, { color: theme.colors.error }]}>Delete entry</Text>
                </Pressable>
              ) : null}
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 16
  },
  headingBlock: {
    flex: 1,
    paddingRight: 16
  },
  heading: {
    fontSize: 26,
    fontWeight: "700",
    marginBottom: 6
  },
  body: {
    fontSize: 16,
    lineHeight: 22
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12
  },
  searchIcon: {
    marginRight: 8
  },
  searchInput: {
    flex: 1,
    fontSize: 16
  },
  listContent: {
    paddingBottom: 40
  },
  sectionHeader: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 4,
    marginTop: 16,
    marginBottom: 10
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600"
  },
  entryCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 12
  },
  gridRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    marginBottom: 4
  },
  photoShell: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: "hidden",
    position: "relative",
    marginBottom: 10
  },
  photoImage: {
    width: "100%",
    aspectRatio: 0.85
  },
  photoPlaceholder: {
    width: "100%",
    aspectRatio: 0.85,
    alignItems: "center",
    justifyContent: "center"
  },
  weekBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3
  },
  weekBadgeText: {
    fontSize: 11,
    fontWeight: "600"
  },
  noteBadge: {
    position: "absolute",
    bottom: 8,
    left: 8,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 4
  },
  photoDeleteButton: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "rgba(15,15,20,0.35)",
    borderRadius: 999,
    padding: 4
  },
  gridCaption: {
    fontSize: 14,
    lineHeight: 20
  },
  entryHint: {
    fontSize: 12,
    marginTop: 8
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 60
  },
  emptyIcon: {
    marginBottom: 12
  },
  emptyHeading: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 6
  },
  emptyBody: {
    fontSize: 15,
    textAlign: "center",
    maxWidth: 240,
    lineHeight: 22
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "flex-end"
  },
  modalWrapper: {
    flex: 1,
    justifyContent: "flex-end"
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
    maxHeight: "92%"
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700"
  },
  modalScrollContent: {
    paddingBottom: 20
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8
  },
  chipRow: {
    flexDirection: "row",
    marginBottom: 12
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8
  },
  chipText: {
    fontSize: 14,
    fontWeight: "600"
  },
  textArea: {
    minHeight: 120,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 16
  },
  filterSection: {
    marginBottom: 12
  },
  filterLabel: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 6
  },
  photoRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    marginBottom: 12
  },
  photoButton: {
    flexGrow: 1,
    flexBasis: "48%",
    marginBottom: 8
  },
  clearPhoto: {
    padding: 8
  },
  processingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12
  },
  processingText: {
    fontSize: 13,
    marginLeft: 8
  },
  previewImage: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 16,
    marginBottom: 16
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  modalActionButton: {
    flex: 1,
    marginHorizontal: 4
  },
  deleteEntryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16
  },
  deleteEntryText: {
    fontSize: 14,
    fontWeight: "600"
  },
  deleteEntryIcon: {
    marginRight: 8
  },
  confirmOverlay: {
    flex: 1,
    backgroundColor: "rgba(10, 12, 15, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24
  },
  confirmCard: {
    width: "100%",
    maxWidth: 420,
    borderWidth: 1,
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 20,
    alignItems: "center"
  },
  confirmIconShell: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12
  },
  confirmTitle: {
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center"
  },
  confirmBody: {
    fontSize: 14,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 20
  },
  confirmActions: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%"
  },
  confirmButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 12,
    marginHorizontal: 6,
    alignItems: "center"
  },
  confirmDeleteButton: {
    shadowColor: "#00000022",
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 }
  },
  confirmButtonText: {
    fontSize: 14,
    fontWeight: "600"
  },
  lightboxOverlay: {
    flex: 1,
    backgroundColor: "rgba(8, 10, 14, 0.92)",
    paddingTop: 40
  },
  lightboxControls: {
    position: "absolute",
    top: 32,
    right: 24,
    zIndex: 2
  },
  lightboxCloseButton: {
    padding: 8
  },
  lightboxSlide: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  lightboxList: {
    flex: 1
  },
  lightboxImage: {
    width: "90%",
    height: "80%"
  },
  lightboxMeta: {
    marginTop: "auto",
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24
  },
  lightboxWeek: {
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  lightboxDate: {
    fontSize: 13,
    marginTop: 4
  },
  lightboxCaption: {
    fontSize: 16,
    lineHeight: 22,
    marginTop: 12
  },
  lightboxActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16
  },
  lightboxActionButton: {
    flex: 1,
    marginHorizontal: 4
  }
});
