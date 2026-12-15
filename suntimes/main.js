// SunTimes voor ReToon: zonsopgang en zonsondergang, groot en gecentreerd op
// de kaart. Het detailscherm toont een wereldkaart met de dag- en nachtzone,
// met een stipje bij de eigen woonplaats. De tijden worden lokaal berekend
// (NOAA-benadering), de kaart komt van de World Sunlight Map van die.net,
// die hem elke halve uur opnieuw genereert (https://www.die.net/earth/).

const S = () => retoon.settings;

const RAD = Math.PI / 180;

// ---- zon: opgang en ondergang -------------------------------------------------
// De "sunrise equation" (NOAA/Meeus-benadering), nauwkeurig tot ongeveer een
// minuut. Een juliaanse datum wordt milliseconden via 2440587.5 = 1-1-1970.

// { rise, set } in milliseconden; polar: "day" als de zon niet ondergaat,
// "night" als zij niet opkomt (rise en set zijn dan allebei null)
function sunTimes(date, lat, lon) {
	lat = Math.max(-89.9, Math.min(89.9, lat));
	// juliaanse datum van de lokale middag; het omlooptik (cycle) waarvan de
	// zonnewende bij deze dag hoort, met de lengtegraad erin (oost positief)
	const jd = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12).getTime() / 86400000 + 2440587.5;
	const n = Math.round(jd - 2451545.0 + 0.0009);
	// oost van Greenwich valt de zonnewende eerder in UTC, vandaar het minteken
	const jStar = n - lon / 360;
	// middelpuntshoek, correctie en ecliptische lengte van de zon
	const M = (357.5291 + 0.98560028 * jStar) % 360 * RAD;
	const C = (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) * RAD;
	const lambda = M + C + (102.9372 + 180) * RAD;
	const transitJD = 2451545.0 + jStar + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * lambda);
	// declinatie; cosW onder -1: middernachtzon, boven 1: polarnacht
	const decl = Math.asin(Math.sin(lambda) * Math.sin(23.4397 * RAD));
	const cosW = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * Math.sin(decl)) /
		(Math.cos(lat * RAD) * Math.cos(decl));
	if (cosW > 1) return { rise: null, set: null, polar: "night" };
	if (cosW < -1) return { rise: null, set: null, polar: "day" };
	const half = Math.acos(cosW) / RAD / 360;	// halve daglichtdag, in dagen
	const toMs = j => Math.round((j - 2440587.5) * 86400000);
	return { rise: toMs(transitJD - half), set: toMs(transitJD + half), polar: null };
}

// "8:40" zoals op de oude Toon: geen nul voor het uur
function hhmm(ms) {
	const d = new Date(ms);
	return d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2);
}

// "Dagduur: 7u34m", of wat er aan de hand is op hoge breedtegraden
function dagTekst(r) {
	if (r.polar === "day") return "Dagduur: 24u of langer";
	if (r.polar === "night") return "Dagduur: 0u";
	const min = Math.round((r.set - r.rise) / 60000);
	return "Dagduur: " + Math.floor(min / 60) + "u" + ("0" + min % 60).slice(-2) + "m";
}

// ---- locatie ------------------------------------------------------------------
// Zoals bij Regenradar: de ingevulde locatie (plaats, adres of postcode) via
// PDOK of Open-Meteo, anders de coördinaten, anders zone Thuis uit Home Assistant.
let place = null;		// { lat, lon, name }: de gevonden locatie
let placeError = "";
let geocodedFor = "";	// de query waar place bij hoort

async function geocode(q) {
	// PDOK Locatieserver (Kadaster): Nederlandse plaatsen, adressen, postcodes
	try {
		const r = await retoon.fetch("https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?rows=1" +
			"&fl=weergavenaam,centroide_ll&q=" + encodeURIComponent(q), { timeout: 15 });
		if (r.status === 200) {
			const doc = JSON.parse(r.text).response.docs[0];
			const m = doc && /POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/.exec(doc.centroide_ll);
			if (m) return { lat: +m[2], lon: +m[1], name: doc.weergavenaam };
		}
	} catch (e) { retoon.log("PDOK: " + e.message); }
	// Open-Meteo: plaatsnamen, ook in België
	try {
		const r = await retoon.fetch("https://geocoding-api.open-meteo.com/v1/search?count=1&language=nl&name=" +
			encodeURIComponent(q), { timeout: 15 });
		if (r.status === 200) {
			const g = (JSON.parse(r.text).results || [])[0];
			if (g) return { lat: g.latitude, lon: g.longitude, name: g.name + (g.admin1 ? ", " + g.admin1 : "") };
		}
	} catch (e) { retoon.log("Open-Meteo: " + e.message); }
	return null;
}

async function findPlace() {
	const s = S();
	const q = String(s.location || "").trim();
	if (q) {
		if (!place || geocodedFor !== q) {
			const g = await geocode(q);
			if (!g) {
				place = null;
				placeError = "Locatie \"" + q + "\" niet gevonden; controleer de spelling onder Apps";
				return;
			}
			place = g;
			geocodedFor = q;
		}
		placeError = "";
		return;
	}
	if (+s.latitude && +s.longitude) {
		place = { lat: +s.latitude, lon: +s.longitude, name: "" };
		placeError = "";
		return;
	}
	const a = (retoon.state("zone.home") || {}).attributes;
	if (a && isFinite(+a.latitude) && isFinite(+a.longitude) && +a.latitude && +a.longitude) {
		place = { lat: +a.latitude, lon: +a.longitude, name: "" };
		placeError = "";
		return;
	}
	place = null;
	placeError = "Vul een locatie in onder Apps, of geef Thuis een locatie in Home Assistant";
}

// Eén opzoeking tegelijk: komt er een aanroep binnen terwijl er al een loopt
// (start, gewijzigde instelling, zone Thuis), dan volgt er daarna één nieuwe
// in plaats van een tweede, parallelle opzoeking.
let loading = false, again = false;

function load() {
	if (loading) { again = true; return; }
	loading = true;
	findPlace().catch(e => retoon.log("locatie: " + e.message)).then(() => {
		loading = false;
		retoon.update();
		if (again) { again = false; load(); }
	});
}

// ---- wereldkaart ---------------------------------------------------------------
// De kaart van die.net is mercator, 1600 × 887 px (verhouding 0,554): horizontaal
// gelijkmatig over de lengtegraden, verticaal volgens de mercatorprojectie tot
// ongeveer 70° noorder- en zuiderbreedte.
const MAP_URL = "https://static.die.net/earth/mercator/1024.jpg";
const MAP_ASPECT = 887 / 1600;

// De server ververst de kaart elk half uur; de URL verandert daarom pas enkele
// minuten ná het halve uur (op :03 en :33), zodat die.net niet precies op het
// halve uur door alle apps wordt geraakt. De Toon bewaart een afbeelding per
// URL en grootte, dus een onveranderde URL kost geen nieuwe ophaling.
function mapUrl() {
	return MAP_URL + "?suntimes=" + Math.floor((Date.now() - 3 * 60 * 1000) / 1800000);
}

// punt op de kaart voor een breedte/lengtegraad, in het vak { x, y, w, h }
function mapPoint(lat, lon, x, y, w, h) {
	const yMax = Math.PI * MAP_ASPECT;	// mercatorwaarde op de boven- en onderrand
	const vy = Math.log(Math.tan(Math.PI / 4 + Math.max(-69, Math.min(69, lat)) * RAD / 2));
	return {
		x: x + (lon + 180) / 360 * w,
		y: y + (yMax - vy) / (2 * yMax) * h,
	};
}

// ---- tekenen --------------------------------------------------------------------
function drawTile(el) {
	if (!place) {
		el.text(placeError ? "Locatie niet gevonden" : "Bezig met laden…",
			{ x: 12, y: el.height / 2 - 12, w: el.width - 24, textAlign: "center", font: "body", color: "muted" });
		return;
	}
	const r = sunTimes(new Date(), place.lat, place.lon);
	const op = r.rise == null ? "–" : hhmm(r.rise), setTxt = r.set == null ? "–" : hhmm(r.set);
	// één regelhoogte: de tijden naast elkaar, met het vaste tekstje eronder;
	// anders onder elkaar, met het grootste lettertype dat past
	if (el.height < 100) {
		const tf = el.height < 60 ? "head" : "mid";
		const th = el.height < 60 ? 26 : 40;
		const y0 = Math.max(0, Math.round((el.height - th - 20) / 2));
		el.text(op + " – " + setTxt,
			{ x: 0, y: y0, w: el.width, textAlign: "center", font: tf, color: "text" });
		el.text("Zon op / onder",
			{ x: 0, y: y0 + th, w: el.width, textAlign: "center", font: "small", color: "muted" });
		return;
	}
	// de tijden schalen mee met de kaart: een grotere kaart, grotere cijfers
	const big = el.height >= 198, mid = el.height >= 100;
	const tf = big ? "big" : mid ? "mid" : "head";
	const th = big ? 86 : 40;	// hoogte van één tijdblok
	const lh = big ? 26 : 20;	// hoogte van de vaste regel ertussen
	// bij een flinke kaart staat de dagduur eronder, zodat de ruimte gevuld is
	const dag = el.height >= 2 * th + lh + 34;
	const extra = dag ? 26 : 0;
	const y0 = Math.max(0, Math.round((el.height - (2 * th + lh + extra)) / 2));
	el.text(op, { x: 0, y: y0, w: el.width, textAlign: "center", font: tf, color: "text" });
	el.text("Zon op / onder",
		{ x: 0, y: y0 + th + 1, w: el.width, textAlign: "center", font: big ? "body" : "small", color: "muted" });
	el.text(setTxt, { x: 0, y: y0 + th + lh + 1, w: el.width, textAlign: "center", font: tf, color: "text" });
	if (dag) el.text(dagTekst(r),
		{ x: 0, y: y0 + 2 * th + lh + 3, w: el.width, textAlign: "center", font: "small", color: "muted" });
}

function drawScreen(el) {
	if (!place) {
		el.text(placeError || "Bezig met laden…",
			{ x: 24, y: 120, w: el.width - 48, textAlign: "center", font: "body", color: "muted" });
		return;
	}
	const r = sunTimes(new Date(), place.lat, place.lon);
	// de kaart in eigen verhouding, met boven en onder een marge; de appnaam en
	// de Sluiten-knop tekent ReToon zelf boven het tekenvlak
	const top = 8, onder = 56;
	const availH = el.height - top - onder;
	let mw = el.width - 24, mh = mw * MAP_ASPECT;
	if (mh > availH) { mh = availH; mw = mh / MAP_ASPECT; }
	mw = Math.round(mw); mh = Math.round(mh);
	const mx = Math.round((el.width - mw) / 2), my = top + Math.round((availH - mh) / 2);
	el.image({ url: mapUrl(), x: mx, y: my, w: mw, h: mh });
	// de woonplaats: wit stipje met een rand in de accentkleur
	const p = mapPoint(place.lat, place.lon, mx, my, mw, mh);
	el.box({ x: p.x - 5, y: p.y - 5, w: 10, h: 10, bg: "background", radius: 5 });
	el.box({ x: p.x - 3, y: p.y - 3, w: 6, h: 6, bg: "accent", radius: 3 });
	// onderaan één regel: tijden en dagduur links, bronvermelding rechts
	// (de link die die.net vraagt)
	const op = r.rise == null ? "–" : hhmm(r.rise), setTxt = r.set == null ? "–" : hhmm(r.set);
	el.text("Zonsopgang " + op + "   Zonsondergang " + setTxt + "   " + dagTekst(r),
		{ x: 12, y: -32, align: "bottom-left", font: "small", color: "text" });
	el.text("Bron: die.net World Sunlight Map, https://www.die.net/earth",
		{ x: -12, y: -32, align: "bottom-right", font: "small", color: "muted" });
}

// ---- start -----------------------------------------------------------------------
retoon.tile(drawTile);
retoon.screen(drawScreen);

// zone Thuis volgen: de locatie kan later binnenkomen (HA-verbinding); alleen
// van belang als er geen eigen locatie of coördinaten zijn ingevuld
retoon.watch(["zone.home"], () => {
	const s = S();
	if (!String(s.location || "").trim() && !(+s.latitude && +s.longitude)) load();
});

retoon.onSettings(() => load());

// elke minuut opnieuw tekenen: enkele minuten na elk halve uur verandert de
// kaart-URL (dan haalt de Toon de nieuwe afbeelding op) en rond middernacht
// springen de tijden door
setInterval(() => retoon.update(), 60 * 1000);

load();
