import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, Keyframe } from 'react-native-reanimated';

import { strings } from '@/strings';

import { Text } from './Text';
import { useTheme } from './theme';
import { cardRadius, labelMaxWidth, minTouchTarget, spacing } from './tokens';
import { useReduceMotion } from './useReduceMotion';

export interface ConfirmOptions {
  title: string;
  body?: string;
  /** The action's word. Destructive actions are stamped in red. */
  action: string;
  destructive?: boolean;
  /** Leave out for a notice with only one answer. */
  cancel?: string;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const DialogContext = createContext<Confirm>(() => Promise.resolve(false));

/** Asks the Director a question on an index card laid over the room. Resolves true for the action. */
export function useConfirm(): Confirm {
  return useContext(DialogContext);
}

/** The card is dealt onto the wall: it drops in, a little crooked, and straightens. */
const dealt = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: -48 }, { rotate: '-4deg' }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { rotate: '-0.6deg' }] },
}).duration(260);

export function DialogProvider({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const [open, setOpen] = useState<ConfirmOptions | null>(null);
  const answer = useRef<(value: boolean) => void>(() => undefined);

  const confirm = useCallback<Confirm>((options) => {
    answer.current(false);
    setOpen(options);
    if (options.destructive)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    return new Promise((resolve) => {
      answer.current = resolve;
    });
  }, []);

  const close = (value: boolean) => {
    answer.current(value);
    answer.current = () => undefined;
    setOpen(null);
  };

  return (
    <DialogContext.Provider value={confirm}>
      {children}
      <Modal
        visible={open !== null}
        transparent
        animationType="none"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => close(false)}
      >
        {open ? (
          <Animated.View
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(140)}
            style={styles.scrim}
          >
            {/* Tapping the room outside the card is the same as declining. */}
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => close(false)}
              accessibilityLabel={open.cancel ?? open.action}
              accessibilityRole="button"
            />
            <Animated.View
              entering={reduceMotion ? FadeIn : dealt}
              accessibilityViewIsModal
              style={[styles.card, { backgroundColor: colors.card }]}
            >
              <View style={[styles.rule, { backgroundColor: colors.stamp }]} />
              <Text variant="maker" color="paperInk" accessibilityRole="header">
                {open.title}
              </Text>
              {open.body ? (
                <Text variant="body" color="paperInk" style={styles.body}>
                  {open.body}
                </Text>
              ) : null}
              <View style={styles.actions}>
                {open.cancel ? (
                  <Pressable
                    onPress={() => close(false)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
                  >
                    <Text variant="button" color="paperInk" style={styles.underline}>
                      {open.cancel}
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => close(true)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.choice,
                    styles.stamp,
                    { borderColor: open.destructive ? colors.stamp : colors.paperInk },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    variant="button"
                    color={open.destructive ? 'stamp' : 'paperInk'}
                    style={styles.stampWord}
                  >
                    {open.action}
                  </Text>
                </Pressable>
              </View>
              <View style={[styles.hole, { backgroundColor: colors.wall }]} />
            </Animated.View>
          </Animated.View>
        ) : null}
      </Modal>
    </DialogContext.Provider>
  );
}

/** A notice with one answer, for a failure the Director should know about. */
export function noticeOf(title: string): ConfirmOptions {
  return { title, action: strings.dialog.understood };
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: 'rgba(20, 6, 5, 0.72)',
  },
  card: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: labelMaxWidth,
    padding: spacing.xl,
    paddingBottom: spacing.md,
    borderRadius: cardRadius,
    boxShadow: '0px 12px 28px rgba(0, 0, 0, 0.55)',
  },
  rule: { height: 2, marginBottom: spacing.md },
  body: { marginTop: spacing.sm },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: spacing.lg,
    marginTop: spacing.xl,
  },
  choice: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // The answer is stamped: a ruled box, set a little crooked.
  stamp: {
    borderWidth: 2,
    paddingHorizontal: spacing.lg,
    transform: [{ rotate: '-2deg' }],
  },
  stampWord: { textTransform: 'uppercase', letterSpacing: 1.2 },
  underline: { textDecorationLine: 'underline' },
  pressed: { opacity: 0.6 },
  hole: {
    alignSelf: 'center',
    width: 14,
    aspectRatio: 1,
    borderRadius: 7,
    marginTop: spacing.lg,
  },
});
