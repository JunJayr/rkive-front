import type { NextConfig } from "next";

const apiOrigin = process.env.RKIVE_API_ORIGIN?.trim();
if (apiOrigin) {
  const url = new URL(apiOrigin);
  if (url.protocol !== 'https:' || url.origin !== apiOrigin) {
    throw new Error('RKIVE_API_ORIGIN must be an HTTPS origin without a trailing slash.');
  }
} else if (process.env.VERCEL) {
  throw new Error('Set RKIVE_API_ORIGIN to the PythonAnywhere HTTPS origin before deploying.');
}

const nextConfig: NextConfig = {
  // Keep cookie authentication first-party and preserve Django's trailing slashes.
  skipTrailingSlashRedirect: !!apiOrigin,
  ...(apiOrigin ? { env: { NEXT_PUBLIC_HOST: '' } } : {}),
  async rewrites() {
    return apiOrigin ? [
      { source: '/api/:path*/', destination: `${apiOrigin}/api/:path*/` },
      { source: '/api/:path*', destination: `${apiOrigin}/api/:path*` },
    ] : [];
  },
  /* Keep the dev server's build output separate from `next build` so that a
   * production build cannot overwrite the chunks the dev server is serving. */
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  reactStrictMode: false,
  async redirects() {
    return [
      ['/auth/register/continue', '/auth/login'],
      ['/admin/forms/application', '/admin/settings?tab=application'],
      ['/admin/forms/nomination', '/admin/settings?tab=nomination'],
      ['/faculty', '/faculty/dashboard'],
      ['/faculty/all-applications', '/faculty/awaiting-dean?view=all'],
      ['/panel/dashboard', '/faculty/dashboard'],
      ['/panel/schedule', '/faculty/calendar?scope=personal'],
      ['/panel/notifications', '/faculty/notifications'],
      ['/panel/settings', '/faculty/settings'],
      ['/panel/students/:path*', '/faculty/students/:path*'],
      ['/panel/registrations', '/faculty/registrations'],
      ['/panel/reviews', '/faculty/academic-requests'],
      ['/panel/schedules', '/faculty/calendar?scope=personal'],
      ['/faculty/schedules', '/faculty/calendar?scope=department'],
      ['/faculty/dean-schedules', '/faculty/calendar?scope=college'],
      ['/faculty/student-registrations', '/faculty/student-monitoring'],
      ['/faculty/applications', '/faculty/approvals'],
      ['/faculty/nominations', '/faculty/approvals/nominations'],
    ].map(([source, destination]) => ({ source, destination, permanent: false }));
  },
};

export default nextConfig;
