import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { strings } from '@/strings';
import { Button, cardRadius, spacing, Text, useTheme } from '@/ui';

import { Decor } from './pieces';

const THRESHOLD = 110;
const FLING = 480;

/** One statement at a time. Swiping answers it; the two buttons are the same answer for anyone who cannot swipe. */
export function SwipeCards({
  statements,
  stickers,
  onAnswer,
  onDone,
}: {
  statements: readonly string[];
  /** One object per statement, stuck on the corner of its card. */
  stickers: readonly number[];
  onAnswer: (statement: string, agreed: boolean) => void;
  onDone: () => void;
}) {
  const [index, setIndex] = useState(0);
  const statement = statements[index];
  const answer = (agreed: boolean) => {
    if (statement === undefined) return;
    onAnswer(statement, agreed);
    if (index + 1 >= statements.length) onDone();
    else setIndex(index + 1);
  };
  if (statement === undefined) return null;
  const { cards: s } = strings.onboarding;
  return (
    <View style={styles.root}>
      <View>
        <Text color="inkSoft">{s.hint}</Text>
        {/* Remounted per statement, so each card starts at rest. */}
        <Card
          key={index}
          text={statement}
          sticker={stickers[index % stickers.length]}
          onSwiped={answer}
        />
      </View>
      <View style={styles.buttons}>
        <Button kind="text" label={s.dismiss} onPress={() => answer(false)} style={styles.flat} />
        <Button label={s.agree} onPress={() => answer(true)} />
      </View>
    </View>
  );
}

function Card({
  text,
  sticker,
  onSwiped,
}: {
  text: string;
  sticker: number | undefined;
  onSwiped: (agreed: boolean) => void;
}) {
  const { colors } = useTheme();
  const x = useSharedValue(0);
  const pan = Gesture.Pan()
    .onUpdate((e) => {
      x.value = e.translationX;
    })
    .onEnd((e) => {
      if (Math.abs(e.translationX) < THRESHOLD) {
        x.value = withTiming(0);
        return;
      }
      const agreed = e.translationX > 0;
      x.value = withTiming(agreed ? FLING : -FLING, { duration: 180 }, () => {
        scheduleOnRN(onSwiped, agreed);
      });
    });
  const moved = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { rotate: `${x.value / 25}deg` }],
  }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.card, { backgroundColor: colors.card }, moved]}>
        {sticker ? <Decor sticker={sticker} width={96} style={styles.corner} /> : null}
        <Text variant="display" color="paperInk" style={styles.quote}>
          {`“${text}”`}
        </Text>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  // The two answers sit at the foot of the room, above the thumb.
  root: { flex: 1, justifyContent: 'space-between' },
  flat: { marginRight: 0, marginBottom: 0 },
  card: {
    marginTop: spacing.xl,
    padding: spacing.xl,
    borderRadius: cardRadius,
    minHeight: 220,
    justifyContent: 'center',
  },
  corner: { position: 'absolute', right: -6, top: -52, transform: [{ rotate: '9deg' }] },
  quote: { fontSize: 28, lineHeight: 32 },
  buttons: {
    marginTop: spacing.xl,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
