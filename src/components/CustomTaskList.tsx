import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";

import { useTheme } from "@theme/index";
import { CustomTask } from "@state/customTasksStore";

type CustomTaskListProps = {
  tasks: CustomTask[];
  onRemove?: (taskId: string) => void;
};

export const CustomTaskList: React.FC<CustomTaskListProps> = ({ tasks, onRemove }) => {
  const theme = useTheme();

  if (tasks.length === 0) {
    return null;
  }

  return (
    <View
      style={[
        styles.container,
        { borderColor: theme.colors.border, backgroundColor: theme.colors.surface }
      ]}
    >
      {tasks.map((task) => (
        <View key={task.id} style={styles.taskRow}>
          <View style={styles.copy}>
            <Text style={[styles.title, { color: theme.colors.textPrimary }]}>{task.title}</Text>
            {task.details ? (
              <Text style={[styles.details, { color: theme.colors.textSecondary }]}>
                {task.details}
              </Text>
            ) : null}
            <Text style={[styles.timestamp, { color: theme.colors.textMuted }]}>
              Added {new Date(task.createdAt).toLocaleDateString()}
            </Text>
          </View>
          {onRemove ? (
            <Pressable
              hitSlop={12}
              onPress={() => onRemove(task.id)}
              accessibilityRole="button"
              style={styles.deleteButton}
            >
              <Feather name="trash-2" size={16} color={theme.colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 8
  },
  copy: {
    flex: 1,
    paddingRight: 12
  },
  title: {
    fontSize: 16,
    fontWeight: "600"
  },
  details: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 2
  },
  timestamp: {
    fontSize: 12,
    marginTop: 4
  },
  deleteButton: {
    padding: 4
  }
});
