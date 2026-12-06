// NL-Alert: elke minuut de recente NL-Alerts ophalen en een melding die nu
// geldt en waarvan het gebied de ingestelde locatie bevat, eenmalig tonen als
// pop-up met het alarmgeluid (nl-alert.wav in deze map, app-niveau 17).
// Werkt zonder kaart op een pagina: de app draait zodra hij is geinstalleerd.
//
// Bron: public-warning.app, een openbare kopie van de uitgezonden NL-Alerts:
// { data: [{ id, message, start_at, stop_at, area: ["lat,lon lat,lon ...", ...] }] }
// De tekst is Nederlands, "***", dan Engels.

const S = () => retoon.settings;
const URL = "https://api.public-warning.app/api/v1/providers/nl-alert/alerts";
const EVERY = 60 * 1000;

let alerts = [];	// de laatste lijst, nieuwste eerst
let here = [];		// meldingen die nu gelden voor de locatie
let checked = 0;	// laatste goede ophaling (ms)
let error = "";
const shown = new Set();	// al getoonde ids (tot een herstart)

// ---- locatie -------------------------------------------------------------------

// de plek gekozen op de kaart (instelling "location"), anders de
// thuislocatie van Home Assistant (zone.home)
function location() {
	const c = S().location;
	if (c && typeof c === "object" && isFinite(c.lat) && isFinite(c.lon))
		return { lat: +c.lat, lon: +c.lon, name: c.source === "browser" ? "locatie van het apparaat" : "gekozen plek" };
	const st = retoon.state("zone.home");
	const a = st && st.attributes;
	if (!a || !isFinite(a.latitude) || !isFinite(a.longitude)) return null;
	if (a.latitude === 0 && a.longitude === 0) return null;
	return { lat: +a.latitude, lon: +a.longitude, name: "thuislocatie van Home Assistant" };
}

// is het punt binnen de ring "lat,lon lat,lon ..."?
function inArea(ring, lat, lon) {
	const p = ring.trim().split(/\s+/).map(s => s.split(",").map(Number)).filter(q => q.length === 2 && isFinite(q[0]) && isFinite(q[1]));
	let inside = false;
	for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
		const [ai, oi] = p[i], [aj, oj] = p[j];
		if ((oi > lon) !== (oj > lon) && lat < ai + (lon - oi) * (aj - ai) / (oj - oi)) inside = !inside;
	}
	return inside;
}

function isHere(a, loc) {
	return !!loc && Array.isArray(a.area) && a.area.some(r => typeof r === "string" && inArea(r, loc.lat, loc.lon));
}

function active(a, now) {
	const start = Date.parse(a.start_at), stop = a.stop_at ? Date.parse(a.stop_at) : start + 2 * 3600 * 1000;
	return isFinite(start) && now >= start - 60 * 1000 && now < stop;
}

// het Nederlandse of Engelse deel, zonder de "/ /" eromheen
function text(msg, lang) {
	const parts = String(msg || "").split("***");
	const t = (lang === "en" && parts.length > 1 ? parts[1] : parts[0]).replace(/\s+/g, " ");
	return t.replace(/^[\s\/]+|[\s\/]+$/g, "");
}

// ---- ophalen en melden -----------------------------------------------------------

function alarm(a, test) {
	retoon.notify({
		title: test ? "NL-Alert (test)" : "NL-Alert",
		message: test ? "Dit is een test van de NL-Alert-app. Een echte NL-Alert voor jouw locatie verschijnt zo, met dit geluid."
			: text(a.message, S().language),
		level: "alert", icon: "mdi:alert-octagon", style: "popup", tag: "nlalert",
		sound: S().sound === false ? "none" : "nl-alert",
		// de luidspreker van de Toon 1 is veel harder dan de zoemer van de Toon 2
		volume: retoon.model === "toon1" ? 45 : 100,
		wake: true,
	});
}

async function load() {
	try {
		const r = await retoon.fetch(URL, { timeout: 20 });
		if (r.status !== 200) throw new Error("NL-Alert gaf status " + r.status);
		const d = JSON.parse(r.text);
		if (!Array.isArray(d.data)) throw new Error("NL-Alert gaf een onverwacht antwoord");
		alerts = d.data.filter(a => a && typeof a.id === "string")
			.sort((x, y) => Date.parse(y.start_at) - Date.parse(x.start_at));
		checked = Date.now();
		error = "";
	} catch (e) {
		error = e && e.message ? e.message : "NL-Alert niet bereikbaar";
		retoon.log(error);
	}
	check();
}

function check() {
	const loc = location(), now = Date.now();
	here = loc ? alerts.filter(a => active(a, now) && isHere(a, loc)) : [];
	for (const a of here.slice().reverse()) {	// oudste eerst, de nieuwste blijft staan
		if (shown.has(a.id)) continue;
		shown.add(a.id);
		retoon.log("NL-Alert " + a.id + " voor " + loc.name);
		alarm(a);
	}
	retoon.update();
}

// ---- tekenen -----------------------------------------------------------------------

const RED = "#e53935";
const pad = n => (n < 10 ? "0" : "") + n;
const hhmm = t => { const d = new Date(t); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const when = t => { const d = new Date(t); return d.getDate() + " " + MONTHS[d.getMonth()] + " " + hhmm(t); };

function status() {
	const loc = location();
	if (here.length) return { icon: "mdi:alert-octagon", color: RED, head: "NL-Alert", line: text(here[0].message, S().language) };
	if (!loc) return { icon: "mdi:map-marker-question", color: "warn", head: "Geen locatie",
		line: "Kies onder Apps een plek op de kaart, of geef Home Assistant een thuislocatie." };
	if (error && !checked) return { icon: "mdi:cloud-alert", color: "warn", head: "NL-Alert", line: error };
	return { icon: "mdi:shield-check", color: "ok", head: "Geen NL-Alert",
		line: checked ? "Gecontroleerd om " + hhmm(checked) + (error ? " (laatste poging mislukt)" : "") : "Bezig met controleren..." };
}

function drawTile(el) {
	const s = status(), w = el.width, h = el.height;
	el.set({ bg: here.length ? "#4a1313" : "card" });
	const r = Math.max(22, Math.min(h / 2, 40) - 2);
	el.circle({ x: r, y: h / 2, r, bg: s.color, opacity: 0.22 });
	el.icon(s.icon, { x: r - 24, y: h / 2 - 24, size: "big", color: s.color });
	if (w < 200 || h < 70) return;
	const x = 2 * r + 14, tw = w - x;
	el.text(s.head, { x, y: Math.max(0, h / 2 - 40), font: "head", color: here.length ? RED : "text" });
	el.text(s.line, { x, y: Math.max(28, h / 2 - 10), w: tw, h: Math.max(24, h - Math.max(28, h / 2 - 10) - 4), font: "small", color: "muted" });
}

function drawScreen(el) {
	el.set({ bg: "background" });
	const W = el.width, H = el.height, s = status(), loc = location();
	el.circle({ x: 40, y: 40, r: 38, bg: s.color, opacity: 0.22 });
	el.icon(s.icon, { x: 16, y: 16, size: "big", color: s.color });
	el.text(s.head, { x: 96, y: 4, font: "mid", color: here.length ? RED : "text" });
	el.text(loc ? "Locatie: " + loc.name : "Geen locatie", { x: 96, y: 50, color: "muted" });

	let y = 100;
	if (here.length) {
		el.text(text(here[0].message, S().language), { x: 0, y, w: W, h: 110 });
		y += 120;
	}
	el.text("Recente NL-Alerts in Nederland", { x: 0, y, font: "head" });
	y += 34;
	const rowH = 40, rows = Math.max(1, Math.floor((H - y - 60) / rowH));
	for (const a of alerts.slice(0, rows)) {
		const mine = isHere(a, loc), now = active(a, Date.now());
		el.text(when(a.start_at), { x: 0, y, w: 130, font: "small", color: mine ? RED : "muted" });
		el.text((mine ? "Hier: " : "") + (now ? "(geldt nu) " : "") + text(a.message, "nl"),
			{ x: 135, y, w: W - 135, h: rowH - 4, font: "small", color: mine ? RED : "text" });
		y += rowH;
	}
	if (!alerts.length) el.text(error || "Laden...", { x: 0, y, color: error ? "bad" : "muted" });

	el.button("Testmelding", { x: W - 200, y: H - 50, w: 200, h: 46 }, () => alarm(null, true));
	el.text("Bron: public-warning.app (openbare kopie van NL-Alert)" + (checked ? ", opgehaald " + hhmm(checked) : ""),
		{ x: 0, y: H - 36, w: W - 220, h: 30, font: "small", color: error ? "warn" : "muted" });
}

function watchLocation() {
	retoon.watch(["zone.home"], () => check());
}

retoon.tile(drawTile);
retoon.screen(drawScreen);
retoon.onSettings(() => { watchLocation(); check(); });
watchLocation();
load();
setInterval(load, EVERY);
