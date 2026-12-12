import type { VoiceId } from '@/core/label/schema';

/**
 * The die-cut stickers the first day, the Office and the Curators are dressed with: CC0 and public-domain photographs cut out
 * as the app cuts out a visitor's own (sources in marketing/raw/objects/SOURCES.tsv).
 */
export const art = {
  duck: require('../../assets/images/sample-sticker.png') as number,
  typewriter: require('../../assets/images/onboarding/typewriter.png') as number,
  flamingo: require('../../assets/images/onboarding/flamingo.png') as number,
  teapot: require('../../assets/images/onboarding/teapot.png') as number,
  toaster: require('../../assets/images/onboarding/toaster.png') as number,
  sneakers: require('../../assets/images/onboarding/sneakers.png') as number,
  clock: require('../../assets/images/onboarding/clock.png') as number,
  phone: require('../../assets/images/onboarding/phone.png') as number,
  spinner: require('../../assets/images/onboarding/spinner.png') as number,
  gnome: require('../../assets/images/onboarding/gnome.png') as number,
};

/** The curators, each with the object that suits their voice. */
export const curatorArt: Record<VoiceId, number> = {
  critic: art.typewriter,
  naturalist: art.flamingo,
  archaeologist: art.teapot,
  plain: art.toaster,
};
