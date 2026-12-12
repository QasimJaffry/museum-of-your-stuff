import Purchases, { type PurchasesPackage } from 'react-native-purchases';

import * as repo from './db/repo';
import type { MuseumDeps } from './ports';

/** The RevenueCat entitlement the subscription grants. Create it with this name in the dashboard. */
export const ENTITLEMENT = 'patron';

/** The public Android SDK key; safe to ship. Without it billing is simply absent. */
const API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;

export interface Offer {
  pkg: PurchasesPackage;
  /** The store's own string, in the visitor's currency. */
  price: string;
  yearly: boolean;
  /** Only when the store says this visitor gets a free introductory period. */
  trial: boolean;
}

let configured: Promise<boolean> | null = null;

/** The install id is the RevenueCat user, so the proxy can ask who has paid without accounts. */
function configure(deps: MuseumDeps): Promise<boolean> {
  configured ??= (async () => {
    if (!API_KEY) return false;
    const appUserID = (await repo.getSetting(deps.db, 'install_id')) ?? '';
    if (!appUserID) return false;
    Purchases.configure({ apiKey: API_KEY, appUserID });
    return true;
  })().catch(() => false);
  return configured;
}

async function record(deps: MuseumDeps, active: boolean): Promise<boolean> {
  await repo.setSetting(deps.db, 'patron', active ? '1' : '0');
  return active;
}

/** The current offering's yearly package, or null when billing is not set up or offline. */
export async function loadOffer(deps: MuseumDeps): Promise<Offer | null> {
  try {
    if (!(await configure(deps))) return null;
    const current = (await Purchases.getOfferings()).current;
    const pkg = current?.annual ?? current?.availablePackages[0];
    if (!pkg) return null;
    return {
      pkg,
      price: pkg.product.priceString,
      yearly: pkg === current?.annual,
      trial: Boolean(pkg.product.defaultOption?.freePhase),
    };
  } catch {
    return null;
  }
}

/** True when the purchase went through. A visitor who backs out of the sheet gets false, not an error. */
export async function buy(deps: MuseumDeps, offer: Offer): Promise<boolean> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(offer.pkg);
    return record(deps, ENTITLEMENT in customerInfo.entitlements.active);
  } catch {
    return false;
  }
}

/** Only from a visitor's tap: the store may ask them to sign in. */
export async function restore(deps: MuseumDeps): Promise<boolean> {
  try {
    if (!(await configure(deps))) return false;
    const info = await Purchases.restorePurchases();
    return record(deps, ENTITLEMENT in info.entitlements.active);
  } catch {
    return false;
  }
}
