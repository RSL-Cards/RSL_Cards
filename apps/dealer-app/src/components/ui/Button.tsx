import React, { useRef } from 'react';
import { Pressable, Animated, StyleSheet, ViewStyle, View, ActivityIndicator, StyleProp } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Typography } from './Typography';
import { COLORS, RADIUS, SPACING } from '../../constants/theme';
import { haptics } from '../../lib/haptics';

interface ButtonProps {
  label: string;
  onPress: () => void;
  /** primary = brand red main action, buy = blue, secondary = raised neutral, destructive = outlined red. */
  variant?: 'primary' | 'buy' | 'secondary' | 'destructive' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg' | 'hero';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  /** Shows a spinner in place of the label and blocks repeat taps. */
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  iconPosition?: 'left' | 'right';
}

export function Button({
  label,
  onPress: onPressProp,
  variant = 'primary',
  size = 'md',
  style,
  disabled: disabledProp = false,
  loading = false,
  icon,
  iconPosition = 'left',
}: ButtonProps) {
  const disabled = disabledProp || loading;
  const onPress = () => {
    haptics.press();
    onPressProp();
  };
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scale, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 50,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 20,
    }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled, busy: loading }}
        style={({ pressed }) => [
          styles.base,
          styles[size],
          styles[variant],
          pressed && styles.pressed,
          disabledProp && styles.disabled,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={getTextColor(variant)} />
        ) : (
        <View style={icon ? styles.labelRow : undefined}>
          {icon && iconPosition === 'left' && (
            <Ionicons
              name={icon}
              size={size === 'hero' ? 22 : 18}
              color={getTextColor(variant)}
              style={{ marginRight: 8 }}
            />
          )}
          <Typography
            variant={size === 'hero' ? 'h2' : 'body'}
            weight="700"
            color={getTextColor(variant)}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {label}
          </Typography>
          {icon && iconPosition === 'right' && (
            <Ionicons
              name={icon}
              size={size === 'hero' ? 22 : 18}
              color={getTextColor(variant)}
              style={{ marginLeft: 8 }}
            />
          )}
        </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

function getTextColor(variant: string) {
  switch (variant) {
    case 'outline':
    case 'ghost':
    case 'secondary':
      return COLORS.text;
    case 'destructive':
      return COLORS.dangerText;
    default:
      return COLORS.white;
  }
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.md,
    flexDirection: 'row',
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.5,
  },

  // Sizes
  sm: {
    height: 36,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.sm,
  },
  md: {
    height: 48,
    paddingHorizontal: SPACING.md,
  },
  lg: {
    height: 56,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.lg,
  },
  hero: {
    height: 140,
    borderRadius: RADIUS.xl,
    justifyContent: 'center',
  },

  // Variants
  // Main call to action: brand red (sign in, save, record, confirm)
  primary: {
    backgroundColor: COLORS.brand,
  },
  // Buying a card and other blue "acquire" actions
  buy: {
    backgroundColor: COLORS.primary,
  },
  // Secondary action next to a primary one
  secondary: {
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  // Irreversible actions (delete): outlined so it never looks like the main action
  destructive: {
    backgroundColor: 'rgba(232,0,28,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.45)',
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  ghost: {
    backgroundColor: 'transparent',
  },

  // Icon layout
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
