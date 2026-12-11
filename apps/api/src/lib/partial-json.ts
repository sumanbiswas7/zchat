// Helpers for reading JSON that is still arriving, piece by piece, from a streamed model reply.
// e.g. {"found":true,"sourceNumbers":[1],"answer":"Employees get 25 da

/**
 * Reads a string field so far, decoding escapes like \n and \".
 * Returns null if the field hasn't started yet. Stops before an escape that is only half there,
 * so the text only ever grows from one call to the next.
 */
export function readPartialString(json: string, field: string): string | null {
  const start = new RegExp(`"${field}"\\s*:\\s*"`).exec(json);
  if (!start) return null;

  let text = "";
  let i = start.index + start[0].length;
  while (i < json.length) {
    const char = json[i];
    if (char === '"') break; // the closing quote: the string is complete
    if (char === "\\") {
      const length = json[i + 1] === "u" ? 6 : 2; // \uXXXX or \n, \", \\ …
      const escape = json.slice(i, i + length);
      if (escape.length < length) break; // not all here yet
      text += JSON.parse(`"${escape}"`);
      i += length;
      continue;
    }
    text += char;
    i += 1;
  }
  return text;
}

/**
 * Parses the fields that come before `field`, once `field` has started.
 * e.g. before "answer": {"found":true,"sourceNumbers":[1]}. Returns null until then.
 */
export function readFieldsBefore(json: string, field: string): unknown {
  const start = new RegExp(`,\\s*"${field}"\\s*:`).exec(json);
  if (!start) return null;
  try {
    return JSON.parse(`${json.slice(0, start.index)}}`);
  } catch {
    return null;
  }
}
