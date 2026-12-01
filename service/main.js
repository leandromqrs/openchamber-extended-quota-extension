// src/server.js
import http from "node:http";

// node_modules/@openchamber/sdk/dist/scrollbar-style.js
var GUEST_SCROLLING_ATTRIBUTE = "data-oc-scrolling";
var GUEST_SCROLLBAR_CSS = `
:root {
  /* Quiet at rest like the app's own thumbs; hover gives a clear grab target. */
  --oc-scrollbar-thumb: color-mix(in srgb, var(--oc-muted, currentColor) 18%, transparent);
  --oc-scrollbar-thumb-hover: color-mix(in srgb, var(--oc-muted, currentColor) 36%, transparent);
  scrollbar-gutter: stable;
}
* {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
:hover, [${GUEST_SCROLLING_ATTRIBUTE}] {
  scrollbar-color: var(--oc-scrollbar-thumb) transparent;
}
/* Chromium's standard scrollbar properties otherwise override its pseudo-elements. */
@supports selector(::-webkit-scrollbar) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-width: auto; scrollbar-color: auto; }
  ::-webkit-scrollbar { width: 6px; height: 6px; background: transparent; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: transparent;
    border-radius: 999px;
    min-width: 24px;
    min-height: 24px;
  }
  :hover::-webkit-scrollbar-thumb, [${GUEST_SCROLLING_ATTRIBUTE}]::-webkit-scrollbar-thumb { background: var(--oc-scrollbar-thumb); }
  ::-webkit-scrollbar-thumb:hover { background: var(--oc-scrollbar-thumb-hover); }
  ::-webkit-scrollbar-corner { background: transparent; }
  ::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
}
@media (forced-colors: active) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-color: auto; }
  ::-webkit-scrollbar-thumb, ::-webkit-scrollbar-thumb:hover { background: CanvasText; }
}
`;
function installGuestScrollbarActivity(doc) {
  const root = doc.documentElement;
  if (root.hasAttribute("data-oc-scrollbar-activity"))
    return;
  root.setAttribute("data-oc-scrollbar-activity", "");
  const timers = /* @__PURE__ */ new WeakMap();
  doc.addEventListener("scroll", (event) => {
    const target = event.target === doc ? root : event.target;
    if (!(target instanceof Element))
      return;
    if (!target.hasAttribute("data-oc-scrolling"))
      target.setAttribute("data-oc-scrolling", "");
    const pending = timers.get(target);
    if (pending !== void 0)
      clearTimeout(pending);
    timers.set(target, setTimeout(() => {
      timers.delete(target);
      target.removeAttribute("data-oc-scrolling");
    }, 1e3));
  }, { capture: true, passive: true });
}
var GUEST_SCROLLBAR_SCRIPT = `(${installGuestScrollbarActivity.toString()})(document);`;

// node_modules/@openchamber/sdk/dist/manifest.js
var GUEST_PROVIDER_LOGO_BYTES_MAX = 1024 * 1024;
var TRACKER_URL_TOKENS = ["{id}", "{segment}", "{segments+}"];
var TRACKER_URL_TOKEN_SET = new Set(TRACKER_URL_TOKENS);

// node_modules/@openchamber/sdk/dist/session-events.js
var GUEST_SESSION_EVENT_TYPES = [
  "turn-finished",
  "turn-failed",
  "permission-asked",
  "question-asked",
  "turn-started",
  "session-created",
  "session-archived",
  "session-deleted"
];
var SESSION_EVENTS_IDLE_MS = 10 * 6e4;
var EVENT_TYPES = new Set(GUEST_SESSION_EVENT_TYPES);

// node_modules/@openchamber/sdk/dist/service-host.js
var SERVICE_SCHEDULE_IDLE_MS = 10 * 6e4;
var MENTIONS_IDLE_MS = 10 * 6e4;

// node_modules/@openchamber/sdk/dist/contract.js
var GUEST_FILE_STAT_KINDS = ["file", "directory", "other", "missing"];
var GUEST_GENERATE_LATE_KEEP_MS = 60 * 6e4;
var HOST_REQUEST_ERROR_CODES = [
  "HOST_UNAVAILABLE",
  "HOST_TIMEOUT",
  "HOST_REJECTED",
  "DISCONNECTED",
  "DISABLED",
  "BAD_PATH",
  "NO_INTEGRATION",
  "NO_SERVICE",
  "SERVICE_FAILED",
  "REQUEST_FAILED",
  "RESPONSE_TOO_LARGE",
  "NO_SESSION",
  "SESSION_BUSY",
  "NOT_GRANTED",
  "NO_DIRECTORY",
  "NOT_FOUND",
  "FILE_TOO_LARGE",
  "DENIED",
  "NO_MODEL",
  "MODEL_FAILED",
  "UNSUPPORTED"
];
var SERVICE_STATUS_VALUES = ["stopped", "starting", "ready", "failed"];
var hostRequestErrorCodeSet = new Set(HOST_REQUEST_ERROR_CODES);
var serviceStatusSet = new Set(SERVICE_STATUS_VALUES);
var fileStatKindSet = new Set(GUEST_FILE_STAT_KINDS);

// node_modules/@openchamber/sdk/dist/service-providers.js
var BROWSER_CONTROL_ACTIONS = [
  "browser.open",
  "browser.snapshot",
  "browser.click",
  "browser.type",
  "browser.select",
  "browser.scroll",
  "browser.back",
  "browser.forward",
  "browser.inspect",
  "browser.capture",
  "browser.resize",
  "browser.close"
];
var BROWSER_PROVIDER_IDLE_MS = 10 * 6e4;
var CONTROL_ACTIONS = new Set(BROWSER_CONTROL_ACTIONS);
var SOURCE_CONTROL_PROVIDER_IDLE_MS = 10 * 6e4;
var NOTIFICATIONS_PROVIDER_IDLE_MS = 10 * 6e4;
var TRACKER_PROVIDER_IDLE_MS = 10 * 6e4;
var QUOTA_PROVIDER_PATH = "/quota";
var QUOTA_PROVIDER_WIRE_VERSION = 1;
var QUOTA_PROVIDER_METHODS = ["usage.read"];
var QUOTA_PROVIDER_IDLE_MS = 10 * 6e4;
var isQuotaProviderMethod = (value) => QUOTA_PROVIDER_METHODS.some((method) => method === value);
var readQuotaProviderRequest = (body) => {
  let wire;
  try {
    const parsed = JSON.parse(body);
    if (Object(parsed) !== parsed || parsed === null)
      return null;
    wire = parsed;
  } catch {
    return null;
  }
  const { v, requestId, method, provider, input } = wire;
  if (v !== QUOTA_PROVIDER_WIRE_VERSION)
    return null;
  if (String(requestId) !== requestId || requestId.length === 0)
    return null;
  if (String(provider) !== provider || provider.length === 0)
    return null;
  if (String(method) !== method || !isQuotaProviderMethod(method))
    return null;
  if (Object(input) !== input || input === null || input === void 0 || Array.isArray(input))
    return null;
  const { credentials } = input;
  if (Object(credentials) !== credentials || credentials === null || Array.isArray(credentials))
    return null;
  if (Object.values(Object(credentials)).some((credential) => Object(credential) !== credential || credential === null || Array.isArray(credential)))
    return null;
  return { v: QUOTA_PROVIDER_WIRE_VERSION, requestId, method, provider, input: { credentials } };
};

// node_modules/@openchamber/sdk/dist/service-surface.js
var SURFACE_CONTROLLERS = ["none", "agent", "user"];
var CONTROLLERS = new Set(SURFACE_CONTROLLERS);

// src/quota.js
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { homedir } from "node:os";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
var execute = promisify(execFile);
var names = { "antigravity-local": "Google Antigravity", jetbrains: "Junie", qwencloud: "QwenCloud" };
var seconds = { rpm: 60, hour: 3600, five_hour: 18e3, day: 86400, week: 604800 };
var failure = (error) => ({ ok: false, configured: true, error, usage: null });
async function fetchSnapshot({ run = execute, cwd = process.env.EXTENDED_QUOTA_DIRECTORY || homedir(), binary = process.env.EXTENDED_QUOTA_OPENCODE || "opencode", server = process.env.EXTENDED_QUOTA_SERVER } = {}) {
  const query = new URLSearchParams({ "location[directory]": cwd });
  const args = ["api", "post", `/api/rpc/slkiser.opencode-quota/snapshot?${query}`, "--data", "{}"];
  if (server) args.push("--server", server);
  let result;
  try {
    result = await run(binary, args, { cwd, timeout: 15e3, maxBuffer: 4 * 1024 * 1024 });
  } catch (error) {
    throw new Error(`OpenCode snapshot RPC failed: ${error.code === "ENOENT" ? "opencode executable or working directory not found" : error.killed ? "timed out" : "check that OpenCode and opencode-quota are running"}`);
  }
  try {
    return JSON.parse(result.stdout);
  } catch {
    throw new Error("OpenCode snapshot RPC returned invalid JSON.");
  }
}
function amountLabel(amount) {
  if (!amount || typeof amount.decimal !== "string" || !amount.unit) return void 0;
  const unit = amount.unit;
  const suffix = unit.kind === "currency" ? unit.code : unit.kind === "count" ? unit.unit : unit.kind === "custom" ? unit.symbol : void 0;
  return typeof suffix === "string" ? `${amount.decimal} ${suffix}` : void 0;
}
function convertSnapshot(result) {
  const snapshot = result?.output?.snapshot;
  if (!snapshot || snapshot.version !== 6 || !Array.isArray(snapshot.providers)) return failure("Invalid opencode-quota snapshot response.");
  const custom = snapshot.customRowProviders && typeof snapshot.customRowProviders === "object" ? snapshot.customRowProviders : {};
  const windows = {};
  const errors = [];
  for (const provider of snapshot.providers) {
    if (!provider || !Array.isArray(provider.rows)) continue;
    const direct = names[provider.providerId] ? provider.providerId : void 0;
    if (direct && provider.error) errors.push(`${names[direct]}: ${provider.error.code || "refresh failed"}`);
    for (const row of provider.rows) {
      if (!row || typeof row.id !== "string") continue;
      const prefix = Object.keys(custom).filter((key2) => row.id.startsWith(key2) && names[custom[key2]]).sort((a, b) => b.length - a.length)[0];
      const providerId = prefix ? custom[prefix] : direct;
      if (!providerId) continue;
      const percent = typeof row.percentRemaining === "number" && Number.isFinite(row.percentRemaining) ? Math.max(0, Math.min(100, 100 - row.percentRemaining)) : null;
      const valueLabel = amountLabel(row.amount) ?? (typeof row.text === "string" ? row.text : void 0);
      if (percent === null && !valueLabel) continue;
      const reset = typeof row.resetsAt === "string" ? Date.parse(row.resetsAt) : NaN;
      if (Object.keys(windows).length >= 32) return failure("The snapshot contains more than 32 supported quota rows; OpenChamber cannot display them in one provider.");
      const name = names[providerId];
      const account = typeof row.account === "string" && row.account.toLowerCase() !== name.toLowerCase() ? row.account : void 0;
      let rowLabel = typeof row.label === "string" ? row.label : row.id;
      if (rowLabel.toLowerCase().startsWith(`${name.toLowerCase()} `)) rowLabel = rowLabel.slice(name.length).trim();
      if (providerId === "antigravity-local") rowLabel = rowLabel.replace(/^Claude and GPT models(?=$| — )/, "Claude models");
      const label = [name, account, rowLabel].filter(Boolean).join(" \xB7 ").slice(0, 118);
      let key = label;
      let i = 2;
      while (Object.hasOwn(windows, key)) key = `${label} (${i++})`;
      windows[key] = { usedPercent: percent, ...seconds[row.window] ? { windowSeconds: seconds[row.window] } : {}, ...Number.isSafeInteger(reset) && reset >= 0 ? { resetAt: reset } : {}, ...valueLabel ? { valueLabel: valueLabel.slice(0, 128) } : {} };
    }
  }
  if (!Object.keys(windows).length) return failure(errors.length ? errors.join("; ") : "No Antigravity, Junie, or QwenCloud quota rows in the snapshot. Check the OAuth plugins and opencode-quota configuration.");
  return { ok: true, configured: true, ...errors.length ? { error: errors.join("; ") } : {}, usage: { windows } };
}
async function readUsage() {
  try {
    let config = {};
    if (process.env.OPENCHAMBER_SERVICE_DATA_DIR) {
      try {
        config = JSON.parse(await readFile(join(process.env.OPENCHAMBER_SERVICE_DATA_DIR, "config.json"), "utf8"));
      } catch (error) {
        if (error.code !== "ENOENT") throw new Error("Invalid extended quota config.json.");
      }
      if (!config || typeof config !== "object" || Array.isArray(config) || ["cwd", "binary", "server"].some((key) => key in config && typeof config[key] !== "string")) throw new Error("Invalid extended quota config.json.");
    }
    return convertSnapshot(await fetchSnapshot(config));
  } catch (error) {
    return failure(error instanceof Error ? error.message : "Snapshot RPC failed.");
  }
}

// src/server.js
var send = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};
function createServer({ token: token2, load = readUsage }) {
  return http.createServer(async (req, res) => {
    if (req.headers.authorization !== `Bearer ${token2}`) return send(res, 401, { error: "unauthorized" });
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname === "/health" && req.method === "GET") return send(res, 200, { ok: true });
    if (url.pathname !== QUOTA_PROVIDER_PATH || req.method !== "POST") return send(res, 404, { error: "not-found" });
    let body = "";
    try {
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 65536) return send(res, 413, { error: "request too large" });
      }
      if (!readQuotaProviderRequest(body)) return send(res, 400, { error: "invalid quota request" });
      const data = await load();
      return send(res, 200, { ok: true, data });
    } catch {
      return send(res, 500, { error: "could not process quota request" });
    }
  });
}

// src/main.js
var port = Number(process.env.OPENCHAMBER_SERVICE_PORT);
var token = process.env.OPENCHAMBER_SERVICE_TOKEN;
if (!Number.isInteger(port) || port < 1 || port > 65535 || !token) throw new Error("OPENCHAMBER_SERVICE_PORT and OPENCHAMBER_SERVICE_TOKEN are required");
createServer({ token }).listen(port, "127.0.0.1");
