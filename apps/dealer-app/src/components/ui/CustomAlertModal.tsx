import React from 'react';
import { Modal, View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, ICON_SIZE, RADIUS, TYPE } from '../../constants/theme';
import { Button } from './Button';

export interface CustomAlertModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  iconName?: keyof typeof Ionicons.glyphMap;
  variant?: 'danger' | 'warning' | 'info';
  onConfirm: () => void;
  onCancel?: () => void;
}

const VARIANT = {
  danger: { icon: COLORS.dangerText, button: 'destructive' as const },
  warning: { icon: COLORS.warning, button: 'primary' as const },
  info: { icon: COLORS.primaryText, button: 'primary' as const },
};

export function CustomAlertModal({
  visible,
  title,
  message,
  confirmText = 'OK',
  cancelText,
  iconName = 'alert-circle-outline',
  variant = 'danger',
  onConfirm,
  onCancel,
}: CustomAlertModalProps) {
  if (!visible) return null;

  const tone = VARIANT[variant];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel || onConfirm}>
      <Pressable style={styles.overlay} onPress={onCancel || onConfirm}>
        <Pressable
          style={styles.card}
          onPress={(e) => e.stopPropagation()}
          accessibilityRole="alert"
          accessibilityViewIsModal
        >
          <View style={[styles.iconWrap, { backgroundColor: `${tone.icon}1F`, borderColor: `${tone.icon}40` }]}>
            <Ionicons name={iconName} size={ICON_SIZE.lg} color={tone.icon} />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.actions}>
            {cancelText ? (
              <Button
                label={cancelText}
                variant="secondary"
                onPress={() => onCancel?.()}
                style={styles.action}
              />
            ) : null}
            <Button
              label={confirmText}
              variant={tone.button}
              onPress={onConfirm}
              style={styles.action}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    ...TYPE.title3,
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 6,
  },
  message: {
    ...TYPE.subhead,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  action: {
    flex: 1,
  },
});
