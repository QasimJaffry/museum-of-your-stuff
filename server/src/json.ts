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

/**
 * Every JSON object a reply holds, best guess first. The observer sometimes closes
 * an object early with a stray `}` (so the first balanced object has three keys), or
 * writes a short object, then prose, then the full one. The caller keeps the first
 * candidate that passes its schema.
 */
export function extractJsonObjects(text: string): unknown[] {
  const found: unknown[] = [];
  const last = text.lastIndexOf('}');
  const start = text.indexOf('{');
  if (start < 0 || last < start) return found;
  // Repaired reading: drop any `}` that closes the outer object before the last one.
  let repaired = '';
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i <= last; i += 1) {
    const char = text[i] as string;
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
    } else if (char === '"') inString = true;
    else if (char === '{') depth += 1;
    else if (char === '}') {
      if (depth === 1 && i !== last) continue;
      depth -= 1;
    }
    repaired += char;
  }
  try {
    found.push(JSON.parse(repaired));
  } catch {
    // not repairable; the balanced objects below may still parse
  }
  for (let from = start; from >= 0 && from < text.length; from = text.indexOf('{', from + 1)) {
    try {
      found.push(extractJson(text.slice(from)));
    } catch {
      // a fragment that does not parse is skipped
    }
  }
  return found;
}
