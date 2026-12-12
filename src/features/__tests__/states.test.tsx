import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { ReactElement } from 'react';

import { SAMPLE_OBSERVATION } from '@/core/label';
import { NetworkError } from '@/core/errors';
import * as repo from '@/services/db/repo';
import { acquire, foundMuseum, relabel, setNote } from '@/services/museum';
import { processQueue } from '@/services/queue';
import { harness } from '@/services/testing/harness';
import { strings } from '@/strings';

import { AdmissionScreen } from '../admission/AdmissionScreen';
import { CatalogueScreen } from '../catalogue/CatalogueScreen';
import { BuilderScreen } from '../exhibitions/BuilderScreen';
import { ExhibitionsScreen } from '../exhibitions/ExhibitionsScreen';
import { GalleryScreen } from '../gallery/GalleryScreen';
import { MuseumProvider, museumChanged } from '../museum';
import { EditScreen } from '../object/EditScreen';
import { ObjectScreen } from '../object/ObjectScreen';
import { ReportScreen } from '../object/ReportScreen';
import { NightScreen } from '../night/NightScreen';
import { OfficeScreen } from '../office/OfficeScreen';
import { PosterScreen } from '../poster/PosterScreen';
import { requestForDate } from '@/core/requests';
import { CataloguingScreen } from '../cataloguing/CataloguingScreen';

let mockParams: Record<string, string> = {};
let mockOnline = true;
jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-network', () => ({
  useNetworkState: () => ({ isConnected: mockOnline, isInternetReachable: mockOnline }),
}));
jest.mock('expo-speech', () => ({
  getAvailableVoicesAsync: async () => [],
  speak: jest.fn(),
  stop: async () => undefined,
}));
jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(async () => 'file:///poster.png'),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined) }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

async function museum() {
  const h = await harness();
  const deps = { ...h.deps, changed: museumChanged };
  await foundMuseum(deps, 'The Pemberton Museum of Everyday Objects', 'critic');
  const show = (ui: ReactElement) => render(<MuseumProvider deps={deps}>{ui}</MuseumProvider>);
  const acquireOne = () =>
    act(async () => {
      await acquire(deps, 'file:///photo.jpg');
      await processQueue(deps);
    });
  return { h, deps, show, acquireOne };
}

beforeEach(() => {
  mockParams = {};
  mockOnline = true;
});

describe('the Gallery wall', () => {
  test('offline: the object waits and the museum says why', async () => {
    const { h, show, acquireOne } = await museum();
    mockOnline = false;
    h.state.online = false;
    await show(<GalleryScreen />);
    await acquireOne();
    expect(await screen.findByText(strings.errors.offline)).toBeTruthy();
  });

  test('daily limit: cataloguing closes for the day', async () => {
    const { h, show, acquireOne } = await museum();
    h.state.config = { ...h.state.config, dailyLimit: 0 };
    await show(<GalleryScreen />);
    await acquireOne();
    expect(await screen.findByText(strings.errors.dailyLimit)).toBeTruthy();
  });

  test('a person in the photo is declined in character', async () => {
    const { h, show, acquireOne } = await museum();
    h.provider.observe.mockResolvedValue({ ...SAMPLE_OBSERVATION, containsPerson: true });
    await show(<GalleryScreen />);
    await acquireOne();
    expect(await screen.findByText(strings.errors.refusedPerson)).toBeTruthy();
    expect(screen.getByText(strings.vocabulary.deaccession)).toBeTruthy();
  });
});

describe('the first day', () => {
  test('an empty hall offers one way in, and no locked doors', async () => {
    const { show } = await museum();
    await show(<GalleryScreen />);
    expect(await screen.findByText(strings.gallery.acquireFirst)).toBeTruthy();
    expect(screen.queryByText(strings.gallery.requestDismiss)).toBeNull();
    expect(screen.queryByText(strings.gallery.newWing)).toBeNull();
    expect(screen.queryByLabelText(strings.gallery.share)).toBeNull();
  });

  test('an acquisition today answers the request', async () => {
    const { show, acquireOne } = await museum();
    await acquireOne();
    await show(<GalleryScreen />);
    expect(await screen.findByLabelText(strings.gallery.share)).toBeTruthy();
    expect(screen.queryByText(strings.gallery.requestDismiss)).toBeNull();
  });

  test('a week of acquisitions is offered as a show, already chosen', async () => {
    const { deps, show, acquireOne } = await museum();
    for (let i = 0; i < 3; i += 1) await acquireOne();
    await show(<ExhibitionsScreen />);
    expect(await screen.findByText(strings.exhibitions.thisWeek)).toBeTruthy();
    expect(screen.getByText(strings.exhibitions.thisWeekBody(3))).toBeTruthy();

    mockParams = { ids: (await repo.listObjects(deps.db)).map((o) => o.id).join(',') };
    await show(<BuilderScreen />);
    expect(await screen.findByText(strings.exhibitions.chosen(3))).toBeTruthy();
  });

  test('exhibitions short of objects point to the camera, not a greyed-out button', async () => {
    const { show, acquireOne } = await museum();
    await acquireOne();
    await show(<ExhibitionsScreen />);
    expect(await screen.findByText(strings.exhibitions.toGo(2))).toBeTruthy();
    expect(screen.queryByText(strings.exhibitions.new)).toBeNull();
  });

  test('two curators’ labels sit side by side, and either can be hung', async () => {
    const { deps, show, acquireOne } = await museum();
    await acquireOne();
    const [object] = await repo.listObjects(deps.db);
    const id = object?.id ?? '';
    await act(async () => {
      await relabel(deps, id, 'naturalist');
      await processQueue(deps);
    });
    mockParams = { id };
    await show(
      <GestureHandlerRootView>
        <ObjectScreen />
      </GestureHandlerRootView>,
    );
    await screen.findByText(strings.object.otherLabels);
    const displayedBefore = (await repo.getHungObject(deps.db, id))?.displayedLabelId;
    expect(screen.getAllByText(strings.object.onDisplay)).toHaveLength(1);
    await fireEvent.press(screen.getByText(strings.object.hangThis));
    await waitFor(async () =>
      expect((await repo.getHungObject(deps.db, id))?.displayedLabelId).not.toBe(displayedBefore),
    );
  });

  test('the object page leads with sharing', async () => {
    const { deps, show, acquireOne } = await museum();
    await acquireOne();
    const [object] = await repo.listObjects(deps.db);
    mockParams = { id: object?.id ?? '' };
    await show(
      <GestureHandlerRootView>
        <ObjectScreen />
      </GestureHandlerRootView>,
    );
    await screen.findByText(strings.object.loanOut);
    const page = JSON.stringify(screen.toJSON());
    expect(page.indexOf(strings.object.loanOut)).toBeLessThan(page.indexOf(strings.object.edit));
  });
});

test('Edit saves the revision and marks it as the Director’s', async () => {
  const { deps, show, acquireOne } = await museum();
  await acquireOne();
  const [object] = await repo.listObjects(deps.db);
  mockParams = { id: object?.id ?? '' };
  await show(<EditScreen />);

  const wallText = await screen.findByLabelText(strings.label.fields.wallText);
  await fireEvent.changeText(wallText, 'A revised text.');
  await fireEvent.press(screen.getByText(strings.edit.save));

  await waitFor(async () => {
    const label = (await repo.getHungObject(deps.db, object?.id ?? ''))?.label;
    expect(label?.wallText).toBe('A revised text.');
    expect(label?.revised).toBe(true);
  });
});

test('Report sends the label text without the photo unless asked', async () => {
  const { h, deps, show, acquireOne } = await museum();
  await acquireOne();
  const [object] = await repo.listObjects(deps.db);
  mockParams = { id: object?.id ?? '', labelId: object?.label?.id ?? '' };
  await show(<ReportScreen />);

  await fireEvent.press(screen.getByText(strings.report.reasons.wrong));
  await fireEvent.press(screen.getByText(strings.report.send));

  expect(await screen.findByText(strings.report.sent)).toBeTruthy();
  expect(h.sent).toHaveLength(1);
  expect(h.sent[0]?.reason).toBe('wrong');
  expect(h.sent[0]?.uploadUri).toBeUndefined();
});

test('the exhibition builder falls back to the template panel when the line is down', async () => {
  const { h, show, acquireOne } = await museum();
  for (let i = 0; i < 3; i += 1) await acquireOne();
  h.provider.writeExhibition.mockRejectedValue(new NetworkError());
  await show(<BuilderScreen />);

  for (const box of await screen.findAllByRole('checkbox')) await fireEvent.press(box);
  await fireEvent.press(screen.getByText(strings.exhibitions.next));
  await fireEvent.press(screen.getByText(strings.exhibitions.next));

  const title = await screen.findByLabelText(strings.exhibitions.titleField);
  expect(String(title.props.value).length).toBeGreaterThan(0);
  expect(screen.getByText(strings.exhibitions.mount)).toBeTruthy();
});

test('deaccessioning everything needs the word typed in full', async () => {
  const { deps, show, acquireOne } = await museum();
  await acquireOne();
  await show(<OfficeScreen />);

  await fireEvent.press(await screen.findByText(strings.office.deaccessionAll));
  const confirm = screen.getByRole('button', { name: strings.office.deaccessionConfirm });
  expect(confirm.props.accessibilityState.disabled).toBe(true);

  await fireEvent.changeText(
    screen.getByLabelText(strings.office.deaccessionAll),
    strings.office.deaccessionWord,
  );
  await fireEvent.press(screen.getByRole('button', { name: strings.office.deaccessionConfirm }));
  await waitFor(async () => expect(await repo.countObjects(deps.db)).toBe(0));
});

describe('the record', () => {
  test('the Catalogue lists the collection and finds an object by its note', async () => {
    const { deps, show, acquireOne } = await museum();
    await acquireOne();
    await acquireOne();
    const [, oldest] = await repo.listObjects(deps.db);
    await act(() => setNote(deps, oldest?.id ?? '', 'Bought in Lisbon.'));
    await show(<CatalogueScreen />);

    expect(await screen.findAllByText('Air Fryer')).toHaveLength(2);
    await fireEvent.changeText(screen.getByLabelText(strings.catalogue.field), 'lisbon');
    expect(await screen.findByText(strings.catalogue.found(1))).toBeTruthy();
    expect(screen.getByText('Bought in Lisbon.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(strings.catalogue.field), 'zebra');
    expect(await screen.findByText(strings.catalogue.none)).toBeTruthy();
  });

  test("Up close saves the Director's note and offers another curator", async () => {
    const { deps, show, acquireOne } = await museum();
    await acquireOne();
    const [object] = await repo.listObjects(deps.db);
    mockParams = { id: object?.id ?? '' };
    await show(
      <GestureHandlerRootView>
        <ObjectScreen />
      </GestureHandlerRootView>,
    );

    await fireEvent.press(await screen.findByText(strings.object.noteWrite));
    await fireEvent.changeText(
      screen.getByLabelText(strings.object.noteField),
      'Gift of Aunt Maria.',
    );
    await fireEvent.press(screen.getByText(strings.object.noteSave));
    expect(await screen.findByText('Gift of Aunt Maria.')).toBeTruthy();
    expect(screen.getByText(strings.object.noteRelabel)).toBeTruthy();
    expect((await repo.getObject(deps.db, object?.id ?? ''))?.note).toBe('Gift of Aunt Maria.');
  });

  test('the ticket mentions what was acquired on this day in an earlier year', async () => {
    const { h, show, acquireOne } = await museum();
    const today = h.state.now;
    h.state.now = new Date(today.getFullYear() - 2, today.getMonth(), today.getDate(), 9);
    await acquireOne();
    h.state.now = today;
    await show(
      <GestureHandlerRootView>
        <AdmissionScreen />
      </GestureHandlerRootView>,
    );
    expect(await screen.findByText(strings.admission.onThisDay(2, 'Air Fryer', 0))).toBeTruthy();
  });
});

describe('the sticker museum', () => {
  test('the poster carries the museum, its count and a ticket stub, and shares as an image', async () => {
    const { show, acquireOne } = await museum();
    await acquireOne();
    await acquireOne();
    await show(<PosterScreen />);
    expect(
      await screen.findByLabelText(
        strings.poster.describe('The Pemberton Museum of Everyday Objects', 2),
      ),
    ).toBeTruthy();
    expect(screen.getByText(strings.poster.stub(2))).toBeTruthy();
    expect(screen.getByText(strings.poster.visitor(3))).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: strings.poster.paints.night }));
    expect(
      screen.getByRole('radio', { name: strings.poster.paints.night, selected: true }),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText(strings.poster.share));
    const Sharing = jest.requireMock<{ shareAsync: jest.Mock }>('expo-sharing');
    await waitFor(() =>
      expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///poster.png', {
        mimeType: 'image/png',
      }),
    );
  });

  test('an empty museum has no poster yet and says what to do', async () => {
    const { show } = await museum();
    await show(<PosterScreen />);
    expect(await screen.findByText(strings.poster.empty)).toBeTruthy();
  });

  test('after hours, the labelled objects are out and the lights can come on', async () => {
    const { show, acquireOne } = await museum();
    await acquireOne();
    await show(
      <GestureHandlerRootView>
        <NightScreen />
      </GestureHandlerRootView>,
    );
    expect(await screen.findByRole('header', { name: strings.night.title })).toBeTruthy();
    expect(screen.getByText(strings.night.toGallery)).toBeTruthy();
  });

  test('answering the day’s request earns its own slip once the label is typed', async () => {
    const { deps, show } = await museum();
    const object = await act(async () => {
      const o = await acquire(deps, 'file:///photo.jpg', { forRequest: true });
      await processQueue(deps);
      return o;
    });
    mockParams = { id: object.id };
    await show(<CataloguingScreen />);
    // The registrar types for about three seconds before the slip comes down.
    expect(
      await screen.findByText(strings.cataloguing.requestFulfilled, undefined, { timeout: 6000 }),
    ).toBeTruthy();
    expect(screen.getByText(requestForDate(new Date(object.acquiredAt)))).toBeTruthy();
  }, 10_000);

  test('cataloguing shows each step as it is done', async () => {
    const { deps, show } = await museum();
    const object = await act(() => acquire(deps, 'file:///photo.jpg'));
    mockParams = { id: object.id };
    await show(<CataloguingScreen />);
    expect(await screen.findByText(strings.cataloguing.holdStill)).toBeTruthy();
    // Nothing is cut out in the tests, and the observation has not come back yet.
    expect(screen.getByLabelText(strings.cataloguing.steps.lifted)).toBeTruthy();
    expect(screen.getByLabelText(strings.cataloguing.steps.label)).toBeTruthy();
  });
});
