/* global window, document, WebSocket, fetch, localStorage */

const TOKEN_KEY = "rap.apiToken";
const BASE_KEY = "rap.apiBase";

function trimSlash(s) {
  return String(s || "").replace(/\/+$/, "");
}

function resolveHttpOrigin() {
  const raw = $("baseUrl").value.trim();
  if (raw) {
    try {
      const u = new URL(raw.includes("://") ? raw : `http://${raw}`);
      return trimSlash(u.origin);
    } catch {
      return null;
    }
  }
  if (window.location.protocol === "file:") {
    return null;
  }
  return trimSlash(window.location.origin);
}

function buildWsUrl(httpOrigin, token) {
  const u = new URL(`${httpOrigin}/`);
  const wsProto = u.protocol === "https:" ? "wss:" : "ws:";
  return `${wsProto}//${u.host}/ws?token=${encodeURIComponent(token)}`;
}

function updateWsPreview() {
  const el = $("wsPreview");
  const origin = resolveHttpOrigin();
  if (!origin) {
    el.textContent =
      "WebSocket target: set Backend base URL (e.g. http://localhost:8080) when not served from the API.";
    return;
  }
  const u = new URL(`${origin}/`);
  const wsProto = u.protocol === "https:" ? "wss:" : "ws:";
  el.textContent = `Will connect: ${wsProto}//${u.host}/ws?token=<same as API token>`;
}

function $(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el;
}

function nowIso() {
  return new Date().toISOString();
}

function appendLog(line) {
  const log = $("log");
  log.textContent = `${nowIso()} ${line}\n${log.textContent}`.slice(0, 60_000);
}

function setConnPill(state) {
  const pill = $("connPill");
  pill.classList.remove("ok", "bad");
  if (state === "open") {
    pill.textContent = "connected";
    pill.classList.add("ok");
    return;
  }
  if (state === "connecting") {
    pill.textContent = "connecting";
    return;
  }
  pill.textContent = "disconnected";
  pill.classList.add("bad");
}

const metricState = new Map();

function renderMetrics() {
  const tbody = $("metricRows");
  tbody.innerHTML = "";

  const rows = [...metricState.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  for (const [topic, v] of rows) {
    const tr = document.createElement("tr");

    const tdTopic = document.createElement("td");
    tdTopic.textContent = topic;

    const tdVal = document.createElement("td");
    tdVal.className = "num";
    tdVal.textContent = String(v.value);

    const tdTs = document.createElement("td");
    tdTs.textContent = v.ts;

    tr.appendChild(tdTopic);
    tr.appendChild(tdVal);
    tr.appendChild(tdTs);
    tbody.appendChild(tr);
  }
}

function applyUpdate(msg) {
  if (!msg || msg.type !== "update") return;
  const value = msg.payload && Object.prototype.hasOwnProperty.call(msg.payload, "value")
    ? msg.payload.value
    : msg.payload;
  metricState.set(msg.topic, { value, ts: msg.timestamp || nowIso() });
  renderMetrics();
}

let ws;
let reconnectTimer;
let manualDisconnect = false;

function wsUrl(token) {
  const origin = resolveHttpOrigin();
  if (!origin) {
    throw new Error("missing_backend_base");
  }
  return buildWsUrl(origin, token);
}

function connectWs() {
  const token = $("token").value.trim();
  if (!token) {
    appendLog("error: missing token");
    return;
  }

  let url;
  try {
    url = wsUrl(token);
  } catch {
    appendLog(
      "error: set Backend base URL to your API (e.g. http://localhost:8080) or open this UI from the server at http://localhost:8080/",
    );
    return;
  }

  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(BASE_KEY, $("baseUrl").value.trim());
  manualDisconnect = false;

  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
    ws.close();
  }

  setConnPill("connecting");
  appendLog(`ws connecting ${buildWsUrl(resolveHttpOrigin(), "***")}`);

  ws = new WebSocket(url);

  ws.addEventListener("open", () => {
    setConnPill("open");
    $("connectBtn").disabled = true;
    $("disconnectBtn").disabled = false;
    appendLog("ws open; subscribing to '*'");

    ws.send(JSON.stringify({ v: 1, type: "subscribe", topics: ["*"] }));
    ws.send(JSON.stringify({ v: 1, type: "ping" }));

    window.clearTimeout(reconnectTimer);
  });

  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.type === "welcome") {
      appendLog(`welcome clientId=${msg.clientId} instance=${msg.serverInstanceId}`);
      return;
    }
    if (msg.type === "pong") return;
    if (msg.type === "error") {
      appendLog(`server error: ${msg.message}`);
      return;
    }
    applyUpdate(msg);
  });

  ws.addEventListener("close", (ev) => {
    setConnPill("disconnected");
    $("connectBtn").disabled = false;
    $("disconnectBtn").disabled = true;
    appendLog(
      `ws closed code=${ev.code} reason=${ev.reason || "(none)"} — if you never saw "ws open", check: (1) API running on port 8080, (2) token equals API_TOKEN (default dev-token-change-me), not demo-token.`,
    );

    if (manualDisconnect) return;

    const delay = Math.min(30_000, 750 * 2 ** Math.floor(Math.random() * 6));
    appendLog(`reconnecting in ${delay}ms`);
    reconnectTimer = window.setTimeout(connectWs, delay);
  });

  ws.addEventListener("error", () => {
    appendLog("ws error (see devtools network)");
  });
}

function disconnectWs() {
  manualDisconnect = true;
  window.clearTimeout(reconnectTimer);
  if (ws) ws.close();
}

async function rest(path, opts) {
  const origin = resolveHttpOrigin();
  if (!origin) {
    return JSON.stringify(
      { error: "Set Backend base URL (e.g. http://localhost:8080) for REST calls when using file://." },
      null,
      2,
    );
  }
  const token = $("token").value.trim();
  const url = path.startsWith("http") ? path : `${origin}${path.startsWith("/") ? "" : "/"}${path}`;
  const res = await fetch(url, {
    ...opts,
    headers: {
      ...(opts && opts.headers),
      Authorization: `Bearer ${token}`,
    },
  });
  const text = await res.text();
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

function init() {
  $("baseUrl").value = localStorage.getItem(BASE_KEY) || "";
  $("token").value = localStorage.getItem(TOKEN_KEY) || "dev-token-change-me";

  $("baseUrl").addEventListener("input", updateWsPreview);
  $("token").addEventListener("input", updateWsPreview);

  $("connectBtn").addEventListener("click", connectWs);
  $("disconnectBtn").addEventListener("click", disconnectWs);

  $("fetchHistory").addEventListener("click", async () => {
    $("restOut").textContent = "loading...";
    $("restOut").textContent = await rest("/data?limit=20", { method: "GET" });
  });

  $("startStream").addEventListener("click", async () => {
    $("restOut").textContent = "loading...";
    $("restOut").textContent = await rest("/control", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start" }),
    });
  });

  $("stopStream").addEventListener("click", async () => {
    $("restOut").textContent = "loading...";
    $("restOut").textContent = await rest("/control", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "stop" }),
    });
  });

  updateWsPreview();
  appendLog("ui ready");
}

init();
