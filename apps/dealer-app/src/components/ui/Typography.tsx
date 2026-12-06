import React from 'react';
import { Text, TextProps, StyleSheet } from 'react-native';
import { COLORS, TYPE } from '../../constants/theme';

interface TypographyProps extends TextProps {
  variant?: 'h1' | 'h2' | 'h3' | 'body' | 'caption' | 'label';
  color?: string;
  weight?: '400' | '500' | '600' | '700' | '800' | '900';
  align?: 'auto' | 'left' | 'right' | 'center' | 'justify';
}

/**
 * Text in the app's type scale, using the system font (SF Pro / Roboto) like
 * every other screen. Weights above 700 render as 700 so headings don't look
 * heavier than the rest of the app.
 */
export function Typography({
  variant = 'body',
  color = COLORS.text,
  weight,
  align = 'left',
  style,
  children,
  ...props
}: TypographyProps) {
  const resolvedWeight = weight === '800' || weight === '900' ? '700' : weight;
  return (
    <Text
      style={[
        styles[variant],
        { color, textAlign: align },
        resolvedWeight && { fontWeight: resolvedWeight },
        style,
      ]}
      {...props}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  h1: TYPE.title1,
  h2: TYPE.title2,
  h3: TYPE.title3,
  body: TYPE.callout,
  caption: TYPE.caption,
  label: TYPE.overline,
});
