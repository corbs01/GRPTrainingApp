import { MMKV } from "react-native-mmkv";
import type {
  WeekContent,
  WeekLessonsSource,
  SupportCategory,
  LessonPlan,
  SupportTip,
  SupportLessonLink
} from "./contentLoader";

// Storage keys
const CACHE_KEY_WEEKS = "content:weeks";
const CACHE_KEY_LESSONS = "content:lessons";
const CACHE_KEY_SUPPORT = "content:support";
const CACHE_KEY_VERSION = "content:version";
const CACHE_KEY_METADATA = "content:metadata";

// Storage instance for content cache
const cacheStorage = new MMKV({ id: "grp-content-cache" });

// Configuration - can be overridden via environment variables or config
const DEFAULT_CONTENT_ENDPOINT = process.env.EXPO_PUBLIC_CONTENT_ENDPOINT || "";
const DEFAULT_CONTENT_VERSION = "1.0.0"; // Bundled version

export type ContentMetadata = {
  version: string;
  lastFetched: number;
  source: "remote" | "bundled" | "cache";
  signature?: string; // For signed JSON validation
};

export type RemoteContentPayload = {
  version: string;
  weeks?: unknown;
  lessons?: Record<string, unknown>;
  support?: {
    categories?: unknown;
  };
  signature?: string; // Optional signature for validation
};

export type CachedContent = {
  weeks: WeekContent[];
  lessons: Record<string, WeekLessonsSource>;
  support: SupportCategory[];
  metadata: ContentMetadata;
};

type ValidationResult<T> = {
  valid: boolean;
  data: T | null;
  errors: string[];
};

/**
 * Validates a semantic version string
 */
const isValidSemver = (version: string): boolean => {
  const semverRegex = /^\d+\.\d+\.\d+(-[a-zA-Z0-9.-]+)?(\+[a-zA-Z0-9.-]+)?$/;
  return semverRegex.test(version);
};

/**
 * Compares two semantic versions
 * Returns: -1 if v1 < v2, 0 if v1 === v2, 1 if v1 > v2
 */
export const compareVersions = (v1: string, v2: string): number => {
  if (!isValidSemver(v1) || !isValidSemver(v2)) {
    return 0; // Invalid versions are considered equal
  }

  const parseVersion = (v: string): number[] => {
    const base = v.split("+")[0].split("-")[0];
    return base.split(".").map(Number);
  };

  const parts1 = parseVersion(v1);
  const parts2 = parseVersion(v2);

  for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
    const a = parts1[i] || 0;
    const b = parts2[i] || 0;
    if (a < b) return -1;
    if (a > b) return 1;
  }

  return 0;
};

/**
 * Validates a week entry (reuses validation logic from contentLoader)
 */
const validateWeekEntry = (
  value: unknown,
  errors: string[],
  context: string
): WeekContent | null => {
  if (typeof value !== "object" || value === null) {
    errors.push(`${context} must be an object.`);
    return null;
  }

  const candidate = value as Record<string, unknown>;

  const isString = (v: unknown): v is string =>
    typeof v === "string" && v.trim().length > 0;

  if (!isString(candidate.id)) {
    errors.push(`${context} is missing an id.`);
    return null;
  }

  if (typeof candidate.number !== "number" || !Number.isInteger(candidate.number)) {
    errors.push(`${context} number must be an integer.`);
    return null;
  }

  if (!isString(candidate.title)) {
    errors.push(`${context} is missing a title.`);
    return null;
  }

  if (!isString(candidate.focus)) {
    errors.push(`${context} is missing a focus string.`);
    return null;
  }

  if (!Array.isArray(candidate.lessonIds)) {
    errors.push(`${context} lessonIds must be an array.`);
    return null;
  }

  const rawLessonIds = candidate.lessonIds;
  const invalidLessonId = rawLessonIds.some((id) => !isString(id));
  if (invalidLessonId) {
    errors.push(`${context} lessonIds must contain only strings.`);
    return null;
  }

  return {
    id: candidate.id.trim(),
    number: candidate.number,
    title: candidate.title.trim(),
    focus: candidate.focus.trim(),
    lessonIds: rawLessonIds as string[]
  };
};

/**
 * Validates a lesson plan
 */
const validateLesson = (
  value: unknown,
  errors: string[],
  context: string
): LessonPlan | null => {
  if (typeof value !== "object" || value === null) {
    errors.push(`${context} must be an object.`);
    return null;
  }

  const candidate = value as Record<string, unknown>;
  const isString = (v: unknown): v is string =>
    typeof v === "string" && v.trim().length > 0;

  if (!isString(candidate.id)) {
    errors.push(`${context} is missing a valid id.`);
    return null;
  }

  if (!isString(candidate.title)) {
    errors.push(`${context} is missing a valid title.`);
    return null;
  }

  const lesson: LessonPlan = {
    id: candidate.id.trim(),
    title: candidate.title.trim()
  };

  if (candidate.objective !== undefined) {
    if (!isString(candidate.objective)) {
      errors.push(`${context} objective must be a string.`);
    } else {
      lesson.objective = candidate.objective.trim();
    }
  }

  if (candidate.duration !== undefined) {
    if (!isString(candidate.duration)) {
      errors.push(`${context} duration must be a string.`);
    } else {
      lesson.duration = candidate.duration.trim();
    }
  }

  const asStringArray = (v: unknown): string[] | null => {
    if (v === undefined) return [];
    if (!Array.isArray(v)) return null;
    if (v.some((entry) => !isString(entry))) return null;
    return v as string[];
  };

  const materials = asStringArray(candidate.materials);
  if (materials !== null) lesson.materials = materials;

  const steps = asStringArray(candidate.steps);
  if (steps !== null) lesson.steps = steps;

  const guidelines = asStringArray(candidate.supportGuidelines);
  if (guidelines !== null) lesson.supportGuidelines = guidelines;

  const supportTopics = asStringArray(candidate.supportTopics);
  if (supportTopics !== null) lesson.supportTopics = supportTopics;

  if (candidate.safetyNotes !== undefined) {
    if (!isString(candidate.safetyNotes)) {
      errors.push(`${context} safetyNotes must be a string.`);
    } else {
      lesson.safetyNotes = candidate.safetyNotes.trim();
    }
  }

  return lesson;
};

/**
 * Validates a lesson file for a week
 */
const validateLessonFile = (
  weekId: string,
  value: unknown,
  errors: string[]
): WeekLessonsSource | null => {
  if (typeof value !== "object" || value === null) {
    errors.push(`Lessons file for ${weekId} must be an object.`);
    return null;
  }

  const candidate = value as Record<string, unknown>;
  const isString = (v: unknown): v is string =>
    typeof v === "string" && v.trim().length > 0;

  if (!isString(candidate.id)) {
    errors.push(`Lessons file for ${weekId} needs an id.`);
    return null;
  }

  if (candidate.id !== weekId) {
    errors.push(`Lessons file id ${candidate.id} does not match week id ${weekId}.`);
  }

  if (!isString(candidate.title)) {
    errors.push(`Lessons file for ${weekId} must include a title.`);
    return null;
  }

  const lessonsValue = candidate.lessons;
  if (!Array.isArray(lessonsValue)) {
    errors.push(`Lessons list for ${weekId} must be an array.`);
    return null;
  }

  const lessons: LessonPlan[] = [];
  lessonsValue.forEach((entry, index) => {
    const lesson = validateLesson(entry, errors, `Lesson ${index + 1} in ${weekId}`);
    if (lesson) {
      lessons.push(lesson);
    }
  });

  return {
    id: weekId,
    title: candidate.title.trim(),
    summary: isString(candidate.summary) ? candidate.summary.trim() : undefined,
    lessons
  };
};

/**
 * Validates a support category
 */
const validateSupportCategory = (
  value: unknown,
  errors: string[],
  context: string
): SupportCategory | null => {
  if (typeof value !== "object" || value === null) {
    errors.push(`${context} must be an object.`);
    return null;
  }

  const candidate = value as Record<string, unknown>;
  const isString = (v: unknown): v is string =>
    typeof v === "string" && v.trim().length > 0;

  if (!isString(candidate.id)) {
    errors.push(`${context} is missing an id.`);
    return null;
  }

  if (!isString(candidate.title)) {
    errors.push(`${context} is missing a title.`);
    return null;
  }

  if (!isString(candidate.description)) {
    errors.push(`${context} is missing a description.`);
    return null;
  }

  const asStringArray = (v: unknown): string[] | null => {
    if (v === undefined) return [];
    if (!Array.isArray(v)) return null;
    if (v.some((entry) => !isString(entry))) return null;
    return v as string[];
  };

  const keywords = asStringArray(candidate.keywords);
  if (!keywords) {
    errors.push(`${context} keywords must be an array of strings.`);
    return null;
  }

  if (!Array.isArray(candidate.items)) {
    errors.push(`${context} items must be an array.`);
    return null;
  }

  const items: SupportTip[] = [];
  (candidate.items as unknown[]).forEach((item, index) => {
    if (typeof item !== "object" || item === null) {
      errors.push(`${context} item ${index + 1} must be an object.`);
      return;
    }

    const tip = item as Record<string, unknown>;

    if (
      !isString(tip.id) ||
      !isString(tip.title) ||
      !isString(tip.summary) ||
      !isString(tip.doNow) ||
      !isString(tip.prevent) ||
      !isString(tip.trainerTip)
    ) {
      errors.push(`${context} item ${index + 1} is missing required fields.`);
      return;
    }

    const relatedLessonsValue = tip.relatedLessons;
    if (!Array.isArray(relatedLessonsValue)) {
      errors.push(`${context} item ${index + 1} relatedLessons must be an array.`);
      return;
    }

    const relatedLessons: SupportLessonLink[] = [];
    relatedLessonsValue.forEach((lesson, lessonIndex) => {
      if (typeof lesson !== "object" || lesson === null) {
        errors.push(
          `${context} item ${index + 1} related lesson ${lessonIndex + 1} must be an object.`
        );
        return;
      }
      const lessonCandidate = lesson as Record<string, unknown>;
      if (
        !isString(lessonCandidate.id) ||
        !isString(lessonCandidate.title) ||
        !isString(lessonCandidate.weekId)
      ) {
        errors.push(
          `${context} item ${index + 1} related lesson ${lessonIndex + 1} requires id, title, and weekId.`
        );
        return;
      }

      relatedLessons.push({
        id: lessonCandidate.id.trim(),
        title: lessonCandidate.title.trim(),
        weekId: lessonCandidate.weekId.trim()
      });
    });

    items.push({
      id: tip.id.trim(),
      title: tip.title.trim(),
      summary: tip.summary.trim(),
      doNow: tip.doNow.trim(),
      prevent: tip.prevent.trim(),
      trainerTip: tip.trainerTip.trim(),
      relatedLessons
    });
  });

  return {
    id: candidate.id.trim(),
    title: candidate.title.trim(),
    description: candidate.description.trim(),
    keywords,
    items
  };
};

/**
 * Validates the entire remote content payload
 */
const validateRemoteContent = (
  payload: RemoteContentPayload
): ValidationResult<CachedContent> => {
  const errors: string[] = [];

  // Validate version
  if (!payload.version || !isValidSemver(payload.version)) {
    errors.push("Invalid or missing version in remote content.");
  }

  // Validate weeks
  const weeks: WeekContent[] = [];
  if (payload.weeks) {
    if (!Array.isArray(payload.weeks)) {
      errors.push("Weeks must be an array.");
    } else {
      payload.weeks.forEach((week, index) => {
        const validated = validateWeekEntry(week, errors, `Week entry ${index + 1}`);
        if (validated) {
          weeks.push(validated);
        }
      });
      weeks.sort((a, b) => a.number - b.number);
    }
  }

  // Validate lessons
  const lessons: Record<string, WeekLessonsSource> = {};
  if (payload.lessons) {
    if (typeof payload.lessons !== "object" || Array.isArray(payload.lessons)) {
      errors.push("Lessons must be an object mapping week IDs to lesson data.");
    } else {
      Object.entries(payload.lessons).forEach(([weekId, lessonData]) => {
        const validated = validateLessonFile(weekId, lessonData, errors);
        if (validated) {
          lessons[weekId] = validated;
        }
      });
    }
  }

  // Validate support
  const support: SupportCategory[] = [];
  if (payload.support?.categories) {
    if (!Array.isArray(payload.support.categories)) {
      errors.push("Support categories must be an array.");
    } else {
      payload.support.categories.forEach((category, index) => {
        const validated = validateSupportCategory(
          category,
          errors,
          `Support category ${index + 1}`
        );
        if (validated) {
          support.push(validated);
        }
      });
    }
  }

  const valid = errors.length === 0;

  return {
    valid,
    data: valid
      ? {
          weeks,
          lessons,
          support,
          metadata: {
            version: payload.version || DEFAULT_CONTENT_VERSION,
            lastFetched: Date.now(),
            source: "remote",
            signature: payload.signature
          }
        }
      : null,
    errors
  };
};

/**
 * Fetches content from the remote endpoint
 */
export const fetchRemoteContent = async (
  endpoint?: string
): Promise<ValidationResult<CachedContent>> => {
  const url = endpoint || DEFAULT_CONTENT_ENDPOINT;

  if (!url) {
    return {
      valid: false,
      data: null,
      errors: ["No content endpoint configured."]
    };
  }

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      return {
        valid: false,
        data: null,
        errors: [`Failed to fetch content: ${response.status} ${response.statusText}`]
      };
    }

    const payload: RemoteContentPayload = await response.json();

    // TODO: Validate signature if provided (e.g., HMAC-SHA256)
    // For now, we'll just validate the structure

    return validateRemoteContent(payload);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return {
      valid: false,
      data: null,
      errors: [`Failed to fetch remote content: ${message}`]
    };
  }
};

/**
 * Saves content to local cache
 */
export const saveContentToCache = (content: CachedContent): void => {
  try {
    cacheStorage.set(CACHE_KEY_WEEKS, JSON.stringify(content.weeks));
    cacheStorage.set(CACHE_KEY_LESSONS, JSON.stringify(content.lessons));
    cacheStorage.set(CACHE_KEY_SUPPORT, JSON.stringify(content.support));
    cacheStorage.set(CACHE_KEY_VERSION, content.metadata.version);
    cacheStorage.set(CACHE_KEY_METADATA, JSON.stringify(content.metadata));
  } catch (error) {
    console.error("Failed to save content to cache:", error);
  }
};

/**
 * Loads content from local cache
 */
export const loadContentFromCache = (): CachedContent | null => {
  try {
    const weeksJson = cacheStorage.getString(CACHE_KEY_WEEKS);
    const lessonsJson = cacheStorage.getString(CACHE_KEY_LESSONS);
    const supportJson = cacheStorage.getString(CACHE_KEY_SUPPORT);
    const version = cacheStorage.getString(CACHE_KEY_VERSION);
    const metadataJson = cacheStorage.getString(CACHE_KEY_METADATA);

    if (!weeksJson || !lessonsJson || !supportJson || !version || !metadataJson) {
      return null;
    }

    const weeks = JSON.parse(weeksJson) as WeekContent[];
    const lessons = JSON.parse(lessonsJson) as Record<string, WeekLessonsSource>;
    const support = JSON.parse(supportJson) as SupportCategory[];
    const metadata = JSON.parse(metadataJson) as ContentMetadata;

    return {
      weeks,
      lessons,
      support,
      metadata
    };
  } catch (error) {
    console.error("Failed to load content from cache:", error);
    return null;
  }
};

/**
 * Gets the cached version, if any
 */
export const getCachedVersion = (): string | null => {
  try {
    return cacheStorage.getString(CACHE_KEY_VERSION) || null;
  } catch {
    return null;
  }
};

/**
 * Gets cached metadata
 */
export const getCachedMetadata = (): ContentMetadata | null => {
  try {
    const metadataJson = cacheStorage.getString(CACHE_KEY_METADATA);
    if (!metadataJson) return null;
    return JSON.parse(metadataJson) as ContentMetadata;
  } catch {
    return null;
  }
};

/**
 * Clears the content cache
 */
export const clearContentCache = (): void => {
  try {
    cacheStorage.delete(CACHE_KEY_WEEKS);
    cacheStorage.delete(CACHE_KEY_LESSONS);
    cacheStorage.delete(CACHE_KEY_SUPPORT);
    cacheStorage.delete(CACHE_KEY_VERSION);
    cacheStorage.delete(CACHE_KEY_METADATA);
  } catch (error) {
    console.error("Failed to clear content cache:", error);
  }
};


