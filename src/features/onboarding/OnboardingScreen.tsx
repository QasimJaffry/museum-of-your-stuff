import { useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import type { VoiceId } from '@/core/label/schema';
import { FREE_DAILY_LIMIT } from '@/core/limits';
import { CURATORS, CURATOR_ORDER, DEFAULT_VOICE } from '@/core/voices';
import { buy, loadOffer, restore, type Offer } from '@/services/billing';
import { foundMuseum, recordOnboarding, updateOffice } from '@/services/museum';
import { strings } from '@/strings';
import {
  Button,
  cardRadius,
  Choice,
  Field,
  pillRadius,
  RoomTheme,
  screenMargin,
  type RoomName,
  spacing,
  Sticker,
  Text,
  useConfirm,
  noticeOf,
  useTheme,
} from '@/ui';
import { useReduceMotion } from '@/ui/useReduceMotion';

import { useDeps } from '../museum';
import { requestAnniversaryPermission } from '../record/anniversaries';
import { art } from '../art';
import { CuratorCard, Decor, PaperLabel, Pile, Ticket } from './pieces';
import { SwipeCards } from './SwipeCards';

const SAMPLE = art.duck;

/** The object stuck over the edge of the main button on steps that are lists or plain text. */
const PEEK: Partial<Record<Step, number>> = {
  goal: art.gnome,
  pains: art.sneakers,
  solution: art.toaster,
  camera: art.phone,
  notices: art.clock,
};

/** Rooms with their own paint; every other step is the cobalt hall. */
const ROOMS: Partial<Record<Step, RoomName>> = { proof: 'object', paywall: 'poster' };

/**
 * 'reveal' is not drawn here: the Cataloguing screen is the reveal, and returns to 'notices'.
 * 'processing' and 'reveal' are never stepped back onto.
 */
const STEPS = [
  'welcome',
  'goal',
  'pains',
  'proof',
  'cards',
  'solution',
  'name',
  'curator',
  'camera',
  'processing',
  'demo',
  'reveal',
  'notices',
  'paywall',
] as const;
type Step = (typeof STEPS)[number];
const SKIPPED_ON_BACK: readonly Step[] = ['processing', 'reveal'];
const PROCESSING_MS = 2000;

const goalIds = Object.keys(
  strings.onboarding.goal.options,
) as (keyof typeof strings.onboarding.goal.options)[];
const painIds = Object.keys(strings.onboarding.pains.options) as PainId[];
type PainId = keyof typeof strings.onboarding.pains.options;

function Heading({ children }: { children: string }) {
  return (
    <Text variant="display" accessibilityRole="header" style={styles.heading}>
      {children}
    </Text>
  );
}

function Bullets({ items }: { items: readonly string[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.bullets}>
      {items.map((item) => (
        <View key={item} style={styles.bullet}>
          <View style={[styles.dot, { backgroundColor: colors.rope }]} />
          <Text style={styles.bulletText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

/** The step's room: a way back and progress at the top, the step scrolling, its actions pinned below. */
function Frame({
  index,
  canGoBack,
  onBack,
  footer,
  peek,
  children,
}: {
  index: number;
  canGoBack: boolean;
  onBack: () => void;
  footer: ReactNode;
  peek?: number | undefined;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.wall }]}>
      <View style={styles.top}>
        {canGoBack ? (
          <Button kind="text" label={strings.nav.back} onPress={onBack} />
        ) : (
          <View style={styles.topSpacer} />
        )}
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={strings.onboarding.progress}
          accessibilityValue={{ min: 0, max: STEPS.length, now: index + 1 }}
          style={[styles.track, { backgroundColor: colors.mat }]}
        >
          <View
            style={[
              styles.fill,
              { backgroundColor: colors.rope, width: `${((index + 1) / STEPS.length) * 100}%` },
            ]}
          />
        </View>
      </View>
      {/* Edge-to-edge Android does not resize for the keyboard; without this a field sits behind it. */}
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView
          contentContainerStyle={[styles.content, peek ? styles.contentPeek : null]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
        {footer ? (
          <View style={styles.footer}>
            {footer}
            {peek ? <Decor sticker={peek} width={84} style={styles.peek} /> : null}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Two quiet choices side by side under the main action. */
function Quiet({ children }: { children: ReactNode }) {
  return <View style={styles.quiet}>{children}</View>;
}

const flat = { marginRight: 0, marginBottom: 0, alignSelf: 'center' } as const;

export function OnboardingScreen() {
  const deps = useDeps();
  const confirm = useConfirm();
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const params = useLocalSearchParams<{ step?: string; hung?: string }>();
  const [index, setIndex] = useState(() => Math.max(0, STEPS.indexOf(params.step as Step)));
  const [goal, setGoal] = useState<string | null>(null);
  const [pains, setPains] = useState<PainId[]>([]);
  const [recognised, setRecognised] = useState<string[]>([]);
  const [named, setNamed] = useState('');
  const [voice, setVoice] = useState<VoiceId>(DEFAULT_VOICE);
  const [, requestCamera] = useCameraPermissions();
  const step = STEPS[index] ?? 'welcome';
  const s = strings.onboarding;

  const next = () => setIndex((i) => Math.min(STEPS.length - 1, i + 1));
  const back = () =>
    setIndex((i) => {
      let to = i - 1;
      while (to > 0 && SKIPPED_ON_BACK.includes(STEPS[to] as Step)) to -= 1;
      return Math.max(0, to);
    });

  // The processing moment passes by itself.
  useEffect(() => {
    if (step !== 'processing') return;
    const timer = setTimeout(next, PROCESSING_MS);
    return () => clearTimeout(timer);
  }, [step]);

  const pulse = useSharedValue(0);
  useEffect(() => {
    if (step !== 'processing' || reduceMotion) return;
    pulse.value = withRepeat(
      withTiming(1, { duration: 700, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [step, pulse, reduceMotion]);
  const pulsing = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.08 * pulse.value }] }));

  // The museum is named as it always was: a word of the visitor's, in the template.
  const trimmed = named.trim();
  const museumName = trimmed ? s.name.template(trimmed) : s.name.unnamed;

  const appoint = async () => {
    await foundMuseum(deps, museumName, voice);
    await recordOnboarding(deps, { goal, pains, recognised });
    next();
  };

  const allowNotices = async () => {
    // The notices promised on this screen: anniversaries and the evening request.
    if (await requestAnniversaryPermission()) {
      await updateOffice(deps, { anniversaries: true, requestNotices: true });
    }
    next();
  };

  const [offer, setOffer] = useState<Offer | null>(null);
  useEffect(() => {
    if (step === 'paywall') void loadOffer(deps).then(setOffer);
  }, [step, deps]);

  const subscribe = async () => {
    if (offer && (await buy(deps, offer))) {
      await confirm(noticeOf(s.paywall.bought));
      finish();
    }
  };
  const restorePurchases = async () => {
    if (await restore(deps)) {
      await confirm(noticeOf(s.paywall.bought));
      finish();
    } else await confirm(noticeOf(s.paywall.nothingToRestore));
  };

  const finish = () =>
    router.replace({ pathname: '/gallery', params: params.hung ? { hung: params.hung } : {} });

  const togglePain = (id: PainId) =>
    setPains((now) => (now.includes(id) ? now.filter((p) => p !== id) : [...now, id]));

  // The pains the visitor chose, each answered; with none chosen, the first three are shown.
  const answered = (pains.length > 0 ? painIds.filter((id) => pains.includes(id)) : painIds).slice(
    0,
    pains.length > 0 ? 4 : 3,
  );

  const paper = { backgroundColor: colors.card };
  const room = ROOMS[step];

  // What the step says, and what it asks the visitor to do. Every step has one main action.
  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (step === 'welcome') {
    body = (
      <>
        <Sticker sticker={SAMPLE} description={s.welcome.sampleDescription} style={styles.hero} />
        <Heading>{s.welcome.headline}</Heading>
        <Text color="inkSoft">{s.welcome.body}</Text>
      </>
    );
    footer = <Button label={s.welcome.cta} onPress={next} />;
  } else if (step === 'goal') {
    body = (
      <>
        <Heading>{s.goal.headline}</Heading>
        <View accessibilityRole="radiogroup">
          {goalIds.map((id) => (
            <Choice
              key={id}
              title={s.goal.options[id]}
              selected={goal === id}
              onPress={() => setGoal(id)}
            />
          ))}
        </View>
      </>
    );
    footer = <Button label={s.continue} onPress={next} disabled={!goal} />;
  } else if (step === 'pains') {
    body = (
      <>
        <Heading>{s.pains.headline}</Heading>
        <Text color="inkSoft" style={styles.hint}>
          {s.pains.hint}
        </Text>
        {painIds.map((id) => (
          <Choice
            key={id}
            role="checkbox"
            title={s.pains.options[id]}
            selected={pains.includes(id)}
            onPress={() => togglePain(id)}
          />
        ))}
      </>
    );
    footer = <Button label={s.continue} onPress={next} />;
  } else if (step === 'proof') {
    // Three real labels hung a little crooked on the butter wall, each with its own object stuck to it.
    const stickers = [art.flamingo, art.sneakers, art.spinner];
    body = (
      <>
        <Heading>{s.proof.headline}</Heading>
        <View style={styles.labels}>
          {s.proof.curatorLines.map((t, i) => (
            <PaperLabel
              key={t.who}
              sticker={stickers[i] ?? art.duck}
              tilt={[-2, 1.5, -1][i] ?? 0}
              side={i % 2 === 0 ? 'left' : 'right'}
            >
              <Text color="paperInk">{t.text}</Text>
              <Text variant="maker" color="paperInkSoft" style={styles.cardBy}>
                {t.who} · {t.tag}
              </Text>
            </PaperLabel>
          ))}
        </View>
      </>
    );
    footer = <Button label={s.continue} onPress={next} />;
  } else if (step === 'cards') {
    body = (
      <>
        <Heading>{s.cards.headline}</Heading>
        <SwipeCards
          statements={s.cards.statements}
          stickers={[art.spinner, art.gnome, art.clock, art.toaster]}
          onAnswer={(statement, agreed) => {
            if (agreed) setRecognised((now) => [...now, statement]);
          }}
          onDone={next}
        />
      </>
    );
  } else if (step === 'solution') {
    body = (
      <>
        <Heading>{s.solution.headline}</Heading>
        {answered.map((id) => (
          <View key={id} style={[styles.card, paper]}>
            <Text variant="caption" color="paperInkSoft">
              {s.pains.options[id]}
            </Text>
            <Text variant="maker" color="paperInk" style={styles.cardBy}>
              {s.solution.items[id]}
            </Text>
          </View>
        ))}
      </>
    );
    footer = <Button label={s.continue} onPress={next} />;
  } else if (step === 'name') {
    body = (
      <>
        <Heading>{s.name.headline}</Heading>
        <Text variant="maker" accessibilityLiveRegion="polite" style={styles.preview}>
          {museumName}
        </Text>
        <Field
          label={s.name.label}
          value={named}
          onChangeText={setNamed}
          placeholder={s.name.placeholder}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={() => trimmed && next()}
        />
      </>
    );
    footer = (
      <>
        <Button label={s.name.cta} onPress={next} disabled={!trimmed} />
        <Button kind="text" label={s.name.skip} onPress={next} style={flat} />
      </>
    );
  } else if (step === 'curator') {
    body = (
      <>
        <Heading>{s.curator.headline}</Heading>
        <View accessibilityRole="radiogroup">
          {CURATOR_ORDER.map((id) => (
            <CuratorCard
              key={id}
              id={id}
              name={CURATORS[id].name}
              line={CURATORS[id].samples[0]}
              selected={id === voice}
              onPress={() => setVoice(id)}
            />
          ))}
        </View>
      </>
    );
    footer = <Button label={s.curator.cta} onPress={() => void appoint()} />;
  } else if (step === 'camera') {
    body = (
      <>
        <Heading>{s.camera.headline}</Heading>
        <Bullets items={s.camera.bullets} />
      </>
    );
    footer = (
      <>
        <Button label={s.camera.allow} onPress={() => void requestCamera().then(next, next)} />
        <Button kind="text" label={s.camera.later} onPress={next} style={flat} />
      </>
    );
  } else if (step === 'processing') {
    body = (
      <View style={styles.processing} accessibilityLiveRegion="polite">
        <Animated.View style={pulsing}>
          <Sticker sticker={SAMPLE} style={styles.hero} />
        </Animated.View>
        <Text variant="maker" style={styles.center}>
          {s.processing}
        </Text>
      </View>
    );
  } else if (step === 'demo') {
    body = (
      <>
        <Heading>{s.demo.headline}</Heading>
        <Text color="inkSoft">{s.demo.body}</Text>
        <View style={styles.demoPile}>
          <Pile stickers={[art.gnome, art.sneakers, art.toaster]} />
        </View>
      </>
    );
    footer = (
      <Button
        label={s.demo.cta}
        onPress={() => router.push({ pathname: '/acquire', params: { onboarding: '1' } })}
      />
    );
  } else if (step === 'notices') {
    body = (
      <>
        <Heading>{s.notices.headline}</Heading>
        <Bullets items={s.notices.bullets} />
      </>
    );
    footer = (
      <>
        <Button label={s.notices.allow} onPress={() => void allowNotices()} />
        <Button kind="text" label={s.notices.later} onPress={next} style={flat} />
      </>
    );
  } else if (step === 'paywall') {
    body = (
      <>
        <Pile stickers={[art.teapot, art.duck, art.flamingo]} />
        <Heading>{s.paywall.headline}</Heading>
        <Ticket
          top={
            <Text variant="display" color="paperInk" style={styles.price}>
              {offer
                ? s.paywall.terms(offer.price, offer.trial, offer.yearly)
                : s.paywall.unavailable}
            </Text>
          }
          bottom={
            <>
              <Text color="paperInk">{s.paywall.free(FREE_DAILY_LIMIT)}</Text>
              <Text variant="title" color="paperInkSoft" style={styles.cardBy}>
                {`\u201C${s.paywall.quote}\u201D ${s.paywall.quoteBy}`}
              </Text>
            </>
          }
        />
      </>
    );
    footer = (
      <>
        {offer ? <Button label={s.paywall.start} onPress={() => void subscribe()} /> : null}
        <Quiet>
          <Button
            kind="text"
            label={s.paywall.restore}
            onPress={() => void restorePurchases()}
            style={flat}
          />
          <Button kind="text" label={s.paywall.keepFree} onPress={finish} style={flat} />
        </Quiet>
      </>
    );
  }

  return (
    <RoomTheme {...(room ? { room } : {})}>
      <StatusBar style={room ? 'dark' : 'light'} />
      <Frame
        index={index}
        canGoBack={index > 0 && step !== 'paywall'}
        onBack={back}
        footer={footer}
        peek={PEEK[step]}
      >
        {body}
      </Frame>
    </RoomTheme>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: screenMargin,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  topSpacer: { width: 0 },
  track: { flex: 1, height: 8, borderRadius: pillRadius, overflow: 'hidden' },
  fill: { height: 8, borderRadius: pillRadius },
  content: {
    flexGrow: 1,
    padding: screenMargin,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
  contentPeek: { paddingBottom: spacing.xxxl },
  peek: {
    position: 'absolute',
    right: screenMargin + 12,
    top: -78,
    transform: [{ rotate: '8deg' }],
  },
  footer: { padding: screenMargin, paddingTop: spacing.md, gap: spacing.sm },
  quiet: { flexDirection: 'row', justifyContent: 'center', gap: spacing.lg },
  hero: {
    width: 200,
    alignSelf: 'center',
    marginBottom: spacing.xl,
    transform: [{ rotate: '-6deg' }],
  },
  heading: { marginBottom: spacing.md },
  preview: { marginBottom: spacing.xl },
  hint: { marginBottom: spacing.md },
  bullets: { gap: spacing.md, marginTop: spacing.sm },
  bullet: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 7 },
  bulletText: { flex: 1 },
  card: { borderRadius: cardRadius, padding: spacing.lg, marginBottom: spacing.md },
  cardBy: { marginTop: spacing.sm },
  demoPile: { marginTop: spacing.xxl },
  labels: { marginTop: spacing.xl },
  price: { fontSize: 26, lineHeight: 30 },
  processing: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    paddingTop: spacing.xxxl,
  },
  center: { textAlign: 'center' },
});
