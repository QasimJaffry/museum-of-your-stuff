import { useId } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Text } from './Text';
import { useTheme } from './theme';
import { cardRadius, minTouchTarget, paperFamily, spacing, typography } from './tokens';

export interface FieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  /** Shown under the field, read after the label. */
  hint?: string;
}

/** A labelled text field. The caption is the field's accessible name. */
export function Field({ label, hint, multiline, ...rest }: FieldProps) {
  const { colors } = useTheme();
  const id = useId();
  return (
    <View style={styles.wrap}>
      <Text variant="caption" color="inkSoft" nativeID={id} style={styles.caption}>
        {label}
      </Text>
      <TextInput
        {...rest}
        multiline={multiline}
        accessibilityLabel={label}
        accessibilityLabelledBy={id}
        accessibilityHint={hint}
        placeholderTextColor={colors.paperInkSoft}
        style={[
          typography.body,
          // The field is a blank on a paper form: the Director types it.
          { fontFamily: paperFamily.body },
          styles.input,
          // A multiline field is tall unless the caller asks for a number of lines.
          multiline && styles.top,
          multiline &&
            (rest.numberOfLines
              ? { minHeight: rest.numberOfLines * typography.body.lineHeight + spacing.sm * 2 }
              : styles.multiline),
          { color: colors.paperInk, borderColor: colors.card, backgroundColor: colors.card },
        ]}
      />
      {hint ? (
        <Text variant="caption" color="inkSoft" style={styles.hint}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  caption: { marginBottom: spacing.xs },
  input: {
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: cardRadius,
  },
  multiline: { minHeight: 160 },
  top: { textAlignVertical: 'top' },
  hint: { marginTop: spacing.xs },
});
