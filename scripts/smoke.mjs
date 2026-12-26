/**
 * ScanDhaba V2 Smoke Test Script (plain Node 18+, zero dependencies).
 *
 * IMPORTANT: Always pass env vars in your shell — never save them in a committed file.
 *
 * Local usage (with `npm run build && npm run start` running in another terminal):
 *   SMOKE_BASE_URL=http://localhost:3000 \
 *   SMOKE_SLUG=your-local-restaurant-slug \
 *   SMOKE_TOKEN=your-valid-local-table-qr-token \
 *   npm run smoke
 *
 * Production usage:
 *   SMOKE_BASE_URL=https://your-production-domain.com \
 *   SMOKE_SLUG=your-real-restaurant-slug \
 *   SMOKE_TOKEN=your-valid-table-qr-token \
 *   SMOKE_GSTIN=optional-real-gstin-to-check-no-leak \
 *   npm run smoke
 *
 * Optional flags:
 *   SMOKE_RATE_TEST=1   # Sends up to 12 rapid invalid POSTs to /api/public/orders and checks for 429.
 *                       # WARNING: consumes the rate-limit budget for that token/IP (~10 min window).
 *                       # Run only on local/staging or a throwaway test table.
 *   SMOKE_GSTIN=...     # Optional restaurant GSTIN value to verify it never appears in / or /menu HTML.
 */

const baseUrl = (process.env.SMOKE_BASE_URL ?? "").trim().replace(/\/+$/, "");
const slug = (process.env.SMOKE_SLUG ?? "").trim();
const token = (process.env.SMOKE_TOKEN ?? "").trim();
const smokeGstin = (process.env.SMOKE_GSTIN ?? "").trim();
const runRateTest = process.env.SMOKE_RATE_TEST === "1";

if (!baseUrl || !slug || !token) {
  console.error(
    "Missing required env vars. Set SMOKE_BASE_URL, SMOKE_SLUG, and SMOKE_TOKEN."
  );
  process.exit(1);
}

let passed = 0;
let failed = 0;

function report(ok, name, detail = "") {
  if (ok) {
    passed += 1;
    console.log(`PASS: ${name}${detail ? ` (${detail})` : ""}`);
  } else {
    failed += 1;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function findKeys(obj, keySet, options = {}) {
  const { allowPrefixes = [] } = options;
  const found = [];

  function walk(node, path) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      const fullPath = `${path}.${k}`;
      if (keySet.has(k)) {
        const isAllowed = allowPrefixes.some((prefix) =>
          fullPath.startsWith(prefix)
        );
        if (!isAllowed) {
          found.push(fullPath);
        }
      }
      walk(v, fullPath);
    }
  }

  walk(obj, "$");
  return found;
}

async function run() {
  // 1. /api/health returns ok + security headers present; /health reachable without leaking details.
  {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = await res.json().catch(() => null);
    report(res.status === 200 && body?.ok === true, "GET /api/health returns ok", `HTTP ${res.status}`);

    const nosniff = res.headers.get("x-content-type-options");
    const referrer = res.headers.get("referrer-policy");
    const perms = res.headers.get("permissions-policy");
    const cspRo = res.headers.get("content-security-policy-report-only");
    report(
      nosniff === "nosniff" &&
        referrer === "strict-origin-when-cross-origin" &&
        Boolean(perms) &&
        Boolean(cspRo),
      "Security headers present on /api/health",
      `nosniff=${nosniff}, rp=${referrer}, csp-ro=${Boolean(cspRo)}`
    );

    const healthPageRes = await fetch(`${baseUrl}/health`);
    const healthHtml = await healthPageRes.text();
    const leaksDetails =
      healthHtml.includes("NEXT_PUBLIC_") ||
      healthHtml.includes("Not connected:") ||
      healthHtml.includes("Invalid Supabase URL");
    report(
      healthPageRes.status === 200 && !leaksDetails,
      "GET /health is reachable and exposes no config/error details in production",
      `HTTP ${healthPageRes.status}`
    );
  }

  // 2. GET /api/public/menu with valid token returns categories & items, no forbidden keys.
  {
    const res = await fetch(
      `${baseUrl}/api/public/menu?slug=${encodeURIComponent(slug)}&t=${encodeURIComponent(token)}`
    );
    const body = await res.json().catch(() => null);
    const badKeys = body
      ? findKeys(
          body,
          new Set([
            "qr_token",
            "restaurant_id",
            "table_id",
            "upi_id",
            "session_id",
            "gstin",
            "fssai",
          ])
        )
      : [];
    const expectedTopKeys = [
      "restaurant",
      "table",
      "settings",
      "categories",
      "items",
      "session",
    ];
    const missingTopKeys = body
      ? expectedTopKeys.filter((k) => !(k in body))
      : expectedTopKeys;
    report(
      res.status === 200 &&
        missingTopKeys.length === 0 &&
        Array.isArray(body?.categories) &&
        Array.isArray(body?.items),
      "GET /api/public/menu valid token returns expected top-level keys",
      missingTopKeys.length > 0 ? `missing: ${missingTopKeys.join(", ")}` : `HTTP ${res.status}`
    );
    report(
      badKeys.length === 0,
      "GET /api/public/menu hides qr_token, restaurant_id, table_id, upi_id, session_id, gstin, fssai",
      badKeys.length > 0 ? `found: ${badKeys.join(", ")}` : "clean"
    );
    report(
      (res.headers.get("cache-control") ?? "").includes("no-store"),
      "GET /api/public/menu sets Cache-Control: no-store"
    );
  }

  // 3. GET /api/public/menu with wrong token returns 404 INVALID_TABLE.
  {
    const fakeToken = "0".repeat(32);
    const res = await fetch(
      `${baseUrl}/api/public/menu?slug=${encodeURIComponent(slug)}&t=${fakeToken}`
    );
    const body = await res.json().catch(() => null);
    report(
      res.status === 404 && body?.error === "INVALID_TABLE",
      "GET /api/public/menu wrong token returns 404 INVALID_TABLE",
      `HTTP ${res.status} ${JSON.stringify(body)}`
    );
  }

  // 4. GET /api/public/session with valid token returns 200, no forbidden IDs,
  //    and gstin/fssai allowed ONLY inside $.session.bill.
  {
    const res = await fetch(
      `${baseUrl}/api/public/session?slug=${encodeURIComponent(slug)}&t=${encodeURIComponent(token)}`
    );
    const body = await res.json().catch(() => null);
    const badIdKeys = body
      ? findKeys(body, new Set(["qr_token", "restaurant_id", "table_id", "session_id"]))
      : [];
    const leakedTaxKeys = body
      ? findKeys(body, new Set(["gstin", "fssai"]), {
          allowPrefixes: ["$.session.bill."],
        })
      : [];
    report(
      res.status === 200 && badIdKeys.length === 0,
      "GET /api/public/session returns 200 with no qr_token, restaurant_id, table_id, session_id",
      badIdKeys.length > 0 ? `found: ${badIdKeys.join(", ")}` : `HTTP ${res.status}`
    );
    report(
      res.status === 200 && leakedTaxKeys.length === 0,
      "GET /api/public/session exposes gstin/fssai only inside session.bill",
      leakedTaxKeys.length > 0 ? `leaked outside bill: ${leakedTaxKeys.join(", ")}` : "clean"
    );
    if (body?.session) {
      report(
        typeof body.session.bill?.label === "string" &&
          body.session.bill.label.length > 0,
        "GET /api/public/session includes session.bill.label",
        `label=${body.session.bill?.label ?? "missing"}`
      );
    }
  }

  // 5. POST /api/public/orders with empty items returns 400.
  {
    const res = await fetch(`${baseUrl}/api/public/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, t: token, items: [] }),
    });
    report(
      res.status === 400,
      "POST /api/public/orders empty items returns 400",
      `HTTP ${res.status}`
    );
  }

  // 6. POST /api/public/orders with quantity 0 and 21 returns 400.
  const dummyId = "00000000-0000-4000-8000-000000000000";
  for (const qty of [0, 21]) {
    const res = await fetch(`${baseUrl}/api/public/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug,
        t: token,
        items: [{ menu_item_id: dummyId, quantity: qty }],
      }),
    });
    report(
      res.status === 400,
      `POST /api/public/orders quantity=${qty} returns 400`,
      `HTTP ${res.status}`
    );
  }

  // 7. Oversized body is rejected with 413.
  {
    const huge = JSON.stringify({
      slug,
      t: token,
      note: "x".repeat(25 * 1024),
      items: [],
    });
    const res = await fetch(`${baseUrl}/api/public/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: huge,
    });
    report(
      res.status === 413,
      "POST /api/public/orders oversized body rejected (413)",
      `HTTP ${res.status}`
    );
  }

  // 8. Optional rate-limit burst test (12 rapid invalid POSTs -> expects 429).
  if (runRateTest) {
    let saw429 = false;
    for (let i = 0; i < 12; i += 1) {
      const res = await fetch(`${baseUrl}/api/public/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          t: token,
          items: [{ menu_item_id: dummyId, quantity: 1 }],
        }),
      });
      if (res.status === 429) {
        saw429 = true;
        break;
      }
    }
    report(
      saw429,
      "Rate limit burst (SMOKE_RATE_TEST=1) eventually returns 429"
    );
  } else {
    console.log("SKIP: Rate limit burst test (set SMOKE_RATE_TEST=1 to enable)");
  }

  // 9. Public website routes (M13): /, /menu, /robots.txt, /sitemap.xml, leaks & JSON-LD.
  const forbiddenHtmlTerms = [
    "qr_token",
    "restaurant_id",
    "table_id",
    "upi_id",
    "session_id",
    "gstin",
  ];
  for (const path of ["/", "/menu"]) {
    const res = await fetch(`${baseUrl}${path}`);
    const html = await res.text();
    report(
      res.status === 200,
      `GET ${path} returns 200`,
      `HTTP ${res.status}`
    );

    const nosniff = res.headers.get("x-content-type-options");
    const referrer = res.headers.get("referrer-policy");
    const perms = res.headers.get("permissions-policy");
    const cspRo = res.headers.get("content-security-policy-report-only");
    report(
      nosniff === "nosniff" &&
        referrer === "strict-origin-when-cross-origin" &&
        Boolean(perms) &&
        Boolean(cspRo),
      `Security headers present on ${path}`,
      `nosniff=${nosniff}, rp=${referrer}, csp-ro=${Boolean(cspRo)}`
    );

    const lowerHtml = html.toLowerCase();
    const leaked = forbiddenHtmlTerms.filter((term) => lowerHtml.includes(term));
    report(
      leaked.length === 0,
      `${path} HTML hides internal keys (qr_token, restaurant_id, table_id, upi_id, session_id, gstin)`,
      leaked.length > 0 ? `found: ${leaked.join(", ")}` : "clean"
    );

    if (smokeGstin) {
      report(
        !lowerHtml.includes(smokeGstin.toLowerCase()),
        `${path} HTML does not leak SMOKE_GSTIN`
      );
    } else {
      console.log(`SKIP: ${path} GSTIN value check (set SMOKE_GSTIN to enable)`);
    }

    if (path === "/") {
      const ldMatch = html.match(
        /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i
      );
      let ldValid = false;
      let ldDetail = "no script tag found";
      if (ldMatch && ldMatch[1]) {
        try {
          const parsed = JSON.parse(ldMatch[1]);
          ldValid = parsed?.["@type"] === "Restaurant";
          ldDetail = ldValid ? `name=${parsed.name ?? ""}` : `type=${parsed?.["@type"]}`;
        } catch (e) {
          ldDetail = `JSON parse error: ${e?.message ?? e}`;
        }
      }
      report(ldValid, "GET / contains valid Restaurant JSON-LD", ldDetail);
    }
  }

  // 10. GET /robots.txt allows /, /menu and /privacy and disallows /admin, /api and /r.
  {
    const res = await fetch(`${baseUrl}/robots.txt`);
    const text = await res.text();
    const ok =
      res.status === 200 &&
      /Allow:\s*\//i.test(text) &&
      /Allow:\s*\/menu/i.test(text) &&
      /Allow:\s*\/privacy/i.test(text) &&
      /Disallow:\s*\/admin/i.test(text) &&
      /Disallow:\s*\/api/i.test(text) &&
      /Disallow:\s*\/r/i.test(text);
    report(
      ok,
      "GET /robots.txt allows /,/menu,/privacy and disallows /admin,/api,/r",
      `HTTP ${res.status}`
    );
  }

  // 11. GET /sitemap.xml returns 200 and lists / and /menu.
  {
    const res = await fetch(`${baseUrl}/sitemap.xml`);
    const xml = await res.text();
    const escapedBase = baseUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hasRoot = new RegExp(`<loc>${escapedBase}/?</loc>`, "i").test(xml);
    const hasMenu = new RegExp(`<loc>${escapedBase}/menu</loc>`, "i").test(xml);
    report(
      res.status === 200 && hasRoot && hasMenu,
      "GET /sitemap.xml returns 200 and lists / and /menu",
      `HTTP ${res.status}, root=${hasRoot}, menu=${hasMenu}`
    );
  }

  // 12. Admin CSV export routes (M16) reject unauthenticated GET requests with 401/403 and no CSV data.
  for (const exportPath of [
    "/api/admin/export/bills?from=2026-10-01&to=2026-10-01",
    "/api/admin/export/daily?from=2026-10-01&to=2026-10-01",
  ]) {
    const res = await fetch(`${baseUrl}${exportPath}`, { redirect: "manual" });
    const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
    const bodyText = await res.text();
    const statusOk = res.status === 401 || res.status === 403;
    const noCsv =
      !contentType.includes("text/csv") &&
      !bodyText.includes("Bill No") &&
      !bodyText.includes("Business Date");
    report(
      statusOk && noCsv,
      `Unauthenticated GET ${exportPath} returns 401/403 with no CSV data`,
      `HTTP ${res.status}, content-type=${contentType || "none"}`
    );
  }

  console.log(`\nSMOKE SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Smoke test error:", err?.message ?? err);
  process.exit(1);
});
