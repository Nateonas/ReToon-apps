// Toont één hackerspace per kaart (te kiezen in de instellingen van die
// kaart), open of dicht, via SpaceAPI-feeds (https://spaceapi.io). De lijst
// van spaces staat bij Apps; standaard een aantal bekende Nederlandse
// hackerspaces. Een tik opent een volledig scherm met de hele lijst.
//
// Alleen de feeds van spaces die op een kaart staan worden opgehaald; de
// hele lijst pas terwijl het volledige scherm open is. Het verversings-
// interval staat bij Apps (standaard 5 minuten, minimaal 1).

const S = () => retoon.settings;
const DEFAULT_REFRESH_MIN = 5;
const MAX_REFRESH_MIN = 1440;
const TICK_MS = 30 * 1000;		// keepalive van het volledige scherm
const NO_URLS = "Stel minstens één SpaceAPI-URL in bij Apps in de webinterface";

let data = {};			// url -> { name, open (bool or null = onbekend), since (ms epoch, or null), fetchedAt }
let resolved = new Map();	// card query -> url
let cardQueries = new Set();	// de "space"-instelling van elke kaart die getekend is
let screenOpen = false;
let lastScreenDraw = 0;
let refreshing = false;
let refreshAgain = false;
let nextRefreshAt = 0;
let refreshTimer = null;
let snapshotQueries = null;	// verzamelt de kaarten tijdens een redraw
let snapshotToken = 0;

const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

function pad(n) { return (n < 10 ? "0" : "") + n; }

function formatSince(ms) {
	const d = new Date(ms), now = new Date();
	const time = pad(d.getHours()) + ":" + pad(d.getMinutes());
	const sameDay = d.getFullYear() === now.getFullYear() &&
		d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
	return sameDay ? time : MONTHS[d.getMonth()] + " " + d.getDate() + ", " + time;
}

function hostOf(url) {
	const m = /^https?:\/\/([^/]+)/i.exec(url);
	return m ? m[1] : url;
}

function norm(s) {
	return (s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function parseUrls() {
	return (S().urls || "").split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
}

function refreshMinutes() {
	const raw = S().refresh;
	if (raw === "" || raw === null || raw === undefined) return DEFAULT_REFRESH_MIN;
	const n = Number(raw);
	if (!Number.isFinite(n)) return DEFAULT_REFRESH_MIN;
	return Math.min(MAX_REFRESH_MIN, Math.max(1, n));
}

function refreshMs() {
	return refreshMinutes() * 60 * 1000;
}

function armRefresh() {
	if (refreshTimer) clearTimeout(refreshTimer);
	refreshTimer = setTimeout(() => {
		refreshTimer = null;
		nextRefreshAt = Date.now() + refreshMs();
		refresh();
	}, Math.max(0, nextRefreshAt - Date.now()));
}

async function fetchUrl(url, done) {
	if (done.has(url)) return data[url];
	const cached = data[url], now = Date.now();
	if (cached && now - cached.fetchedAt < refreshMs()) return cached;
	let entry;
	try {
		const r = await retoon.fetch(url, { timeout: 20 });
		if (r.status !== 200) throw new Error("HTTP " + r.status);
		const json = JSON.parse(r.text);
		const state = json.state || {};
		entry = {
			name: json.space || hostOf(url),
			open: !!state.open,
			since: state.lastchange ? state.lastchange * 1000 : null,
			fetchedAt: Date.now(),
		};
	} catch (e) {
		retoon.log("spacestatus: " + hostOf(url) + ": " + e);
		const prev = data[url];
		entry = {
			name: prev && prev.name ? prev.name : hostOf(url),
			open: null,
			since: null,
			fetchedAt: Date.now(),
		};
	}
	data[url] = entry;
	done.add(url);
	return entry;
}

async function fetchUrls(urls, done) {
	for (let i = 0; i < urls.length; i += 4) {	// hooguit 4 fetches tegelijk
		const batch = urls.slice(i, i + 4);
		await Promise.allSettled(batch.map(url => fetchUrl(url, done)));
	}
}

function resolveFromData(query, urls) {
	const q = query.trim().toLowerCase();
	if (!q) return urls[0];
	for (const url of urls) {
		const d = data[url];
		if (d && d.name.toLowerCase().includes(q)) return url;
	}
	return urls[0];
}

async function resolveQuery(query, urls, done) {
	const key = query.trim();
	const have = resolved.get(key);
	if (have && urls.includes(have)) return have;
	if (!key) {
		resolved.set(key, urls[0]);
		return urls[0];
	}
	const q = key.toLowerCase(), qn = norm(key);
	// eerst de URL waarvan de hostnaam al bij de gezochte naam past
	const likely = urls.filter(url => qn && norm(hostOf(url)).includes(qn));
	const order = likely.concat(urls.filter(url => !likely.includes(url)));
	for (const url of order) {
		const d = await fetchUrl(url, done);
		if (d && d.name.toLowerCase().includes(q)) {
			resolved.set(key, url);
			return url;
		}
	}
	resolved.set(key, urls[0]);
	return urls[0];
}

async function refreshOnce() {
	const urls = parseUrls();
	if (!urls.length) return;
	const done = new Set();
	if (screenOpen) {
		await fetchUrls(urls, done);
		for (const query of cardQueries) {
			const key = query.trim();
			const have = resolved.get(key);
			if (!have || !urls.includes(have))
				resolved.set(key, resolveFromData(key, urls));
		}
	} else {
		if (!cardQueries.size) return;
		const needed = [];
		for (const query of cardQueries) {
			const url = await resolveQuery(query, urls, done);
			if (url) needed.push(url);
		}
		await fetchUrls(Array.from(new Set(needed)), done);
	}
	if (done.size) {
		nextRefreshAt = Date.now() + refreshMs();
		redrawAndSnapshot();
	}
}

function refresh() {
	if (refreshing) {
		refreshAgain = true;
		return;
	}
	refreshing = true;
	(async () => {
		try {
			do {
				refreshAgain = false;
				await refreshOnce();
			} while (refreshAgain);
		} finally {
			refreshing = false;
			armRefresh();
		}
	})();
}

function redrawAndSnapshot() {
	const token = ++snapshotToken;
	snapshotQueries = new Set();
	retoon.update();
	setTimeout(() => {
		if (token !== snapshotToken) return;
		const next = snapshotQueries || new Set();
		snapshotQueries = null;
		const same = next.size === cardQueries.size && Array.from(next).every(q => cardQueries.has(q));
		if (!same) {
			cardQueries = next;
			refresh();
		}
	}, 0);
}

function spaceForQuery(query) {
	const url = resolved.get((query || "").trim());
	return url ? data[url] : null;
}

function statusColor(open) {
	return open === null ? "muted" : open ? "ok" : "bad";
}

function drawTile(el, card) {
	const query = (card && card.settings && card.settings.space) || "";
	const key = query.trim();
	if (snapshotQueries) snapshotQueries.add(key);
	if (!cardQueries.has(key)) {
		cardQueries.add(key);
		refresh();
	}
	const urls = parseUrls();
	if (!urls.length) {
		el.text(NO_URLS, { align: "center", color: "bad" });
		return;
	}
	const sp = spaceForQuery(key);
	if (!sp) {
		el.text("Laden…", { align: "center", color: "muted" });
		return;
	}
	const color = statusColor(sp.open);
	el.icon(sp.open === null ? "mdi:help-circle-outline" : sp.open ? "mdi:lock-open-variant" : "mdi:lock",
		{ x: 0, y: 0, size: "mid", color });
	el.text(sp.name, { x: 46, y: 6, color: "muted" });
	if (sp.since)
		el.text("sinds " + formatSince(sp.since), { x: 0, y: -38, align: "bottom-left", font: "small", color: "muted" });
	el.text(sp.open === null ? "Onbekend" : sp.open ? "Open" : "Gesloten",
		{ x: 0, y: 0, align: "bottom-left", font: "mid", color });
}

function drawScreen(el) {
	const now = Date.now();
	screenOpen = true;
	lastScreenDraw = now;
	refresh();
	const urls = parseUrls();
	if (!urls.length) {
		el.text(NO_URLS, { align: "center", color: "bad" });
		return;
	}
	const spaces = urls.map(url => data[url]);
	if (spaces.some(sp => !sp)) {
		el.text("Laden…", { align: "center", color: "muted" });
		return;
	}
	const w = el.width, rowH = Math.max(40, el.height / spaces.length);
	spaces.forEach((sp, i) => {
		const row = el.box({ x: 0, y: i * rowH, w, h: rowH });
		const color = statusColor(sp.open), textY = rowH / 2 - 19;
		row.icon(sp.open === null ? "mdi:help-circle-outline" : sp.open ? "mdi:lock-open-variant" : "mdi:lock",
			{ align: "left-mid", size: "mid", color });
		row.text(sp.name, { x: 42, y: textY, color: "text" });
		row.text(sp.open === null ? "?" : sp.open ? "Open" : "Gesloten",
			{ x: 0, y: textY, w, textAlign: "right", color });
		if (sp.since)
			row.text("sinds " + formatSince(sp.since), { x: 42, y: rowH / 2 + 2, font: "small", color: "muted" });
	});
}

retoon.tile(drawTile);
retoon.screen(drawScreen);
retoon.onSettings(() => {
	resolved.clear();
	nextRefreshAt = Date.now() + refreshMs();
	armRefresh();
	redrawAndSnapshot();
	refresh();
});
setInterval(() => {
	if (!screenOpen) return;
	if (Date.now() - lastScreenDraw > TICK_MS + 5000) {
		screenOpen = false;
	} else {
		redrawAndSnapshot();
	}
}, TICK_MS);
nextRefreshAt = Date.now() + refreshMs();
armRefresh();
refresh();
