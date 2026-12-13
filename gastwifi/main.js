// Gastwifi: the guest WiFi voucher from the Home Assistant integration
// UniFi Hotspot Manager (ufozone/ha-unifi-voucher). Shows the network name,
// the QR code (image entity, level 15), the voucher code and how long it is
// valid, with two buttons that press the integration's update and create
// buttons. All over the Toon's own Home Assistant connection: no token.
//
// The user picks sensor.<id>_voucher; the integration names the rest
// image.<id>_qr_code, button.<id>_update and button.<id>_create.

const known = new Set();	// entities of all drawn cards
let followTimer = null;
const busy = new Map();		// voucher sensor -> "Bijwerken…" / "Nieuwe voucher…"
const fresh = new Map();	// qr entity -> counter, changed to fetch the picture again

// ---------- entities ----------

function base(s) {
	const m = String(s.voucher || "").trim().match(/^sensor\.([a-z0-9_]+)_voucher$/);
	return m ? m[1] : "";
}

function ids(s) {
	const b = base(s);
	const qr = String(s.qr || "").trim() || (b ? "image." + b + "_qr_code" : "");
	return {
		voucher: String(s.voucher || "").trim(),
		qr: /^image\.[a-z0-9_]+$/.test(qr) ? qr : "",
		update: b ? "button." + b + "_update" : "",
		create: b ? "button." + b + "_create" : ""
	};
}

// retoon.watch replaces the list, so collect every card's entities first.
function follow() {
	followTimer = null;
	retoon.watch([...known].sort(), changed);
}

function remember(list) {
	let added = false;
	list.filter(Boolean).forEach(id => { if (!known.has(id)) { known.add(id); added = true; } });
	if (added && followTimer === null) followTimer = setTimeout(follow, 0);
}

// The QR image's state is the time the picture changed: fetch it again then.
const lastState = new Map();
function changed(id) {
	if (id.startsWith("image.")) {
		const st = retoon.state(id);
		const now = st ? st.state : "";
		if (lastState.has(id) && lastState.get(id) !== now) refetch(id);
		lastState.set(id, now);
	}
	retoon.update();
}

function refetch(qr) {
	if (qr) fresh.set(qr, ((fresh.get(qr) || 0) + 1) % 2);
}

// ---------- buttons ----------

async function press(s, which) {
	const e = ids(s);
	const button = e[which];
	if (!button || busy.has(e.voucher)) return;
	busy.set(e.voucher, which === "create" ? "Nieuwe voucher maken…" : "Bijwerken…");
	retoon.update();
	try {
		await retoon.call("button.press", { entity_id: button });
		// let the integration poll the controller, then show the result
		await new Promise(r => setTimeout(r, 4000));
		if (which === "create") await retoon.call("button.press", { entity_id: e.update }).catch(() => {});
		await new Promise(r => setTimeout(r, 2000));
		refetch(e.qr);
		busy.delete(e.voucher);
	} catch (err) {
		busy.set(e.voucher, "Mislukt: " + (err && err.message || err));
		retoon.log("button.press " + button + ": " + (err && err.message || err));
		setTimeout(() => { busy.delete(e.voucher); retoon.update(); }, 8000);
	}
	retoon.update();
}

// ---------- text ----------

// The integration gives durations as text: "1 d", "1 d, 12 h", "30 min"
// (UnitOfTime). A plain number is taken as minutes. -> "1 dag", "1 dag 12 uur"
function toMinutes(v) {
	if (typeof v === "number") return v;
	const t = String(v || "").trim();
	if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
	const unit = { d: 1440, h: 60, min: 1, s: 1 / 60 };
	let total = 0, found = false;
	t.split(",").forEach(part => {
		const m = part.trim().match(/^(\d+(?:\.\d+)?)\s*(d|h|min|s)$/);
		if (m) { total += Number(m[1]) * unit[m[2]]; found = true; }
	});
	return found ? total : NaN;
}

function duration(v) {
	const n = toMinutes(v);
	if (!Number.isFinite(n) || n <= 0) return "";
	const d = Math.floor(n / 1440), h = Math.floor((n % 1440) / 60), m = Math.round(n % 60);
	const parts = [];
	if (d) parts.push(d + (d === 1 ? " dag" : " dagen"));
	if (h) parts.push(h + " uur");
	if (m && !d) parts.push(m + " min");
	return parts.join(" ") || "minder dan 1 min";
}

function uses(quota, used) {
	const q = Number(quota), u = Number(used) || 0;
	if (!Number.isFinite(q)) return "";
	if (q === 0) return "meerdere apparaten";
	if (q === 1) return u ? "al gebruikt" : "eenmalig";
	return "nog " + Math.max(0, q - u) + " van " + q + " keer";
}

function code(st) {
	if (!st || st.state === "unavailable" || st.state === "unknown") return "-";
	return String(st.state);
}

// ---------- drawing ----------

function minutes(s) {
	const n = Number(s.every);
	return Math.max(1, Math.min(1440, Number.isFinite(n) ? n : 15));
}

function wifiText(ssid, password) {
	const escape = value => value.replace(/[\\;,:\"]/g, "\\$&");
	return `WIFI:T:WPA;S:${escape(ssid)};P:${escape(password)};;`;
}

function drawQr(el, text, x, y, side) {
	try {
		el.qr({ text, x, y, w: side });
	} catch (err) {
		el.text("QR content too long or invalid", { x, y: y + side / 2 - 10, w: side, textAlign: "center", color: "bad", font: "small" });
	}
}

function staticQr(el, title, text) {
	el.text(title, { x: 0, y: 4, w: el.width, textAlign: "center", font: "head" });
	const side = Math.floor(Math.min(el.width, el.height - 44));
	if (side < 120) {
		el.text("Open this card to enlarge the QR code", { align: "center", w: el.width, textAlign: "center" });
		return;
	}
	drawQr(el, text, Math.floor((el.width - side) / 2), 40, side);
}

// The own code stays hidden until the button "Code" under the QR code is
// tapped; then the button shows the code itself for 30 seconds (tap again to
// hide it sooner).
const REVEAL = 30;
let revealUntil = 0;
let revealTimer = null;

function secondsLeft() {
	return Math.max(0, Math.ceil((revealUntil - Date.now()) / 1000));
}

function stopReveal() {
	revealUntil = 0;
	if (revealTimer !== null) { clearTimeout(revealTimer); revealTimer = null; }
	retoon.update();
}

function toggleReveal() {
	if (secondsLeft() > 0) return stopReveal();
	revealUntil = Date.now() + REVEAL * 1000;
	revealTimer = setTimeout(stopReveal, REVEAL * 1000);
	retoon.update();
}

// Own code and/or QR content (app settings): overrules the voucher and the
// network name and password. No voucher buttons: there is nothing to refresh.
function ownStatic(el, s, full) {
	const code = String(s.staticCode || "").trim();
	const ssid = typeof s.wifiSsid === "string" ? s.wifiSsid : "";
	const pass = typeof s.wifiPassword === "string" ? s.wifiPassword : "";
	const text = String(s.staticQr || "").trim() || (ssid && pass ? wifiText(ssid, pass) : "");
	const title = String(s.title || "").trim() || ssid || "Gastwifi";
	if (!code) return staticQr(el, title, text);

	// title, the QR code in the middle, and under it the button "Code" that
	// shows the code itself, in its place, for 30 seconds
	el.text(title, { x: 0, y: 4, w: el.width, textAlign: "center", font: "head" });
	const shown = secondsLeft() > 0;
	const button = 60;	// 48 high plus space above it
	const room = Math.max(60, el.height - 44 - button);
	const side = text ? Math.floor(Math.min(el.width, room)) : 0;
	const bw = Math.min(el.width, Math.max(200, side));
	if (text && side >= 120) drawQr(el, text, Math.floor((el.width - side) / 2), 40, side);
	else if (text) el.text("Open this card to enlarge the QR code", { x: 0, y: 40 + room / 2 - 10, w: el.width, textAlign: "center", color: "muted", font: "small" });
	const y = text ? 40 + side + 12 : Math.floor((el.height - 48) / 2);
	el.button(shown ? code : "Code", { x: Math.floor((el.width - bw) / 2), y, w: bw }, toggleReveal);
}

function hasOwnStatic(s) {
	return !!(String(s.staticCode || "").trim() || String(s.staticQr || "").trim());
}

function draw(el, s, full) {
	if (hasOwnStatic(s)) return ownStatic(el, s, full);
	if (typeof s.wifiSsid === "string" && s.wifiSsid && typeof s.wifiPassword === "string" && s.wifiPassword) {
		staticQr(el, s.title || s.wifiSsid, wifiText(s.wifiSsid, s.wifiPassword));
		return;
	}
	const e = ids(s);
	if (!e.voucher) {
		el.icon("mdi:wifi", { align: "top-mid", y: 40, size: "big", color: "muted" });
		el.text("Kies de voucher-sensor (sensor.…_voucher) in de instellingen van deze kaart",
			{ align: "center", y: 20, w: Math.max(1, el.width - 40), textAlign: "center", color: "muted", font: "small" });
		return;
	}
	remember([e.voucher, e.qr]);
	const st = retoon.state(e.voucher);
	const attr = (st && st.attributes) || {};
	const qrSt = e.qr ? retoon.state(e.qr) : null;
	const title = String(s.title || "").trim() || attr.wlan_name || (qrSt && qrSt.attributes && qrSt.attributes.wlan_name) || "Gastwifi";
	const buttons = s.showButtons !== false && !!e.update;

	// header: keep the top right corner free for ReToon's expand arrows
	el.icon("mdi:wifi", { x: 4, y: 2, size: "small", color: "accent" });
	el.text(title, { x: 40, y: 5, w: Math.max(1, el.width - 80), font: "head" });

	const top = 44;
	const bottom = buttons ? 60 : 0;
	const h = Math.max(60, el.height - top - bottom);

	// QR code on white, square, on the left
	const side = Math.max(60, Math.min(h, Math.floor(el.width * (full ? 0.5 : 0.48))));
	const qrBox = el.box({ x: 0, y: top, w: side, h: side, bg: "#ffffff", border: 0, radius: 8 });
	if (!e.qr) qrBox.text("Geen QR-code", { align: "center", color: "#555555", font: "small" });
	else if (qrSt && qrSt.state === "unavailable")
		qrBox.text("QR-code niet beschikbaar", { align: "center", w: side - 16, textAlign: "center", color: "#555555", font: "small" });
	else qrBox.image({ camera: e.qr, align: "center", every: minutes(s) * 60,
		w: Math.min(640, side - 12 - (fresh.get(e.qr) || 0)), h: Math.min(640, side - 12) });

	// voucher on the right
	const x = side + 16, w = Math.max(1, el.width - x);
	const right = el.box({ x, y: top, w, h: side, border: 0 });
	right.text("Vouchercode", { x: 0, y: Math.max(0, side / 2 - 62), w, font: "small", color: "muted" });
	right.text(code(st), { x: 0, y: Math.max(18, side / 2 - 40), w, font: "mid", color: st ? "text" : "muted" });
	const facts = [duration(attr.duration), uses(attr.quota, attr.used)].filter(Boolean);
	if (facts.length) right.text("Geldig " + facts.join(" · "), { x: 0, y: Math.max(62, side / 2 + 8), w, font: "small", color: "muted" });
	const left = duration(attr.status_expires);
	if (left) right.text("Verloopt over " + left, { x: 0, y: Math.max(84, side / 2 + 30), w, font: "small", color: "muted" });
	if (busy.has(e.voucher)) {
		const msg = busy.get(e.voucher);
		right.text(msg, { x: 0, y: Math.max(108, side / 2 + 54), w, font: "small", color: msg.startsWith("Mislukt") ? "bad" : "accent" });
	}

	if (buttons) {
		const gap = 12, bw = Math.floor((el.width - gap) / 2), y = el.height - 48;
		el.button("Bijwerken", { x: 0, y, w: bw }, () => press(s, "update"));
		el.button("Nieuwe voucher", { x: bw + gap, y, w: bw }, () => press(s, "create"));
	}
}

retoon.tile((el, card) => draw(el, (card && card.settings) || retoon.settings, false));
retoon.screen((el, card) => draw(el, (card && card.settings) || retoon.settings, true));
retoon.onSettings(() => retoon.update());
