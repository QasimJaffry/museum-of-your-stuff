import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { parseAccession } from '@/core/accession';
import type { Label } from '@/core/label/schema';
import { strings } from '@/strings';

import { Text } from './Text';
import { useTheme } from './theme';
import { cardRadius, labelMaxWidth, spacing } from './tokens';

export interface LabelCardProps {
  label: Label;
  /** Shows the "Revised by the Director" note. */
  revised?: boolean;
  /** Loan out can omit the wall text. */
  showWallText?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Splits "Gift of the Kitchen Counter, 2026.14" so the number can be set in mono. */
function splitCredit(credit: string): { source: string; accessionNo: string | null } {
  const at = credit.lastIndexOf(', ');
  const tail = at >= 0 ? credit.slice(at + 2) : '';
  if (at < 0 || !parseAccession(tail)) return { source: credit, accessionNo: null };
  return { source: credit.slice(0, at), accessionNo: tail };
}

/**
 * The museum label: tombstone lines, then wall text. Each field is its own
 * text node, in field order, so a screen reader reads the label as written.
 */
export function LabelCard({ label, revised = false, showWallText = true, style }: LabelCardProps) {
  const { colors } = useTheme();
  const { fields, spoken, separator } = strings.label;
  const credit = splitCredit(label.credit);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.card }, style]}>
      <Text variant="maker" color="paperInk" accessibilityLabel={spoken(fields.maker, label.maker)}>
        {label.maker}
      </Text>
      <Text
        variant="tombstone"
        color="paperInk"
        accessibilityLabel={`${spoken(fields.title, label.title)}. ${spoken(fields.date, label.dateText)}`}
      >
        <Text variant="title" color="paperInk">
          {label.title}
        </Text>
        {separator}
        {label.dateText}
      </Text>
      <Text
        variant="tombstone"
        color="paperInk"
        accessibilityLabel={spoken(fields.medium, label.medium)}
      >
        {label.medium}
      </Text>
      <Text
        variant="tombstone"
        color="paperInk"
        accessibilityLabel={spoken(fields.size, label.size)}
      >
        {label.size}
      </Text>
      <Text
        variant="tombstone"
        color="paperInkSoft"
        accessibilityLabel={spoken(fields.credit, label.credit)}
      >
        {credit.source}
        {credit.accessionNo ? (
          <>
            {separator}
            <Text variant="mono" color="paperInkSoft">
              {credit.accessionNo}
            </Text>
          </>
        ) : null}
      </Text>

      {showWallText ? (
        <Text variant="wallText" color="paperInk" style={styles.wallText}>
          {label.wallText}
        </Text>
      ) : null}

      {revised ? (
        <Text variant="caption" color="paperInkSoft" style={styles.note}>
          {strings.label.revised}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    maxWidth: labelMaxWidth,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: cardRadius,
    // A paper label pinned to the wall casts a small shadow.
    boxShadow: '0px 2px 5px rgba(0, 0, 0, 0.3)',
  },
  wallText: { marginTop: spacing.md },
  note: { marginTop: spacing.md },
});
