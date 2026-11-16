import { en, type Strings } from './en';

/**
 * Version 1 is English only. Components read `strings` and never write text
 * inline, so a translation is a second object of type `Strings`.
 */
export const strings: Strings = en;
export type { Strings };
