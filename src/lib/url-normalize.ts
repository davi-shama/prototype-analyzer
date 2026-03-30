/** Prepends https:// when the user omits a scheme so URLs work with or without http(s):// */
export function normalizePrototypeUrl(raw: string): string {
  const t = raw.trim();
  if (!t) return t;
  if (/^https?:\/\//i.test(t)) return t;
  return `https://${t}`;
}
