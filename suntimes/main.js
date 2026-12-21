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

// "7u33m"
function duur(ms) {
	const min = Math.round(ms / 60000);
	return Math.floor(min / 60) + "u" + ("0" + min % 60).slice(-2) + "m";
}

// "Dagduur: 7u33m" (op de tegel), of wat er aan de hand is op hoge breedtegraden
function dagTekst(r) {
	if (r.polar === "day") return "Dagduur: 24u of langer";
	if (r.polar === "night") return "Dagduur: 0u";
	return "Dagduur: " + duur(r.set - r.rise);
}

// actuele zonshoogte in hele graden: positief als de zon op is, negatief
// 's nachts. Zelfde grootheden als in sunTimes, maar dan doorlopend in de tijd.
function zonshoogte(now, lat, lon) {
	const d = now.getTime() / 86400000 + 2440587.5 - 2451545.0;
	const M = (357.5291 + 0.98560028 * d) % 360 * RAD;
	const C = (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) * RAD;
	const lambda = M + C + (102.9372 + 180) * RAD;
	const decl = Math.asin(Math.sin(lambda) * Math.sin(23.4397 * RAD));
	// vergelijking van tijd (de correctie op de zonnewende), in uren
	const eot = -(0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * lambda)) * 24;
	const uur = now.getUTCHours() + now.getUTCMinutes() / 60 + lon / 15 + eot;
	const H = (uur - 12) * 15 * RAD;	// uurshoek
	const alt = Math.asin(Math.sin(lat * RAD) * Math.sin(decl) +
		Math.cos(lat * RAD) * Math.cos(decl) * Math.cos(H)) / RAD;
	return Math.round(alt);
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
// De kaart van die.net wijkt op twee punten af van een standaard wereldkaart:
// hij staat circa 10,5 graden gedraaid (de linkerrand ligt op 169,5°W, niet
// op 180°W), en verticaal gelden de verhoudingen van een mercatorprojectie met de
// randen op ±75°, terwijl het beeld zelf in de hoogte is samengeperst tot
// 887:1600. Beide eigenschappen zijn niet uit de documentatie af te leiden maar
// uit de kaart zelf gekalibreerd: het dag/nacht-patroon en de woestijnen op de
// schermafbeeldingen van de Toon, plus twee onafhankelijke referentiestipjes
// op Groningen die beide tot op een paar pixels uitkomen.
const MAP_URL = "https://static.die.net/earth/mercator/1024.jpg";
const MAP_ASPECT = 887 / 1600;	// verhouding van het beeld zelf
const MAP_LINKS = -169.5;	// lengtegraad op de linkerrand van de kaart

// De server ververst de kaart elk half uur; de URL verandert daarom pas een
// paar minuten ná het halve uur: vaste 2 minuten plus een willekeurig aantal
// seconden (0-60) dat per Toon anders is, zodat niet alle Toons op hetzelfde
// moment binnenkomen. De Toon bewaart een afbeelding per URL en grootte, dus
// een onveranderde URL kost geen nieuwe ophaling.
const LATER = 120 + Math.floor(Math.random() * 60);	// seconden na het halve uur

function mapUrl() {
	return MAP_URL + "?suntimes=" + Math.floor((Date.now() - LATER * 1000) / 1800000);
}

// punt op de kaart voor een breedte/lengtegraad, in het vak { x, y, w, h }:
// horizontaal gelijkmatig vanaf de rand op 169,5°W, verticaal volgens de
// mercatorprojectie tussen de kaartranden op ±75°; buiten dat bereik geklemd,
// zodat het stipje op de kaart blijft
function mapPoint(lat, lon, x, y, w, h) {
	const yMax = Math.log(Math.tan(Math.PI / 4 + 75 * RAD / 2));
	const vy = Math.log(Math.tan(Math.PI / 4 + Math.max(-74, Math.min(74, lat)) * RAD / 2));
	return {
		x: x + Math.max(0, Math.min(w, (lon - MAP_LINKS) / 360 * w)),
		y: y + (yMax - vy) / (2 * yMax) * h,
	};
}

// ---- tekenen --------------------------------------------------------------------
// Geschatte breedte van vijf tekens tijd ("16:16") per lettertype: de API
// kent geen tekstmeting, en een te brede tijd loopt uiteen over twee regels
// (op hoge smalle kaarten). Liever iets te klein dan over de rand.
const BREEDTES = { big: 245, mid: 105, head: 68, body: 59, small: 50 };
const HOOGTES = { big: 86, mid: 40, head: 26, body: 23, small: 19 };

function drawTile(el) {
	if (!place) {
		// niets ingevuld is iets anders dan iets dat niet gevonden werd
		const geen = !String(S().location || "").trim() && !(+S().latitude && +S().longitude);
		el.text(geen ? "Stel een locatie in" : "Locatie niet gevonden",
			{ x: 12, y: el.height / 2 - 12, w: el.width - 24, textAlign: "center", font: "body", color: "muted" });
		return;
	}
	const r = sunTimes(new Date(), place.lat, place.lon);
	const op = r.rise == null ? "–" : hhmm(r.rise), setTxt = r.set == null ? "–" : hhmm(r.set);
	const w = el.width, h = el.height;
	// één regelhoogte: de tijden naast elkaar, met het vaste tekstje eronder;
	// anders onder elkaar, met het grootste lettertype dat in hoogte én breedte past
	if (h < 100) {
		// "8:43 – 16:16" is 12 tekens, ruim 2 keer een tijd van 5 tekens. Op een
		// Toon 2 is zo'n regelkaart in virtuele pixels kleiner dan op een Toon 1,
		// dus naast de breedte telt ook de hoogte mee: het tekstje eronder moet
		// er nog bij passen, anders valt het van de kaart af
		const tf = ["mid", "head", "body", "small"].find(f =>
			2.4 * BREEDTES[f] <= w - 12 && HOOGTES[f] + 22 <= h) || "small";
		const th = HOOGTES[tf];
		const tekst = 2.8 * BREEDTES.small <= w - 12 && th + 22 <= h;
		const y0 = Math.max(0, Math.round((h - th - (tekst ? 20 : 0)) / 2));
		el.text(op + " – " + setTxt,
			{ x: 0, y: y0, w, textAlign: "center", font: tf, color: "text" });
		if (tekst) el.text("Zon op / onder",
			{ x: 0, y: y0 + th, w, textAlign: "center", font: "small", color: "muted" });
		return;
	}
	// de tijden schalen mee met de kaart: een grotere kaart, grotere cijfers;
	// elk tekstje moet in de breedte passen, want te brede tekst loopt uiteen
	// over twee regels en overlapt dan de regel eronder
	const tf = h >= 198 && w >= BREEDTES.big + 12 ? "big"
		: ["mid", "head", "body", "small"].find(f => w >= BREEDTES[f] + 12) || "small";
	const th = HOOGTES[tf];					// hoogte van één tijdblok
	// het vaste tekstje in het kleinste lettertype dat past; past het nergens,
	// dan maar zonder (op een heel smalle kaart)
	const lf = 2.8 * BREEDTES[tf === "big" ? "body" : "small"] <= w - 12
		? (tf === "big" ? "body" : "small") : null;
	const lh = lf ? (tf === "big" ? 26 : 20) : 4;	// hoogte van de vaste regel ertussen
	// bij een flinke kaart staat de dagduur eronder, zodat de ruimte gevuld is
	const dag = lf && w >= 130 && h >= 2 * th + lh + 34;
	const extra = dag ? 26 : 0;
	const y0 = Math.max(0, Math.round((h - (2 * th + lh + extra)) / 2));
	el.text(op, { x: 0, y: y0, w, textAlign: "center", font: tf, color: "text" });
	if (lf) el.text("Zon op / onder",
		{ x: 0, y: y0 + th + 1, w, textAlign: "center", font: lf, color: "muted" });
	el.text(setTxt, { x: 0, y: y0 + th + lh + 1, w, textAlign: "center", font: tf, color: "text" });
	if (dag) el.text(dagTekst(r),
		{ x: 0, y: y0 + 2 * th + lh + 3, w, textAlign: "center", font: "small", color: "muted" });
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
	// onderaan één gecentreerde regel, in één keer getekend: eenvoudige, snelle
	// code boven typografie, want de API meet geen tekst en kent geen vet midden
	// in een regel. De zonnestand wordt bepaald bij het tekenen, dus bij het
	// openen van het scherm; tussentijds verversen is niet nodig.
	const op = r.rise == null ? "–" : hhmm(r.rise), setTxt = r.set == null ? "–" : hhmm(r.set);
	const dag = r.polar === "day" ? "24u+" : r.polar === "night" ? "0u" : duur(r.set - r.rise);
	const nacht = r.polar === "day" ? "0u" : r.polar === "night" ? "24u+" : duur(86400000 - (r.set - r.rise));
	el.text("Zonsopgang " + op + "   Zonsondergang " + setTxt + "   Dag " + dag +
		"   Nacht " + nacht + "   Zonnestand " + zonshoogte(new Date(), place.lat, place.lon) + "°",
		{ x: 0, y: -34, align: "bottom-mid", font: "body", color: "text" });
	// bronvermelding met link op de kaart zelf, linksonder op een halfdoorzichtig
	// strookje: de onderregel is te vol (de richtlijn van die.net vraagt de link;
	// die staat ook in de README)
	el.box({ x: mx, y: my + mh - 24, w: 512, h: 24, bg: "background", opacity: 0.5 });
	el.text("Bron: die.net World Sunlight Map, https://www.die.net/earth",
		{ x: mx + 8, y: my + mh - 22, font: "small", color: "text" });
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

// Alleen hertekenen als er iets zichtbaars verandert: enkele minuten na elk
// halve uur wisselt de kaart-URL (de Toon haalt dan de nieuwe afbeelding op).
// Een aparte beurt om middernacht voor de tijden van de nieuwe dag is niet
// nodig: de eerstvolgende wissel daar valt al op 0:02-0:03 en tekent die
// meteen mee. Na elke beurt wordt de volgende opnieuw ingepland.
(function herteken() {
	const wissel = (Math.floor((Date.now() - LATER * 1000) / 1800000) + 1) * 1800000 + LATER * 1000;
	setTimeout(() => { retoon.update(); herteken(); }, Math.max(1000, wissel - Date.now()));
})();

load();
