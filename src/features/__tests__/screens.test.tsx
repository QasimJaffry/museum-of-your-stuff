import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { CURATORS } from '@/core/voices';
import { getSetting, listObjects } from '@/services/db/repo';
import { acquire, foundMuseum, getMuseum } from '@/services/museum';
import { processQueue } from '@/services/queue';
import { harness } from '@/services/testing/harness';
import { strings } from '@/strings';

import { AdmissionScreen } from '../admission/AdmissionScreen';
import { ErrorRoom } from '../ErrorRoom';
import { OnboardingScreen } from '../onboarding/OnboardingScreen';
import { GalleryScreen } from '../gallery/GalleryScreen';
import { MuseumProvider, museumChanged } from '../museum';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
let mockOnline = true;
jest.mock('expo-network', () => ({
  useNetworkState: () => ({ isConnected: mockOnline, isInternetReachable: mockOnline }),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

async function setUp() {
  const h = await harness();
  const deps = { ...h.deps, changed: museumChanged };
  return { h, deps };
}

test('the first day: the answers are kept, the curator is appointed and the paywall opens the Gallery', async () => {
  const { deps } = await setUp();
  await render(
    <GestureHandlerRootView>
      <MuseumProvider deps={deps}>
        <OnboardingScreen />
      </MuseumProvider>
    </GestureHandlerRootView>,
  );
  const o = strings.onboarding;

  await fireEvent.press(screen.getByText(o.welcome.cta));
  // A goal is needed before going on.
  expect(screen.getByRole('button', { name: o.continue }).props.accessibilityState.disabled).toBe(
    true,
  );
  await fireEvent.press(screen.getByText(o.goal.options.funny));
  await fireEvent.press(screen.getByText(o.continue));
  await fireEvent.press(screen.getByText(o.pains.options.dull));
  await fireEvent.press(screen.getByText(o.continue));
  await fireEvent.press(screen.getByText(o.continue)); // proof
  for (let i = 0; i < o.cards.statements.length; i += 1) {
    await fireEvent.press(screen.getByText(o.cards.agree));
  }
  // Only the chosen pain is answered.
  expect(screen.getByText(o.solution.items.dull)).toBeTruthy();
  expect(screen.queryByText(o.solution.items.lost)).toBeNull();
  await fireEvent.press(screen.getByText(o.continue));
  await fireEvent.changeText(screen.getByPlaceholderText(o.name.placeholder), ' Pemberton ');
  expect(screen.getByText(o.name.template('Pemberton'))).toBeTruthy();
  await fireEvent.press(screen.getByText(o.name.cta));
  await fireEvent.press(screen.getByText(CURATORS.naturalist.name));
  await fireEvent.press(screen.getByText(o.curator.cta));

  await waitFor(async () => expect((await getMuseum(deps)).founded).toBe(true));
  const museum = await getMuseum(deps);
  expect(museum.name).toBe('The Pemberton Museum of Everyday Objects');
  expect(museum.defaultVoice).toBe('naturalist');
  expect(await getSetting(deps.db, 'onboarding_answers')).toContain('"goal":"funny"');
});

test('the Gallery shows the empty wall, then a hung and labelled object', async () => {
  const { deps } = await setUp();
  await foundMuseum(deps, 'The Pemberton Museum of Everyday Objects', 'critic');
  await render(
    <MuseumProvider deps={deps}>
      <GalleryScreen />
    </MuseumProvider>,
  );

  expect(await screen.findByText(strings.gallery.empty)).toBeTruthy();
  expect(screen.getByRole('header', { name: strings.gallery.mainHall })).toBeTruthy();
  expect(screen.getByRole('tab', { name: strings.gallery.mainHall, selected: true })).toBeTruthy();
  // The doors to the rest of the museum, and the way to add to it (the day's request offers it too).
  expect(
    screen.getAllByRole('button', { name: strings.vocabulary.acquire }).length,
  ).toBeGreaterThan(0);
  for (const door of ['catalogue', 'curators', 'shows', 'office'] as const) {
    expect(screen.getByRole('link', { name: strings.gallery.nav[door] })).toBeTruthy();
  }

  await act(async () => {
    await acquire(deps, 'file:///photo.jpg');
    await processQueue(deps);
  });
  const [object] = await listObjects(deps.db);
  const title = object?.label?.title ?? 'missing';

  // The sticker is read as its wall label, stop number first.
  expect(
    await screen.findByRole('button', { name: new RegExp(`^Stop 1\\. ${title}`) }),
  ).toBeTruthy();
  expect(screen.queryByText(strings.gallery.empty)).toBeNull();
});

test('the ticket shows the museum and tearing the stub opens the Main Hall', async () => {
  const { deps } = await setUp();
  await foundMuseum(deps, 'The Pemberton Museum of Everyday Objects', 'critic');
  await render(
    <GestureHandlerRootView>
      <MuseumProvider deps={deps}>
        <AdmissionScreen />
      </MuseumProvider>
    </GestureHandlerRootView>,
  );

  expect(await screen.findByText('The Pemberton Museum of Everyday Objects')).toBeTruthy();
  // A new museum's ticket says the collection is waiting, not "0 objects".
  expect(screen.getByText(strings.gallery.empty)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: strings.admission.tear }));
  expect(router.replace).toHaveBeenCalledWith('/gallery');
});

test('a room that fails to open says so in the museum’s voice and can be tried again', async () => {
  const retry = jest.fn(async () => undefined);
  await render(<ErrorRoom error={new Error('disk full')} retry={retry} />);
  expect(screen.getByText(strings.errors.closedHeading)).toBeTruthy();
  expect(screen.queryByText('disk full')).toBeNull();
  await fireEvent.press(screen.getByText(strings.cataloguing.tryAgain));
  expect(retry).toHaveBeenCalled();
});
