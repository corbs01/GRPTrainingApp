import { beforeEach, describe, expect, it, vi } from "vitest";
import { getLessonDetailById } from "./index";
import * as contentLoader from "@lib/contentLoader";

// Mock contentLoader
vi.mock("@lib/contentLoader", () => ({
  getWeeks: vi.fn(),
  getLessonsByWeekId: vi.fn()
}));

describe("getLessonDetailById", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return undefined for empty lessonId", () => {
    vi.mocked(contentLoader.getWeeks).mockReturnValue([]);
    expect(getLessonDetailById("")).toBeUndefined();
    expect(getLessonDetailById("   ")).toBeUndefined();
  });

  it("should return undefined when lessonId is not found", () => {
    vi.mocked(contentLoader.getWeeks).mockReturnValue([
      {
        id: "week-08",
        number: 8,
        title: "Week 8",
        focus: "Focus area",
        lessonIds: ["lesson-1", "lesson-2"]
      }
    ]);

    vi.mocked(contentLoader.getLessonsByWeekId).mockReturnValue([
      {
        id: "lesson-1",
        title: "Lesson 1"
      },
      {
        id: "lesson-2",
        title: "Lesson 2"
      }
    ]);

    const result = getLessonDetailById("non-existent-lesson");
    expect(result).toBeUndefined();
  });

  it("should find lesson in first week", () => {
    const mockLesson = {
      id: "lesson-1",
      title: "Lesson 1",
      objective: "Test objective"
    };

    vi.mocked(contentLoader.getWeeks).mockReturnValue([
      {
        id: "week-08",
        number: 8,
        title: "Week 8",
        focus: "Focus area",
        lessonIds: ["lesson-1", "lesson-2"]
      }
    ]);

    vi.mocked(contentLoader.getLessonsByWeekId).mockReturnValue([
      mockLesson,
      {
        id: "lesson-2",
        title: "Lesson 2"
      }
    ]);

    const result = getLessonDetailById("lesson-1");
    expect(result).toEqual(mockLesson);
  });

  it("should find lesson in later week when not in first week", () => {
    const mockLesson = {
      id: "lesson-3",
      title: "Lesson 3",
      duration: "10 minutes"
    };

    vi.mocked(contentLoader.getWeeks).mockReturnValue([
      {
        id: "week-08",
        number: 8,
        title: "Week 8",
        focus: "Focus area",
        lessonIds: ["lesson-1", "lesson-2"]
      },
      {
        id: "week-09",
        number: 9,
        title: "Week 9",
        focus: "Focus area 2",
        lessonIds: ["lesson-3"]
      }
    ]);

    vi.mocked(contentLoader.getLessonsByWeekId)
      .mockReturnValueOnce([
        {
          id: "lesson-1",
          title: "Lesson 1"
        },
        {
          id: "lesson-2",
          title: "Lesson 2"
        }
      ])
      .mockReturnValueOnce([mockLesson]);

    const result = getLessonDetailById("lesson-3");
    expect(result).toEqual(mockLesson);
    expect(contentLoader.getLessonsByWeekId).toHaveBeenCalledWith("week-08");
    expect(contentLoader.getLessonsByWeekId).toHaveBeenCalledWith("week-09");
  });

  it("should return undefined when weeks array is empty", () => {
    vi.mocked(contentLoader.getWeeks).mockReturnValue([]);

    const result = getLessonDetailById("lesson-1");
    expect(result).toBeUndefined();
    expect(contentLoader.getLessonsByWeekId).not.toHaveBeenCalled();
  });

  it("should handle lesson with all optional fields", () => {
    const mockLesson = {
      id: "lesson-full",
      title: "Full Lesson",
      objective: "Objective",
      duration: "15 minutes",
      materials: ["Material 1", "Material 2"],
      steps: ["Step 1", "Step 2"],
      supportGuidelines: ["Guideline 1"],
      supportTopics: ["topic-1"],
      safetyNotes: "Safety note"
    };

    vi.mocked(contentLoader.getWeeks).mockReturnValue([
      {
        id: "week-08",
        number: 8,
        title: "Week 8",
        focus: "Focus area",
        lessonIds: ["lesson-full"]
      }
    ]);

    vi.mocked(contentLoader.getLessonsByWeekId).mockReturnValue([mockLesson]);

    const result = getLessonDetailById("lesson-full");
    expect(result).toEqual(mockLesson);
    expect(result?.materials).toHaveLength(2);
    expect(result?.steps).toHaveLength(2);
  });
});

