function appendToken(path: string, token: string | null): string {
  if (!token) return path;
  return `${path}?t=${encodeURIComponent(token)}`;
}

export function customerMenuHref(slug: string, token: string | null): string {
  return appendToken(`/r/${encodeURIComponent(slug)}`, token);
}

export function customerReviewHref(slug: string, token: string | null): string {
  return appendToken(`/r/${encodeURIComponent(slug)}/review`, token);
}

export function customerStatusHref(slug: string, token: string | null): string {
  return appendToken(`/r/${encodeURIComponent(slug)}/status`, token);
}
