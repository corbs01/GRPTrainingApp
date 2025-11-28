import React from "react";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

import { mmkvStorage } from "@lib/index";

export type CustomTask = {
  id: string;
  weekId: string;
  title: string;
  details?: string;
  createdAt: number;
};

type CustomTaskState = {
  tasksByWeek: Record<string, CustomTask[]>;
  addTask: (weekId: string, title: string, details?: string) => CustomTask;
  removeTask: (weekId: string, taskId: string) => void;
};

const createTaskId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const useCustomTasksStore = create<CustomTaskState>()(
  persist(
    (set) => ({
      tasksByWeek: {},
      addTask: (weekId, title, details) => {
        const trimmedTitle = title.trim();
        const trimmedDetails = details?.trim();
        if (!trimmedTitle) {
          throw new Error("Task title is required");
        }

        const task: CustomTask = {
          id: createTaskId(),
          weekId,
          title: trimmedTitle,
          details: trimmedDetails || undefined,
          createdAt: Date.now()
        };

        set((state) => {
          const previous = state.tasksByWeek[weekId] ?? [];
          return {
            tasksByWeek: {
              ...state.tasksByWeek,
              [weekId]: [task, ...previous]
            }
          };
        });

        return task;
      },
      removeTask: (weekId, taskId) =>
        set((state) => {
          const existing = state.tasksByWeek[weekId];
          if (!existing) {
            return state;
          }
          const filtered = existing.filter((task) => task.id !== taskId);
          const nextByWeek = { ...state.tasksByWeek };
          if (filtered.length === 0) {
            delete nextByWeek[weekId];
          } else {
            nextByWeek[weekId] = filtered;
          }
          return {
            tasksByWeek: nextByWeek
          };
        })
    }),
    {
      name: "grp-custom-tasks",
      storage: createJSONStorage(() => mmkvStorage)
    }
  )
);

export const useCustomTasksForWeek = (weekId?: string) =>
  useCustomTasksStore(
    React.useCallback(
      (state) => (weekId ? state.tasksByWeek[weekId] ?? [] : []),
      [weekId]
    )
  );

export const getCustomTasksForWeek = (weekId: string): CustomTask[] =>
  useCustomTasksStore.getState().tasksByWeek[weekId] ?? [];
