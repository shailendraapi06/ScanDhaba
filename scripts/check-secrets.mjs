import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");

function walk(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(full));
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function toPosixRel(fullPath) {
  return path.relative(ROOT, fullPath).split(path.sep).join("/");
}

function isServiceAllowed(rel) {
  return (
    rel === "src/lib/supabase/service.ts" ||
    rel === "src/lib/env.ts" ||
    rel.startsWith("src/app/api/public/") ||
    rel.startsWith("src/app/api/webhooks/") ||
    rel.startsWith("src/lib/public/") ||
    /^src\/lib\/rateLimit.*\.ts$/.test(rel)
  );
}

const files = walk(SRC_DIR);
const errors = [];

for (const file of files) {
  const rel = toPosixRel(file);
  const content = fs.readFileSync(file, "utf8");
  const isClient = /^\s*["']use client["']/.test(content);

  // (a) Service-role client / SUPABASE_SERVICE_ROLE_KEY allowed only in explicit server files.
  const usesServiceImport = /@\/lib\/supabase\/service|supabase\/service/.test(
    content
  );
  const usesServiceKey = /SUPABASE_SERVICE_ROLE_KEY/.test(content);

  if ((usesServiceImport || usesServiceKey) && !isServiceAllowed(rel)) {
    errors.push(
      `[service-role] ${rel} imports service client or references SUPABASE_SERVICE_ROLE_KEY outside allowed server paths.`
    );
  }

  // (b) Client components must never import server-only modules, service client, env.ts, or rateLimit.ts.
  if (isClient) {
    if (/import\s+["']server-only["']/.test(content)) {
      errors.push(`[client-server-only] ${rel} imports "server-only".`);
    }
    if (usesServiceImport || usesServiceKey) {
      errors.push(
        `[client-service-role] ${rel} ("use client") must not reference the service client or key.`
      );
    }
    if (/@\/lib\/env|@\/lib\/rateLimit\b/.test(content)) {
      errors.push(
        `[client-server-module] ${rel} ("use client") imports a server-only module (env or rateLimit).`
      );
    }
  }

  // (c) Any NEXT_PUBLIC_ variable name containing SERVICE, SECRET, or SALT.
  const publicEnvMatches = content.match(/NEXT_PUBLIC_[A-Z0-9_]+/g) ?? [];
  for (const name of new Set(publicEnvMatches)) {
    if (/SERVICE|SECRET|SALT/.test(name)) {
      errors.push(
        `[public-secret-name] ${rel} references unsafe public env variable name: ${name}`
      );
    }
  }

  // (d) qr_token inside console.log / console.warn / console.error calls.
  const consoleCalls =
    content.match(/console\.(log|warn|error|info|debug)\s*\([^)]*\)/gs) ?? [];
  for (const call of consoleCalls) {
    if (/qr_token/.test(call)) {
      errors.push(`[token-log] ${rel} may log qr_token: ${call.slice(0, 80)}`);
    }
  }
}

if (errors.length > 0) {
  console.error("SECRET CHECK FAILED:");
  for (const err of errors) {
    console.error(" - " + err);
  }
  process.exit(1);
}

console.log(`check:secrets OK (${files.length} source files scanned)`);
