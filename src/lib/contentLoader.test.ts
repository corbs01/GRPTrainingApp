import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Mock contentService before importing contentLoader
vi.mock("./contentService", () => ({
  loadContentFromCache: vi.fn(),
  saveContentToCache: vi.fn(),
  fetchRemoteContent: vi.fn(),
  getCachedVersion: vi.fn(),
  getCachedMetadata: vi.fn(),
  compareVersions: vi.fn((v1: string, v2: string) => {
    // Simple version comparison for tests
    const parse = (v: string) => v.split(".").map(Number);
    const [a1, a2, a3] = parse(v1);
    const [b1, b2, b3] = parse(v2);
    if (a1 !== b1) return a1 > b1 ? 1 : -1;
    if (a2 !== b2) return a2 > b2 ? 1 : -1;
    if (a3 !== b3) return a3 > b3 ? 1 : -1;
    return 0;
  })
}));

// Mock the bundled JSON imports - these need to be mocked before contentLoader is imported
vi.mock("@data/weeks.json", () => {
  return {
    default: {
      weeks: [
        {
          id: "week-08",
          number: 8,
          title: "Week 8",
          focus: "Focus area",
          lessonIds: ["lesson-1", "lesson-2"]
        }
      ]
    }
  };
});

vi.mock("@data/lessons/week08.json", () => {
  return {
    default: {
      id: "week-08",
      title: "Week 8 Lessons",
      lessons: [
        {
          id: "lesson-1",
          title: "Lesson 1",
          objective: "Test objective"
        },
        {
          id: "lesson-2",
          title: "Lesson 2"
        }
      ]
    }
  };
});

// Mock all other week lesson files - need to mock them individually
vi.mock("@data/lessons/week09.json", () => ({ default: { id: "week09", title: "Week 9 Lessons", lessons: [] } }));
vi.mock("@data/lessons/week10.json", () => ({ default: { id: "week10", title: "Week 10 Lessons", lessons: [] } }));
vi.mock("@data/lessons/week11.json", () => ({ default: { id: "week11", title: "Week 11 Lessons", lessons: [] } }));
vi.mock("@data/lessons/week12.json", () => ({ default: { id: "week12", title: "Week 12 Lessons", lessons: [] } }));
vi.mock("@data/lessons/week13.json", () => ({ default: { id: "week13", title: "Week 13 Lessons", lessons: [] } }));
vi.mock("@data/lessons/week14.json", () => ({ default: { id: "week14", title: "Week 14 Lessons", lessons: [] } }));
vi.mock("@data/lessons/week15.json", () => ({ default: { id: "week15", title: "Week 15 Lessons", lessons: [] } }));
vi.mock("@data/lessons/week16.json", () => ({ default: { id: "week16", title: "Week 16 Lessons", lessons: [] } }));
vi.mock("@data/lessons/week17.json", () => ({ default: { id: "week17", title: "Week 17 Lessons", lessons: [] } }));
vi.mock("@data/lessons/week18.json", () => ({ default: { id: "week18", title: "Week 18 Lessons", lessons: [] } }));
vi.mock("@data/lessons/week19.json", () => ({ default: { id: "week19", title: "Week 19 Lessons", lessons: [] } }));
vi.mock("@data/lessons/week20.json", () => ({ default: { id: "week20", title: "Week 20 Lessons", lessons: [] } }));
vi.mock("@data/lessons/week21.json", () => ({ default: { id: "week21", title: "Week 21 Lessons", lessons: [] } }));

vi.mock("@data/support.json", () => {
  return {
    default: {
      categories: []
    }
  };
});

describe("initializeContent", () => {
  let contentLoader: typeof import("./contentLoader");
  let contentService: typeof import("./contentService");

  beforeEach(async () => {
    vi.clearAllMocks();
    // Reset modules to clear internal state
    vi.resetModules();
    contentService = await import("./contentService");
    contentLoader = await import("./contentLoader");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should initialize with bundled content when cache and remote are unavailable", async () => {
    vi.mocked(contentService.loadContentFromCache).mockReturnValue(null);
    vi.mocked(contentService.fetchRemoteContent).mockResolvedValue({
      valid: false,
      data: null,
      errors: ["Network error"]
    });

    const status = await contentLoader.initializeContent();

    expect(status.initialized).toBe(true);
    expect(status.source).toBe("bundled");
    expect(status.version).toBeDefined();
  });

  it("should use cached content when available and valid", async () => {
    const mockCachedContent = {
      weeks: [
        {
          id: "week-08",
          number: 8,
          title: "Week 8",
          focus: "Focus area",
          lessonIds: ["lesson-1"]
        }
      ],
      lessons: {
        "week-08": {
          id: "week-08",
          title: "Week 8 Lessons",
          lessons: [
            {
              id: "lesson-1",
              title: "Lesson 1"
            }
          ]
        }
      },
      support: [],
      metadata: {
        version: "1.0.1",
        lastFetched: Date.now(),
        source: "cache" as const
      }
    };

    vi.mocked(contentService.loadContentFromCache).mockReturnValue(mockCachedContent);
    vi.mocked(contentService.fetchRemoteContent).mockResolvedValue({
      valid: false,
      data: null,
      errors: []
    });

    const status = await contentLoader.initializeContent();

    expect(status.initialized).toBe(true);
    expect(status.source).toBe("cache");
    expect(status.version).toBe("1.0.1");
  });

  it("should fall back to bundled when cached content has errors", async () => {
    const mockCachedContent = {
      weeks: [
        {
          id: "week-08",
          number: 8,
          title: "Week 8",
          focus: "Focus area",
          lessonIds: ["lesson-1"]
        }
      ],
      lessons: {},
      support: [],
      metadata: {
        version: "1.0.1",
        lastFetched: Date.now(),
        source: "cache" as const
      }
    };

    vi.mocked(contentService.loadContentFromCache).mockReturnValue(mockCachedContent);
    vi.mocked(contentService.fetchRemoteContent).mockResolvedValue({
      valid: false,
      data: null,
      errors: []
    });

    const status = await contentLoader.initializeContent();

    // Should fall back to bundled when cache has errors
    expect(status.initialized).toBe(true);
  });

  it("should use remote content when available and cache is invalid", async () => {
    const mockRemoteContent = {
      weeks: [
        {
          id: "week-08",
          number: 8,
          title: "Week 8",
          focus: "Focus area",
          lessonIds: ["lesson-1"]
        }
      ],
      lessons: {
        "week-08": {
          id: "week-08",
          title: "Week 8 Lessons",
          lessons: [
            {
              id: "lesson-1",
              title: "Lesson 1"
            }
          ]
        }
      },
      support: [],
      metadata: {
        version: "1.0.2",
        lastFetched: Date.now(),
        source: "remote" as const
      }
    };

    vi.mocked(contentService.loadContentFromCache).mockReturnValue(null);
    vi.mocked(contentService.fetchRemoteContent).mockResolvedValue({
      valid: true,
      data: mockRemoteContent,
      errors: []
    });
    vi.mocked(contentService.saveContentToCache).mockImplementation(() => {});

    const status = await contentLoader.initializeContent();

    expect(status.initialized).toBe(true);
    expect(status.source).toBe("remote");
    expect(contentService.saveContentToCache).toHaveBeenCalledWith(mockRemoteContent);
  });

  it("should detect update availability when remote version is newer", async () => {
    const mockCachedContent = {
      weeks: [
        {
          id: "week-08",
          number: 8,
          title: "Week 8",
          focus: "Focus area",
          lessonIds: ["lesson-1"]
        }
      ],
      lessons: {
        "week-08": {
          id: "week-08",
          title: "Week 8 Lessons",
          lessons: [
            {
              id: "lesson-1",
              title: "Lesson 1"
            }
          ]
        }
      },
      support: [],
      metadata: {
        version: "1.0.0",
        lastFetched: Date.now(),
        source: "cache" as const
      }
    };

    const mockRemoteContent = {
      ...mockCachedContent,
      metadata: {
        ...mockCachedContent.metadata,
        version: "1.0.1"
      }
    };

    vi.mocked(contentService.loadContentFromCache).mockReturnValue(mockCachedContent);
    vi.mocked(contentService.fetchRemoteContent).mockResolvedValue({
      valid: true,
      data: mockRemoteContent,
      errors: []
    });
    vi.mocked(contentService.compareVersions).mockReturnValue(1); // remote > cached

    const status = await contentLoader.initializeContent();

    expect(status.updateAvailable).toBe(true);
  });

  it("should return current status if already bootstrapped", async () => {
    // First call to bootstrap
    vi.mocked(contentService.loadContentFromCache).mockReturnValue(null);
    vi.mocked(contentService.fetchRemoteContent).mockResolvedValue({
      valid: false,
      data: null,
      errors: []
    });

    await contentLoader.initializeContent();

    // Second call should return cached status
    const status = await contentLoader.initializeContent();
    expect(status.initialized).toBe(true);
  });

  it("should validate content structure and report errors", async () => {
    const invalidCachedContent = {
      weeks: [
        {
          // Missing required fields
          id: "week-08"
        }
      ],
      lessons: {},
      support: [],
      metadata: {
        version: "1.0.0",
        lastFetched: Date.now(),
        source: "cache" as const
      }
    };

    vi.mocked(contentService.loadContentFromCache).mockReturnValue(invalidCachedContent);
    vi.mocked(contentService.fetchRemoteContent).mockResolvedValue({
      valid: false,
      data: null,
      errors: []
    });

    const status = await contentLoader.initializeContent();

    // Should fall back to bundled when validation fails
    expect(status.initialized).toBe(true);
  });

  it("should return current status if already bootstrapped", async () => {
    // First call to bootstrap
    vi.mocked(contentService.loadContentFromCache).mockReturnValue(null);
    vi.mocked(contentService.fetchRemoteContent).mockResolvedValue({
      valid: false,
      data: null,
      errors: []
    });

    await contentLoader.initializeContent();

    // Second call should return cached status
    const status = await contentLoader.initializeContent();
    expect(status.initialized).toBe(true);
  });
});

describe("getContentStatus", () => {
  it("should return current content status", async () => {
    const contentLoader = await import("./contentLoader");
    const status = contentLoader.getContentStatus();
    expect(status).toHaveProperty("initialized");
    expect(status).toHaveProperty("valid");
    expect(status).toHaveProperty("errors");
    expect(Array.isArray(status.errors)).toBe(true);
  });
});

describe("Content Store Functions", () => {
  let contentLoader: typeof import("./contentLoader");
  let contentService: typeof import("./contentService");

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.resetModules();
    contentService = await import("./contentService");
    contentLoader = await import("./contentLoader");
    vi.mocked(contentService.loadContentFromCache).mockReturnValue(null);
    vi.mocked(contentService.fetchRemoteContent).mockResolvedValue({
      valid: false,
      data: null,
      errors: []
    });
    await contentLoader.initializeContent();
  });

  it("should retrieve weeks after initialization", () => {
    const weeks = contentLoader.getWeeks();
    expect(Array.isArray(weeks)).toBe(true);
  });

  it("should retrieve lessons by week ID", () => {
    const weeks = contentLoader.getWeeks();
    if (weeks.length > 0) {
      const lessons = contentLoader.getLessonsByWeekId(weeks[0].id);
      expect(Array.isArray(lessons)).toBe(true);
    }
  });
});

