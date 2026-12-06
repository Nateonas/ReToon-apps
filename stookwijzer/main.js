// Stookwijzer: het stookadvies van het RIVM (atlasleefomgeving.nl/stookwijzer)
// voor de ingestelde postcode. De kaart toont een houtvuurtje in de kleur van
// het advies dat nu geldt; het volle scherm geeft uitleg, het gebied, hoe lang
// het advies geldt en de komende tijdsblokken van zes uur.
// De postcode wordt via de PDOK Locatieserver omgezet naar RD-coordinaten.

const S = () => retoon.settings;

const RIVM = "https://data.rivm.nl/geo/alo/wms";
const LAYER = "stookwijzer_v2";
const KEY = "82b124ad-834d-4c10-8bd0-ee730d5c1cc8";	// openbare sleutel van de Stookwijzer-kaart
const PDOK = "https://api.pdok.nl/bzk/locatieserver/search/v3_1/free";
const H = 3600 * 1000;

let geo = null;		// { x, y, postcode, place, gemeente } van de ingestelde postcode
let geoFor = "";	// voor welke postcode geo geldt
let data = null;	// laatste goede antwoord van de Stookwijzer
let error = "";		// waarom het laatste ophalen mislukte

// ---- tijd: alles als "wandklok"-milliseconden in Nederlandse tijd ----------
// (de Toon kan op UTC staan; de Stookwijzer geeft zijn tijden in NL-tijd)

function lastSunday(y, m) {		// laatste zondag van maand m, 01:00 UTC
	const d = new Date(Date.UTC(y, m + 1, 0));
	return Date.UTC(y, m, d.getUTCDate() - d.getUTCDay(), 1);
}
function nlNow() {
	const ms = Date.now();
	const y = new Date(ms).getUTCFullYear();
	const summer = ms >= lastSunday(y, 2) && ms < lastSunday(y, 9);
	return ms + (summer ? 2 : 1) * H;
}
function parseRuntime(s) {	// "05-12-2026 10:00"
	const m = /^(\d+)-(\d+)-(\d+)\s+(\d+):(\d+)/.exec(s || "");
	return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]) : NaN;
}
const pad = n => (n < 10 ? "0" : "") + n;
const hhmm = t => { const d = new Date(t); return pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()); };
const DAYS = ["zo", "ma", "di", "wo", "do", "vr", "za"];
const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
function dayName(t) {
	const day = x => Math.floor(x / (24 * H));
	const diff = day(t) - day(nlNow());
	if (diff === 0) return "vandaag";
	if (diff === 1) return "morgen";
	if (diff === -1) return "gisteren";
	const d = new Date(t);
	return DAYS[d.getUTCDay()] + " " + d.getUTCDate() + " " + MONTHS[d.getUTCMonth()];
}
function span(b) {
	const end = b.end;
	return dayName(b.start) + " " + hhmm(b.start) + " - " +
		(dayName(end) === dayName(b.start) ? "" : dayName(end) + " ") + hhmm(end);
}

// ---- advies ------------------------------------------------------------------

const CODES = {
	2: { name: "Code rood", short: "Stook geen hout", hex: "#e53935", dark: "#4a1313" },
	1: { name: "Code oranje", short: "Liever geen hout stoken", hex: "#fb8c00", dark: "#4a2c0c" },
	0: { name: "Code geel", short: "Stoken geeft overlast", hex: "#fdd835", dark: "" },
};
function info(code) {
	const c = CODES[code];
	if (!c) return { name: "Onbekend", short: "Geen advies", hex: "#9e9e9e", dark: "" };
	if (code === 0 && S().yellowColor !== "yellow") return Object.assign({}, c, { hex: "#43a047", short: "Geen stookwaarschuwing" });
	return c;
}

// het tijdsblok dat nu geldt, of null als de gegevens verouderd zijn
function current() {
	if (!data) return null;
	const now = nlNow();
	let cur = null;
	for (const b of data.blocks) if (b.start <= now && now < b.end) cur = b;
	if (!cur && now < data.blocks[0].start) cur = data.blocks[0];
	return cur;
}
function nextDifferent(cur) {
	const i = data.blocks.indexOf(cur);
	for (let j = i + 1; j < data.blocks.length; j++)
		if (data.blocks[j].code !== cur.code) return data.blocks[j];
	return null;
}
function lkiLabel(l) {
	if (!isFinite(l)) return "-";
	if (l <= 3) return "goed";
	if (l <= 6) return "matig";
	if (l <= 8) return "onvoldoende";
	if (l <= 10) return "slecht";
	return "zeer slecht";
}
function explain(b) {
	const bft = data.bft, lki = data.lki;
	if (b.code === 2 && isFinite(bft) && bft <= 2)
		return "Er staat weinig wind (windkracht " + bft + "). Bij windkracht 2 of minder blijft houtrook tussen de huizen hangen en geeft de Stookwijzer altijd code rood: stook geen hout.";
	if (b.code === 2)
		return "Er waait genoeg wind, maar de lucht is al vervuild (luchtkwaliteitsindex " + lki + ", " + lkiLabel(lki) + "). Extra houtrook is dan schadelijk: stook geen hout.";
	if (b.code === 1)
		return "Er waait genoeg wind, maar er zit al veel fijnstof in de lucht (luchtkwaliteitsindex " + lki + ", " + lkiLabel(lki) + "). Het is beter geen hout te stoken.";
	if (b.code === 0)
		return "Er geldt geen advies om niet te stoken. Let wel: stoken geeft altijd overlast en luchtverontreiniging voor je buren; een code groen kent de Stookwijzer daarom niet.";
	return "De Stookwijzer gaf geen advies voor dit tijdsblok.";
}

// ---- ophalen -----------------------------------------------------------------

function cleanPostcode() {
	return String(S().postcode || "").toUpperCase().replace(/\s+/g, "");
}

async function geocode(pc) {
	const q = /^\d{4}[A-Z]{2}$/.test(pc) ? "postcode:" + pc : "postcode:" + pc + "*";
	const r = await retoon.fetch(PDOK + "?fq=type:postcode&rows=1&fl=centroide_rd,woonplaatsnaam,gemeentenaam,postcode&q=" +
		encodeURIComponent(q), { timeout: 20 });
	if (r.status !== 200) throw new Error("PDOK HTTP " + r.status);
	const doc = JSON.parse(r.text).response.docs[0];
	const m = doc && /POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/.exec(doc.centroide_rd);
	if (!m) throw new Error("postcode " + pc + " niet gevonden");
	return { x: +m[1], y: +m[2], postcode: doc.postcode, place: doc.woonplaatsnaam, gemeente: doc.gemeentenaam };
}

async function load() {
	const pc = cleanPostcode();
	if (!/^\d{4}([A-Z]{2})?$/.test(pc)) {
		geo = null; data = null;
		error = pc ? "Postcode '" + S().postcode + "' klopt niet (bijv. 3881AA)" : "Vul je postcode in onder Apps in de webinterface";
		retoon.update();
		return;
	}
	try {
		if (!geo || geoFor !== pc) {
			geo = await geocode(pc);
			geoFor = pc;
			data = null;
		}
		const bbox = [geo.x, geo.y, geo.x + 10, geo.y + 10].map(v => v.toFixed(1)).join(",");
		const url = RIVM + "?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&FORMAT=image/png&TRANSPARENT=true" +
			"&QUERY_LAYERS=" + LAYER + "&LAYERS=" + LAYER + "&servicekey=" + KEY +
			"&STYLES=&BUFFER=1&EXCEPTIONS=INIMAGE&info_format=application/json&feature_count=1" +
			"&I=139&J=222&WIDTH=256&HEIGHT=256&CRS=EPSG:28992&BBOX=" + bbox;
		const r = await retoon.fetch(url, { timeout: 30 });
		if (r.status !== 200) throw new Error("RIVM HTTP " + r.status);
		const f = JSON.parse(r.text).features;
		if (!f || !f.length) throw new Error("geen Stookwijzer-gebied op deze plek");
		const p = f[0].properties;
		const rt = parseRuntime(p.model_runtime);
		if (!isFinite(rt)) throw new Error("onbekende tijd " + p.model_runtime);
		const blocks = [0, 6, 12, 18].map(o => ({
			start: rt + o * H,
			end: rt + (o + 6) * H,
			code: p["advies_" + o] === undefined || p["advies_" + o] === null ? -1 : +p["advies_" + o],
			final: p["definitief_" + o] === true || p["definitief_" + o] === "True" || p["definitief_" + o] === "true",
		}));
		data = { pc4: p.pc4, blocks, wind: +p.wind, bft: +p.wind_bft, lki: +p.lki, fetched: nlNow() };
		error = "";
	} catch (e) {
		error = "Stookwijzer niet bereikbaar: " + e.message;
		retoon.log(error);
	}
	retoon.update();
}

// ---- tekenen -----------------------------------------------------------------

function fire(el, cx, cy, r, col) {
	el.circle({ x: cx, y: cy, r, bg: col, opacity: 0.22 });
	el.icon("mdi:campfire", { x: cx - 24, y: cy - 24, size: "big", color: col });
}

function area() {
	const pc4 = (data && data.pc4) || (geo && geo.postcode.slice(0, 4)) || "";
	return pc4 + (geo && geo.place ? " " + geo.place : "");
}

function drawTile(el) {
	const cur = current();
	const c = cur ? info(cur.code) : null;
	el.set({ bg: c && S().cardBg && c.dark ? c.dark : "card" });
	const w = el.width, h = el.height;
	const col = c ? c.hex : "#9e9e9e";
	const r = Math.max(26, Math.min(h / 2, 44) - 2);

	if (w < 230 || h < 80) {		// klein: alleen het vuurtje
		fire(el, w / 2, h / 2, r, col);
		return;
	}
	fire(el, r, h / 2, r, col);
	const x = 2 * r + 16, tw = w - x;
	if (!cur) {
		const msg = error || (data ? "Advies verouderd, wordt opgehaald..." : "Laden...");
		el.text(msg, { x, y: h / 2 - 26, w: tw, h: 52, font: "small", color: error ? "bad" : "muted" });
		return;
	}
	const nxt = nextDifferent(cur);
	const lines = [
		[c.name, { font: "head", color: col }, 28],
		[c.short, { w: tw, h: 24 }, 24],
		[nxt ? "tot " + hhmm(cur.end) + ", daarna " + info(nxt.code).name.replace("Code ", "")
			: "tot zeker " + hhmm(data.blocks[3].end), { font: "small", color: "muted" }, 22],
		[area() + (error ? "  (oude gegevens)" : ""), { w: tw, h: 20, font: "small", color: error ? "warn" : "muted" }, 20],
	];
	// laat van onderaf regels weg die niet passen, maar houd code en advies
	while (lines.length > 2 && lines.reduce((t, l) => t + l[2], 0) > h) lines.splice(lines.length === 4 ? 2 : lines.length - 1, 1);
	let y = Math.max(0, (h - lines.reduce((t, l) => t + l[2], 0)) / 2);
	for (const [text, opts, lh] of lines) {
		el.text(text, Object.assign({ x, y }, opts));
		y += lh;
	}
}

function drawScreen(el) {
	el.set({ bg: "background" });
	const W = el.width, Hh = el.height;
	const cur = current();
	if (!cur) {
		el.text(error || "Laden...", { align: "center", color: error ? "bad" : "muted" });
		return;
	}
	const c = info(cur.code);

	// kop: vuurtje, code en advies
	fire(el, 50, 50, 46, c.hex);
	el.text(c.name, { x: 115, y: 4, font: "mid", color: c.hex });
	el.text(c.short, { x: 115, y: 50, font: "head" });

	// gebied, geldigheid, uitleg
	const lx = 0, vx = 150, vw = W - vx;
	let y = 112;
	const row = (label, value, hh) => {
		el.text(label, { x: lx, y, color: "muted" });
		el.text(value, { x: vx, y, w: vw, h: hh || 26 });
		y += (hh || 26) + 8;
	};
	const g = geo ? (geo.place === geo.gemeente ? geo.place : geo.place + ", gemeente " + geo.gemeente) : "";
	row("Gebied", "Postcodegebied " + (data.pc4 || "-") + (g ? " (" + g + ")" : "") + " - advies voor dit hele postcodegebied");
	row("Geldig", span(cur) + (cur.final ? "  (definitief)" : "  (verwachting, kan nog wijzigen)"));
	row("Waarom", explain(cur), 54);
	row("Weer", "Windkracht " + (isFinite(data.bft) ? data.bft : "-") + " Bft (" +
		(isFinite(data.wind) ? data.wind.toFixed(1).replace(".", ",") : "-") + " m/s) - luchtkwaliteitsindex " +
		(isFinite(data.lki) ? data.lki : "-") + " (" + lkiLabel(data.lki) + ")");

	// de vier tijdsblokken
	const bh = 118, by = Hh - bh - 30, gap = 12, bw = (W - 3 * gap) / 4;
	data.blocks.forEach((b, i) => {
		const bi = info(b.code), bx = i * (bw + gap);
		const box = el.box({ x: bx, y: by, w: bw, h: bh, bg: "card", radius: 10,
			border: b === cur ? 3 : 0, borderColor: bi.hex });
		box.text(dayName(b.start), { x: 10, y: 6, font: "small", color: "muted" });
		box.text(hhmm(b.start) + " - " + hhmm(b.end), { x: 10, y: 26, font: "head" });
		box.icon("mdi:campfire", { x: 10, y: 60, size: "mid", color: bi.hex });
		box.text(bi.name.replace("Code ", ""), { x: 50, y: 58, color: bi.hex });
		box.text(b.final ? "definitief" : "verwachting", { x: 50, y: 82, font: "small", color: "muted" });
	});

	el.text("Bron: RIVM Stookwijzer, opgehaald " + hhmm(data.fetched) +
		(error ? " - laatste poging mislukt" : "") +
		". Sommige gemeenten verbieden stoken bij code oranje of rood.",
		{ x: 0, y: Hh - 22, w: W, h: 22, font: "small", color: error ? "warn" : "muted" });
}

retoon.tile(drawTile);
retoon.screen(drawScreen);
retoon.onSettings(() => { retoon.update(); load(); });
load();
setInterval(load, 20 * 60 * 1000);
// een nieuw tijdsblok begint ook zonder nieuwe gegevens: elke minuut hertekenen
// als het blok net gewisseld is
let shown = null;
setInterval(() => { const c = current(); if (c !== shown) { shown = c; retoon.update(); } }, 60 * 1000);
