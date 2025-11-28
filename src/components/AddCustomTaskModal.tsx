import React from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";

import { Button } from "@components/Button";
import { useTheme } from "@theme/index";
import { getWeekById, getWeekByNumber } from "@data/index";
import { useCustomTasksStore } from "@state/customTasksStore";

type AddCustomTaskModalProps = {
  visible: boolean;
  initialWeekId?: string;
  allowWeekSelection?: boolean;
  onDismiss: () => void;
};

const MIN_WEEK = 8;
const MAX_WEEK = 52;

const weekNumberFromId = (weekId?: string): string => {
  if (!weekId) {
    return "";
  }
  const week = getWeekById(weekId);
  return week?.number ? String(week.number) : "";
};

export const AddCustomTaskModal: React.FC<AddCustomTaskModalProps> = ({
  visible,
  initialWeekId,
  allowWeekSelection = false,
  onDismiss
}) => {
  const theme = useTheme();
  const addTask = useCustomTasksStore((state) => state.addTask);
  const [title, setTitle] = React.useState("");
  const [details, setDetails] = React.useState("");
  const [weekInput, setWeekInput] = React.useState(() => weekNumberFromId(initialWeekId));
  const [error, setError] = React.useState<string>();

  React.useEffect(() => {
    if (visible) {
      setWeekInput(weekNumberFromId(initialWeekId));
    }
  }, [initialWeekId, visible]);

  const resolvedWeek = React.useMemo(() => {
    if (!allowWeekSelection) {
      return initialWeekId ? getWeekById(initialWeekId) : undefined;
    }
    const parsed = parseInt(weekInput, 10);
    if (!Number.isFinite(parsed)) {
      return undefined;
    }
    return getWeekByNumber(parsed);
  }, [allowWeekSelection, initialWeekId, weekInput]);

  const resetFields = React.useCallback(() => {
    setTitle("");
    setDetails("");
    setError(undefined);
    if (!allowWeekSelection && initialWeekId) {
      setWeekInput(weekNumberFromId(initialWeekId));
    }
  }, [allowWeekSelection, initialWeekId]);

  const handleDismiss = React.useCallback(() => {
    resetFields();
    onDismiss();
  }, [onDismiss, resetFields]);

  const handleSave = React.useCallback(() => {
    const trimmedTitle = title.trim();
    const trimmedDetails = details.trim();
    if (!trimmedTitle) {
      setError("Give the task a short title.");
      return;
    }
    const targetWeek = resolvedWeek;
    if (!targetWeek || targetWeek.number < MIN_WEEK || targetWeek.number > MAX_WEEK) {
      setError(`Pick a week between ${MIN_WEEK} and ${MAX_WEEK}.`);
      return;
    }
    addTask(targetWeek.id, trimmedTitle, trimmedDetails);
    resetFields();
    onDismiss();
  }, [addTask, details, onDismiss, resetFields, resolvedWeek, title]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleDismiss}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.backdrop}
      >
        <Pressable style={styles.dismissArea} onPress={handleDismiss} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border
            }
          ]}
        >
          <Text style={[styles.sheetTitle, { color: theme.colors.textPrimary }]}>
            Add custom task
          </Text>
          <Text style={[styles.sheetSub, { color: theme.colors.textSecondary }]}>
            Save a reminder or habit you want to revisit this week.
          </Text>

          {allowWeekSelection ? (
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
                Week number
              </Text>
              <TextInput
                value={weekInput}
                onChangeText={(text) => {
                  setWeekInput(text.replace(/[^0-9]/g, ""));
                  setError(undefined);
                }}
                placeholder="8 - 52"
                keyboardType="number-pad"
                style={[
                  styles.input,
                  {
                    borderColor: error ? theme.colors.warning : theme.colors.border,
                    color: theme.colors.textPrimary,
                    backgroundColor: theme.colors.surface
                  }
                ]}
                placeholderTextColor={theme.colors.textMuted}
                maxLength={2}
              />
            </View>
          ) : resolvedWeek ? (
            <Text style={[styles.fixedWeek, { color: theme.colors.textSecondary }]}>
              Week {resolvedWeek.number} · {resolvedWeek.title}
            </Text>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: theme.colors.textSecondary }]}>Title</Text>
            <TextInput
              value={title}
              onChangeText={(text) => {
                setTitle(text);
                setError(undefined);
              }}
              placeholder="e.g. Brush coat after dinner"
              placeholderTextColor={theme.colors.textMuted}
              style={[
                styles.input,
                {
                  borderColor: error ? theme.colors.warning : theme.colors.border,
                  color: theme.colors.textPrimary,
                  backgroundColor: theme.colors.surface
                }
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: theme.colors.textSecondary }]}>Notes</Text>
            <TextInput
              value={details}
              onChangeText={setDetails}
              placeholder="Add reminders or small steps (optional)"
              placeholderTextColor={theme.colors.textMuted}
              multiline
              numberOfLines={3}
              style={[
                styles.textarea,
                {
                  borderColor: theme.colors.border,
                  color: theme.colors.textPrimary,
                  backgroundColor: theme.colors.surface
                }
              ]}
            />
          </View>

          {error ? <Text style={[styles.errorText, { color: theme.colors.warning }]}>{error}</Text> : null}

          <View style={styles.actions}>
            <Button label="Cancel" variant="outline" onPress={handleDismiss} style={styles.actionButton} />
            <Button label="Save task" onPress={handleSave} style={styles.actionButton} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end"
  },
  dismissArea: {
    flex: 1
  },
  sheet: {
    padding: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "700"
  },
  sheetSub: {
    fontSize: 15,
    marginTop: 6,
    marginBottom: 16
  },
  fieldGroup: {
    marginBottom: 14
  },
  label: {
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 6
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15
  },
  textarea: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    minHeight: 80,
    textAlignVertical: "top"
  },
  fixedWeek: {
    fontSize: 14,
    marginBottom: 12
  },
  errorText: {
    fontSize: 13,
    marginBottom: 12
  },
  actions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8
  },
  actionButton: {
    flex: 1,
    marginHorizontal: 4
  }
});
