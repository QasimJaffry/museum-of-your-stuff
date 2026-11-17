import { ValidationError } from '../../src/core/errors';

/**
 * Models wrap JSON in prose and code fences. This returns the first complete
 * top-level JSON object in the text, or throws a ValidationError.
 */
export function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  if (start < 0) throw new ValidationError('No JSON object in the reply.');
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1)) as unknown;
        } catch {
          throw new ValidationError('The JSON object in the reply could not be parsed.');
        }
      }
    }
  }
  throw new ValidationError('The JSON object in the reply was not closed.');
}
