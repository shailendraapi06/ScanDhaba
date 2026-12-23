/**
 * Single configuration file for all public API rate limits.
 * IP limits are intentionally generous because many guests share one restaurant Wi-Fi IP.
 */

export interface RateLimitRule {
  scope: string;
  limit: number;
  windowSeconds: number;
  store: "db" | "memory";
}

export const RATE_LIMITS = {
  ordersToken: {
    scope: "orders:tok",
    limit: 10,
    windowSeconds: 600,
    store: "db",
  },
  ordersIp: {
    scope: "orders:ip",
    limit: 30,
    windowSeconds: 600,
    store: "db",
  },
  upiClaimToken: {
    scope: "upi:tok",
    limit: 10,
    windowSeconds: 600,
    store: "db",
  },
  upiClaimIp: {
    scope: "upi:ip",
    limit: 30,
    windowSeconds: 600,
    store: "db",
  },
  menuToken: {
    scope: "menu:tok",
    limit: 60,
    windowSeconds: 60,
    store: "memory",
  },
  menuIp: {
    scope: "menu:ip",
    limit: 300,
    windowSeconds: 60,
    store: "memory",
  },
  sessionToken: {
    scope: "session:tok",
    limit: 60,
    windowSeconds: 60,
    store: "memory",
  },
  sessionIp: {
    scope: "session:ip",
    limit: 600,
    windowSeconds: 60,
    store: "memory",
  },
} as const satisfies Record<string, RateLimitRule>;
