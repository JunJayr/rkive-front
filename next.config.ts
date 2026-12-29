import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Keep the dev server's build output separate from `next build` so that a
   * production build cannot overwrite the chunks the dev server is serving. */
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  reactStrictMode: false,
  async redirects() {
    return [
      ['/auth/register/continue', '/auth/login'],
      ['/faculty', '/faculty/dashboard'],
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
