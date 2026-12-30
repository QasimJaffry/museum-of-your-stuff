import Purchases from 'react-native-purchases';

import { loadOffer } from '../billing';
import type { MuseumDeps } from '../ports';

describe('billing', () => {
  it('is absent without a store key: no offer, and the SDK is never started', async () => {
    delete process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
    expect(await loadOffer({} as MuseumDeps)).toBeNull();
    expect(Purchases.configure).not.toHaveBeenCalled();
  });
});
