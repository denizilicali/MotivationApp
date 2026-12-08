import React, { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { formatNotificationTime, parseNotificationTime } from '@/lib/validation';
import { colors, radii, spacing } from '@/theme';

export interface TimePickerModalProps {
  visible: boolean;
  time: string; // HH:mm
  title: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: (nextTime: string) => void;
  onCancel: () => void;
}

function timeStringToDate(time: string): Date {
  const parsed = parseNotificationTime(time) ?? { hour: 8, minute: 30 };
  const date = new Date();
  date.setHours(parsed.hour, parsed.minute, 0, 0);
  return date;
}

export function TimePickerModal({
  visible,
  time,
  title,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: TimePickerModalProps) {
  const [selectedDate, setSelectedDate] = useState<Date>(() => timeStringToDate(time));

  const handleChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') {
      if (event.type === 'set' && date) {
        onConfirm(formatNotificationTime(date.getHours(), date.getMinutes()));
      } else {
        onCancel();
      }
      return;
    }

    if (date) {
      setSelectedDate(date);
    }
  };

  if (!visible) return null;

  if (Platform.OS === 'android') {
    return (
      <DateTimePicker
        value={timeStringToDate(time)}
        mode="time"
        is24Hour
        display="default"
        onChange={handleChange}
      />
    );
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <Text variant="heading" align="center" style={styles.title}>
            {title}
          </Text>

          <DateTimePicker
            value={selectedDate}
            mode="time"
            display="spinner"
            onChange={handleChange}
            textColor={colors.inkPrimary}
            style={styles.picker}
          />

          <View style={styles.actions}>
            <Button
              label={confirmLabel}
              onPress={() =>
                onConfirm(
                  formatNotificationTime(selectedDate.getHours(), selectedDate.getMinutes())
                )
              }
            />
            <Button label={cancelLabel} variant="ghost" onPress={onCancel} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  title: {
    marginBottom: spacing.sm,
  },
  picker: {
    height: 180,
  },
  actions: {
    marginTop: spacing.md,
    gap: spacing.xs,
  },
});
