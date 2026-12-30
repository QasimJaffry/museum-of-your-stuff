import { NativeModule, requireOptionalNativeModule } from 'expo';

declare class StickerCutoutModule extends NativeModule {
  /** Writes a die-cut PNG of the photograph's subject to `dest`. False when there is no clear subject. */
  cutOut(src: string, dest: string): Promise<boolean>;
}

// Optional: absent in Expo Go, on iOS and in tests, where objects keep their photographs.
export default requireOptionalNativeModule<StickerCutoutModule>('StickerCutout');
