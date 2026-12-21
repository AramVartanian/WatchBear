import type { NextConfig } from "next";

// Where the FastAPI backend lives. Inside Docker Compose it is the "backend"
// service; for a local dev server set BACKEND_URL=http://localhost:8081.
const BACKEND_URL = process.env.BACKEND_URL ?? "http://backend:8080";

// Only the read-only backend routes the app uses are reachable from the browser.
const PUBLIC_API_ROUTES = ["alerts", "clients", "rules", "timeline", "categories"] as const;

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.plot.ly",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return PUBLIC_API_ROUTES.flatMap((route) => [
      { source: `/api/${route}`, destination: `${BACKEND_URL}/${route}` },
      { source: `/api/${route}/:path*`, destination: `${BACKEND_URL}/${route}/:path*` },
    ]);
  },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  transpilePackages: ["@mui/x-charts"],
};

export default nextConfig;
