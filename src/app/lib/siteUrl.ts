import { NextRequest } from 'next/server';

// Links that we email must always point to our own site, so in production we
// never trust the address that comes with the request.
export function getSiteUrl(req: NextRequest) {
  if (process.env.NODE_ENV !== 'production') return req.nextUrl.origin;
  return process.env.NEXT_PUBLIC_SITE_URL || 'https://www.goalieschool.ca';
}
