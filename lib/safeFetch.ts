/**
 * Safe wrapper around fetch + json parsing.
 * Returns parsed JSON or a fallback error object if parsing fails.
 */
export async function safeFetch(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  let data: any = null;
  try {
    const text = await res.text();
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  return { res, data, ok: res.ok };
}
