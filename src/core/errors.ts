import type { CheckFailure } from './label/checks';

/** Why the museum declined an object. Each maps to one in-character message. */
export type RefusalReason = 'person' | 'unsafe' | 'no-object' | 'unclear';

export class RefusedError extends Error {
  override readonly name = 'RefusedError';
  constructor(readonly reason: RefusalReason) {
    super(`Refused: ${reason}`);
  }
}

/** The daily limit or a provider quota has been reached. */
export class QuotaError extends Error {
  override readonly name = 'QuotaError';
  constructor(readonly scope: 'daily-limit' | 'provider') {
    super(`Quota reached: ${scope}`);
  }
}

export class NetworkError extends Error {
  override readonly name = 'NetworkError';
  constructor(message = 'Network unavailable') {
    super(message);
  }
}

/** Model output or an imported file did not match its schema or failed the checks. */
export class ValidationError extends Error {
  override readonly name = 'ValidationError';
  constructor(
    message: string,
    readonly failures: readonly CheckFailure[] = [],
  ) {
    super(message);
  }
}

export type MuseumError = RefusedError | QuotaError | NetworkError | ValidationError;

/** Keys into the strings module. The mapping lives here and nowhere else. */
export type ErrorMessageKey =
  | 'refusedPerson'
  | 'refusedUnsafe'
  | 'refusedNoObject'
  | 'refusedUnclear'
  | 'dailyLimit'
  | 'awaitingCataloguing'
  | 'offline';

const REFUSAL_KEYS: Record<RefusalReason, ErrorMessageKey> = {
  person: 'refusedPerson',
  unsafe: 'refusedUnsafe',
  'no-object': 'refusedNoObject',
  unclear: 'refusedUnclear',
};

export function errorMessageKey(error: unknown): ErrorMessageKey {
  if (error instanceof RefusedError) return REFUSAL_KEYS[error.reason];
  if (error instanceof QuotaError) {
    return error.scope === 'daily-limit' ? 'dailyLimit' : 'awaitingCataloguing';
  }
  if (error instanceof NetworkError) return 'offline';
  return 'awaitingCataloguing';
}
