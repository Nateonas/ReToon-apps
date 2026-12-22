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
// De kaartinstelling (niveau 17): een punt op de kaart onder Apps, of leeg om
// Thuis uit Home Assistant te volgen — dan leest de app zone.home en watcht
// hij die. De losse coördinaten gaan boven de kaart, de kaart boven Thuis.
let place = null;	// { lat, lon, name }
let placeError = "";

function findPlace() {
	const s = S();
	if (+s.latitude && +s.longitude) {
		place = { lat: +s.latitude, lon: +s.longitude, name: "" };
		placeError = "";
		return;
	}
	const l = s.location;
	if (l && typeof l === "object" && +l.lat && +l.lon) {
		place = { lat: +l.lat, lon: +l.lon, name: "" };
		placeError = "";
		return;
	}
	const a = (retoon.state("zone.home") || {}).attributes;
	if (a && +a.latitude && +a.longitude) {
		place = { lat: +a.latitude, lon: +a.longitude, name: "" };
		placeError = "";
		return;
	}
	place = null;
	placeError = "Kies een plek op de kaart onder Apps, of geef Thuis een locatie in Home Assistant";
}

function load() {
	findPlace();
	retoon.update();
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
// Breedte van vijf tekens tijd ("16:16") per lettertype. De API kent geen
// tekstmeting; deze waarden zijn gemeten op schermafbeeldingen van de echte
// app en daarom ruim pittiger dan de eerste schattingen (big was 245, in
// werkelijkheid is "16:16" in big maar circa 150 px breed). Te ruime waarden
// lieten de tijden onnodig klein vallen; een restmarge zit in de tekstvakken
// zelf, die bewust breder zijn dan de kaart (zie SPEL hieronder).
const BREEDTES = { big: 162, mid: 82, head: 53, body: 46, small: 39 };
const HOOGTES = { big: 86, mid: 40, head: 26, body: 23, small: 19 };
// idem, gemeten breedtes van de vaste tekstjes in lettertype small
const W_VOL = 105;	// "Zon op / onder"
const W_KORT = 75;	// "op / onder"
const W_DAG = 118;	// "Dagduur: 7u31m"
// elk tekstvak mag deze afstand aan beide kanten buiten de kaart steken: een
// te krap geschatte tekst valt dan eerder in de marge tussen de kaarten dan
// dat hij midden in de woorden naar een tweede regel loopt
const SPEL = 12;

function drawTile(el) {
	const w = el.width, h = el.height;
	if (!place) {
		// zonder bruikbare locatie helpt een hint meer dan een foutmelding; op een
		// smalle kaart kort, want te brede tekst loopt midden in de woorden uiteen
		const breed = 3.8 * BREEDTES.body <= w - 12 + 2 * SPEL;
		el.text(placeError ? (breed ? "Stel een locatie in" : "Locatie?")
			: (breed ? "Bezig met laden…" : "Laden…"),
			{ x: 12, y: h / 2 - 12, w: w - 24, textAlign: "center", font: "body", color: "muted" });
		return;
	}
	const r = sunTimes(new Date(), place.lat, place.lon);
	const op = r.rise == null ? "–" : hhmm(r.rise), setTxt = r.set == null ? "–" : hhmm(r.set);
	// het vaste tekstje tussen/onder de tijden: vol, kort of weg, naar gelang de
	// gemeten tekstbreedte (zie W_VOL/W_KORT hierboven)
	const label = W_VOL <= w - 12 + 2 * SPEL ? "Zon op / onder"
		: W_KORT <= w - 12 + 2 * SPEL ? "op / onder" : "";
	const lh = label ? 20 : 4;	// hoogte van de tekstregel

	// Elk tekst-element krijgt een eigen vak dat volgens de schatting past, want
	// een te breed element loopt naar een tweede regel en overlapt dan de tekst
	// eronder. Korte kaarten: de tijden naast elkaar, elk in een eigen helft;
	// hogere kaarten: onder elkaar, dat vult beter. Past het één niet, dan het
	// ander — zo komt elke tegelgrootte uit op iets dat past.
	// De vakken mogen SPEL buiten de kaart (horizontaal en verticaal), dus de
	// voorwaarden toetsen op w + speling in plaats van op de kale kaart: de
	// tijden staan rechts- c.q. linksuitgelijnd, een te ruim geschatte tijd
	// loopt dus naar de kaartmarge toe en niet naar de streep of de andere
	// tijd; verticaal geldt hetzelfde voor de gecentreerde tijden.
	function naast() {
		const tf = ["mid", "head", "body", "small"].find(f =>
			2 * BREEDTES[f] + 8 <= w && HOOGTES[f] + (label ? 22 : 2) <= h + 8);
		if (!tf) return false;
		const th = HOOGTES[tf];
		const y0 = Math.max(0, Math.round((h - th - (label ? 20 : 0)) / 2));
		const helft = Math.floor((w - 24) / 2);
		// elk vak krijgt SPEL speling aan de buitenkant; de uitlijning (rechts/
		// links/midden) blijft op zijn plek, dus de tekst schuift niet
		el.text(op, { x: -SPEL, y: y0, w: helft + SPEL, textAlign: "right", font: tf, color: "text" });
		el.text("–", { x: helft - SPEL, y: y0, w: 24 + 2 * SPEL, textAlign: "center", font: tf, color: "muted" });
		el.text(setTxt, { x: w - helft, y: y0, w: helft + SPEL, textAlign: "left", font: tf, color: "text" });
		if (label) el.text(label, { x: -SPEL, y: y0 + th, w: w + 2 * SPEL, textAlign: "center", font: "small", color: "muted" });
		return true;
	}
	function onder() {
		// het grootste lettertype dat in de breedte past én met twee tijden boven
		// elkaar in de hoogte; bij een flinke kaart staat de dagduur eronder
		const tf = ["big", "mid", "head", "body", "small"].find(f =>
			BREEDTES[f] <= w + SPEL && 2 * HOOGTES[f] + lh + 2 <= h + 8) || "small";
		const th = HOOGTES[tf];
		const stel = tf === "big" ? "body" : "small";	// lettertype van het tekstje
		const dag = label && W_DAG <= w + SPEL && h >= 2 * th + lh + 34 - 8;
		const extra = dag ? 26 : 0;
		const y0 = Math.max(0, Math.round((h - (2 * th + lh + extra)) / 2));
		el.text(op, { x: -SPEL, y: y0, w: w + 2 * SPEL, textAlign: "center", font: tf, color: "text" });
		if (label) el.text(label, { x: -SPEL, y: y0 + th + 1, w: w + 2 * SPEL, textAlign: "center", font: stel, color: "muted" });
		el.text(setTxt, { x: -SPEL, y: y0 + th + lh + 1, w: w + 2 * SPEL, textAlign: "center", font: tf, color: "text" });
		if (dag) el.text(dagTekst(r),
			{ x: -SPEL, y: y0 + 2 * th + lh + 3, w: w + 2 * SPEL, textAlign: "center", font: "small", color: "muted" });
		return true;
	}
	if (h < 100) { if (!naast()) onder(); } else onder();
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
// van belang als de kaart leeg is en er geen coördinaten zijn ingevuld
retoon.watch(["zone.home"], () => {
	const s = S();
	if (!(+s.latitude && +s.longitude) && !(s.location && typeof s.location === "object")) load();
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
