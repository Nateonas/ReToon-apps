// Entiteitstatus: één Home Assistant-entiteit per kaart als icoon, met een
// kleur die de status volgt (zoals een tegelkaart in Home Assistant).
// Standaard kiest de app icoon, kleur en tekst op domein en device_class;
// per kaart kunnen regels (status=icoon,kleur,tekst) dat overschrijven.

// ---------- standaarden ----------

// [icoon actief, icoon inactief]
const DOMAIN_ICONS = {
	light: ["mdi:lightbulb", "mdi:lightbulb-outline"],
	switch: ["mdi:toggle-switch", "mdi:toggle-switch-off-outline"],
	input_boolean: ["mdi:check-circle-outline", "mdi:close-circle-outline"],
	fan: ["mdi:fan", "mdi:fan-off"],
	cover: ["mdi:window-shutter-open", "mdi:window-shutter"],
	lock: ["mdi:lock-open-variant", "mdi:lock"],
	person: ["mdi:home-account", "mdi:account-arrow-right"],
	device_tracker: ["mdi:home-account", "mdi:account-arrow-right"],
	media_player: ["mdi:speaker-play", "mdi:speaker-off"],
	climate: ["mdi:thermostat", "mdi:thermostat"],
	water_heater: ["mdi:water-boiler", "mdi:water-boiler-off"],
	vacuum: ["mdi:robot-vacuum", "mdi:robot-vacuum"],
	sun: ["mdi:white-balance-sunny", "mdi:weather-night"],
	alarm_control_panel: ["mdi:shield-lock", "mdi:shield-off"],
	automation: ["mdi:robot", "mdi:robot-off"],
	siren: ["mdi:bullhorn", "mdi:bullhorn-outline"],
	group: ["mdi:google-circles-communities", "mdi:google-circles-communities"]
};

const BINARY_ICONS = {
	door: ["mdi:door-open", "mdi:door-closed"],
	window: ["mdi:window-open", "mdi:window-closed"],
	opening: ["mdi:square-outline", "mdi:square"],
	garage_door: ["mdi:garage-open", "mdi:garage"],
	motion: ["mdi:motion-sensor", "mdi:motion-sensor-off"],
	occupancy: ["mdi:home", "mdi:home-outline"],
	presence: ["mdi:home", "mdi:home-outline"],
	moisture: ["mdi:water", "mdi:water-off"],
	smoke: ["mdi:smoke-detector-alert", "mdi:smoke-detector"],
	gas: ["mdi:alert", "mdi:check-circle"],
	carbon_monoxide: ["mdi:smoke-detector-alert", "mdi:smoke-detector"],
	problem: ["mdi:alert-circle", "mdi:check-circle"],
	safety: ["mdi:alert-circle", "mdi:check-circle"],
	connectivity: ["mdi:check-network-outline", "mdi:close-network-outline"],
	plug: ["mdi:power-plug", "mdi:power-plug-off"],
	power: ["mdi:power", "mdi:power-off"],
	battery: ["mdi:battery-alert", "mdi:battery"],
	battery_charging: ["mdi:battery-charging", "mdi:battery"],
	lock: ["mdi:lock-open-variant", "mdi:lock"],
	running: ["mdi:play", "mdi:stop"],
	light: ["mdi:brightness-7", "mdi:brightness-5"],
	vibration: ["mdi:vibrate", "mdi:crop-portrait"]
};

const SENSOR_ICONS = {
	temperature: "mdi:thermometer",
	humidity: "mdi:water-percent",
	power: "mdi:flash",
	energy: "mdi:lightning-bolt",
	battery: "mdi:battery",
	illuminance: "mdi:brightness-5",
	pressure: "mdi:gauge",
	carbon_dioxide: "mdi:molecule-co2",
	gas: "mdi:meter-gas",
	water: "mdi:water",
	voltage: "mdi:sine-wave",
	current: "mdi:current-ac",
	monetary: "mdi:cash",
	timestamp: "mdi:clock-outline"
};

// [tekst actief, tekst inactief] voor binary_sensor per device_class
const BINARY_LABELS = {
	door: ["Open", "Dicht"], window: ["Open", "Dicht"], opening: ["Open", "Dicht"],
	garage_door: ["Open", "Dicht"],
	motion: ["Beweging", "Geen beweging"], occupancy: ["Bezet", "Vrij"], presence: ["Aanwezig", "Afwezig"],
	moisture: ["Nat", "Droog"], smoke: ["Rook!", "OK"], gas: ["Gas!", "OK"], carbon_monoxide: ["CO!", "OK"],
	problem: ["Probleem", "OK"], safety: ["Onveilig", "Veilig"],
	connectivity: ["Verbonden", "Verbroken"], plug: ["Ingeplugd", "Uitgeplugd"],
	battery: ["Laag", "Normaal"], battery_charging: ["Laadt", "Laadt niet"],
	lock: ["Open", "Op slot"], running: ["Actief", "Uit"], vibration: ["Trilling", "Rustig"]
};

// binary_sensor-klassen waar "aan" een alarm is: rood in plaats van amber
const ALARM_CLASSES = new Set(["smoke", "gas", "carbon_monoxide", "moisture", "problem", "safety", "battery"]);

const STATE_LABELS = {
	on: "Aan", off: "Uit", open: "Open", opening: "Gaat open", closed: "Dicht", closing: "Gaat dicht",
	locked: "Op slot", unlocked: "Open", locking: "Gaat op slot", unlocking: "Gaat open", jammed: "Klemt",
	home: "Thuis", not_home: "Weg", playing: "Speelt", paused: "Gepauzeerd", idle: "Inactief",
	standby: "Stand-by", buffering: "Laden", heat: "Verwarmen", cool: "Koelen", heat_cool: "Auto",
	auto: "Auto", dry: "Drogen", fan_only: "Ventileren", cleaning: "Zuigt", docked: "In station",
	returning: "Terug naar station", above_horizon: "Boven horizon", below_horizon: "Onder horizon",
	armed_home: "Ingeschakeld (thuis)", armed_away: "Ingeschakeld (weg)", armed_night: "Ingeschakeld (nacht)",
	disarmed: "Uitgeschakeld", triggered: "Alarm!", pending: "Wacht", arming: "Inschakelen",
	unavailable: "Niet beschikbaar", unknown: "Onbekend"
};

const ACTIVE = new Set(["on", "open", "opening", "unlocked", "unlocking", "home", "playing", "buffering",
	"heat", "cool", "heat_cool", "auto", "dry", "fan_only", "cleaning", "returning", "above_horizon",
	"armed_home", "armed_away", "armed_night", "armed_vacation", "armed_custom_bypass", "triggered", "jammed"]);
const INACTIVE = new Set(["off", "closed", "closing", "locked", "locking", "not_home", "idle", "paused",
	"standby", "docked", "below_horizon", "disarmed"]);

// de kleurnamen van Home Assistant, om contrast op een gekleurde kaart te bepalen
const NAMED = {
	red: "#f44336", pink: "#e91e63", purple: "#926bc7", "deep-purple": "#6e41ab", indigo: "#3f51b5",
	blue: "#2196f3", "light-blue": "#03a9f4", cyan: "#00bcd4", teal: "#009688", green: "#4caf50",
	"light-green": "#8bc34a", lime: "#cddc39", yellow: "#ffeb3b", amber: "#ffc107", orange: "#ff9800",
	"deep-orange": "#ff6f22", brown: "#795548", grey: "#9e9e9e", "blue-grey": "#607d8b",
	white: "#ffffff", black: "#000000"
};

// ---------- entiteiten volgen ----------

const known = new Set();	// entiteiten van alle getekende kaarten
let followTimer = null;

function follow() {
	followTimer = null;
	retoon.watch([...known].sort(), () => retoon.update());
	// pas gevolgde entiteiten (zoals de leden van een groep) hebben hun
	// status mogelijk nog niet: straks nog een keer tekenen
	setTimeout(() => retoon.update(), 2000);
}

// Pas na het tekenen opnieuw volgen: watch vervangt de lijst, en elke kaart
// kan een andere entiteit hebben.
function remember(id) {
	if (known.has(id)) return;
	known.add(id);
	if (followTimer === null) followTimer = setTimeout(follow, 0);
}

// ---------- regels ----------

// "on=mdi:fan,teal,Draait; >25=,red,Warm; *=,grey," -> [{ test, icon, color, label }]
function parseRules(text) {
	const rules = [];
	String(text || "").split(";").forEach(part => {
		const eq = part.indexOf("=");
		if (eq < 1) return;
		const cond = part.slice(0, eq).trim();
		const fields = part.slice(eq + 1).split(",");
		let icon = (fields[0] || "").trim();
		if (icon && !icon.includes(":")) icon = "mdi:" + icon;
		rules.push({
			test: makeTest(cond),
			icon,
			color: (fields[1] || "").trim(),
			label: fields.length > 2 ? fields.slice(2).join(",").trim() : ""
		});
	});
	return rules;
}

function makeTest(cond) {
	if (cond === "*") return () => true;
	let m = cond.match(/^(>=|<=|>|<)\s*(-?[\d.]+)$/);
	if (m) {
		const n = parseFloat(m[2]), op = m[1];
		return (state, value) => isFinite(value) && (
			op === ">" ? value > n : op === "<" ? value < n : op === ">=" ? value >= n : value <= n);
	}
	m = cond.match(/^(-?[\d.]+)\s*\.\.\s*(-?[\d.]+)$/);
	if (m) {
		const lo = parseFloat(m[1]), hi = parseFloat(m[2]);
		return (state, value) => isFinite(value) && value >= lo && value <= hi;
	}
	if (cond.startsWith("!")) {
		const not = cond.slice(1).trim().toLowerCase();
		return state => state.toLowerCase() !== not;
	}
	const want = cond.toLowerCase();
	return state => state.toLowerCase() === want;
}

const ruleCache = new Map();
function rulesOf(text) {
	if (!ruleCache.has(text)) ruleCache.set(text, parseRules(text));
	return ruleCache.get(text);
}

// ---------- hoe ziet de status eruit ----------

function formatNumber(v) {
	if (Number.isInteger(v)) return String(v);
	const a = Math.abs(v);
	return String(Number(v.toFixed(a >= 100 ? 0 : a >= 10 ? 1 : 2))).replace(".", ",");
}

function hex(rgb) {
	return "#" + rgb.map(c => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, "0")).join("");
}

// { icon, color, label, kind: "active" | "inactive" | "neutral" | "off" }
function look(id, st, s) {
	const domain = id.split(".")[0];
	const attr = (st && st.attributes) || {};
	const dc = attr.device_class || "";

	if (!st) return { icon: s.icon || "mdi:timer-sand", color: "muted", label: "Laden…", kind: "off" };

	const state = String(st.state);
	const unavailable = state === "unavailable" || state === "unknown";
	const active = ACTIVE.has(state);
	const inactive = INACTIVE.has(state);
	const kind = unavailable ? "off" : active ? "active" : inactive ? "inactive" : "neutral";

	// icoon: vast icoon > icoon uit Home Assistant > standaard
	let pair = domain === "binary_sensor" ? (BINARY_ICONS[dc] || ["mdi:checkbox-marked-circle", "mdi:radiobox-blank"])
		: domain === "cover" && (dc === "garage" || dc === "gate") ? ["mdi:garage-open", "mdi:garage"]
		: domain === "cover" && dc === "door" ? ["mdi:door-open", "mdi:door-closed"]
		: DOMAIN_ICONS[domain];
	let icon = s.icon || attr.icon || (pair ? (inactive ? pair[1] : pair[0])
		: (domain === "sensor" && SENSOR_ICONS[dc]) || "mdi:information-outline");
	if (icon && !icon.includes(":")) icon = "mdi:" + icon;

	// kleur
	let color;
	if (kind === "off") color = "muted";
	else if (kind === "active") {
		const alarm = (domain === "binary_sensor" && ALARM_CLASSES.has(dc))
			|| state === "triggered" || state === "jammed" || (domain === "lock" && state === "unlocked");
		color = s.activeColor || (alarm ? "red" : "amber");
		if (domain === "light" && s.lightColor !== false && Array.isArray(attr.rgb_color) && attr.rgb_color.length === 3)
			color = hex(attr.rgb_color);
	} else if (kind === "inactive") color = s.inactiveColor || "muted";
	else color = "text";

	// tekst
	let label;
	if (domain === "binary_sensor" && BINARY_LABELS[dc] && (state === "on" || state === "off"))
		label = BINARY_LABELS[dc][state === "on" ? 0 : 1];
	else if (isFinite(st.value) && state.trim() !== "" && !isNaN(Number(state)))
		label = formatNumber(st.value) + (st.unit ? " " + st.unit : "");
	else label = STATE_LABELS[state] || state;
	if (domain === "light" && state === "on" && isFinite(attr.brightness))
		label += " · " + Math.round(attr.brightness / 2.55) + "%";

	let ruled = false;
	// regels: de eerste die past wint, lege velden houden de standaard
	for (const r of rulesOf(s.rules || "")) {
		if (!r.test(state, st.value)) continue;
		if (r.icon) icon = r.icon;
		if (r.color) { color = r.color; ruled = true; }
		if (r.label) label = r.label.replace("{state}", label);
		break;
	}
	return { icon, color, label, kind: ruled && kind === "neutral" ? "ruled" : kind };
}

// ---------- kleuren op de kaart ----------

function toHex(color) {
	if (/^#[0-9a-f]{6}$/i.test(color)) return color.toLowerCase();
	return NAMED[color] || null;
}

function bright(h) {
	const n = parseInt(h.slice(1), 16);
	const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
	return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

// kleur gemengd met de donkere kaartkleur: achtergrond onder een gekleurd icoon
function dim(h, part) {
	const n = parseInt(h.slice(1), 16), base = [0x2a, 0x2a, 0x2a];
	return hex([n >> 16, (n >> 8) & 255, n & 255].map((c, i) => base[i] + (c - base[i]) * part));
}

// { iconColor, textColor, mutedColor } na het kleuren van de kaart
function paint(el, s, lk) {
	const mode = s.colorMode || "icon";
	const h = toHex(lk.color);
	// inactief kleurt de kaart alleen als daar een eigen kleur voor gekozen is
	const colourCard = mode !== "icon" && (lk.kind === "active" || lk.kind === "ruled"
		|| (lk.kind === "inactive" && !!s.inactiveColor));

	if (colourCard && mode === "card") {
		el.set({ bg: lk.color, border: 0 });
		const dark = h ? bright(h) : false;
		const fg = dark ? "#000000" : "#ffffff";
		return { iconColor: fg, textColor: fg, mutedColor: fg };
	}
	if (colourCard && mode === "both" && h) {
		el.set({ bg: dim(h, 0.3), border: 0 });
		return { iconColor: lk.color, textColor: "text", mutedColor: "text" };
	}
	if (s.blackBackground) el.set({ bg: "#000000", border: 0 });
	return { iconColor: lk.color, textColor: lk.kind === "off" ? "muted" : "text", mutedColor: "muted" };
}

// ---------- tekenen ----------

function settingsOf(card) {
	return Object.assign({}, retoon.settings, (card && card.settings) || {});
}

function nameOf(id, st, s) {
	return s.title || (st && st.name) || id;
}

function drawTile(el, card) {
	const s = settingsOf(card);
	const id = String(s.entity || "").trim();
	if (!id) {
		el.icon("mdi:shape-outline", { align: "left-mid", size: "mid", color: "muted" });
		el.text("Kies een entiteit in de kaartinstellingen", { align: "left-mid", x: 44, color: "muted", font: "small" });
		return;
	}
	remember(id);
	const st = retoon.state(id);
	const lk = markUnavailable(look(id, st, s), st, s);
	const c = paint(el, s, lk);
	const layout = s.layout || "row";
	const short = Math.min(el.width, el.height);

	if (layout === "icon") {
		const size = short >= 48 ? "big" : short >= 32 ? "mid" : "small";
		el.icon(lk.icon, { align: "center", size, color: c.iconColor });
		return;
	}

	if (layout === "stack") {
		const roomy = el.height >= 90;
		el.icon(lk.icon, { align: "top-mid", y: roomy ? 4 : 0, size: roomy ? "big" : "mid", color: c.iconColor });
		el.text(lk.label, { align: "bottom-mid", y: 0, w: el.width, textAlign: "center",
			font: roomy ? "head" : "small", color: c.textColor });
		return;
	}

	// row: icoon links, naam en status rechts ervan
	const big = el.height >= 64;
	const x = big ? 64 : 44;
	el.icon(lk.icon, { align: "left-mid", x: 2, size: big ? "big" : "mid", color: c.iconColor });
	if (el.height >= 56) {
		el.text(nameOf(id, st, s), { align: "left-mid", x, y: -14, w: el.width - x, font: "small", color: c.mutedColor });
		el.text(lk.label, { align: "left-mid", x, y: 12, w: el.width - x, font: "head", color: c.textColor });
	} else {
		el.text(lk.label, { align: "left-mid", x, w: el.width - x, font: "head", color: c.textColor });
	}
}

const HIDDEN = new Set(["friendly_name", "icon", "entity_picture", "supported_features", "supported_color_modes",
	"attribution", "restored", "editable", "id", "user_id", "device_trackers", "entity_id"]);

function show(v) {
	let t = Array.isArray(v) ? v.join(", ") : v !== null && typeof v === "object" ? JSON.stringify(v) : String(v);
	return t.length > 48 ? t.slice(0, 47) + "…" : t;
}

// de leden van een groep (oude group.* en groepshelpers hebben allebei
// het attribuut entity_id), of null als het geen groep is
function membersOf(st) {
	const ids = st && st.attributes && st.attributes.entity_id;
	return Array.isArray(ids) && ids.length ? ids.map(String) : null;
}

// Een groep negeert uitgevallen leden. Net als het HA-dashboard: valt een
// lid uit, dan wordt de groep oranje, behalve als hij al actief (open/aan)
// is; actief gaat voor. De tekst zegt in beide gevallen hoeveel er uit zijn.
function markUnavailable(lk, st, s) {
	const members = membersOf(st);
	if (!members || s.warnUnavailable === false) return lk;
	let n = 0;
	members.forEach(id => {
		remember(id);
		const m = retoon.state(id);
		if (m && (m.state === "unavailable" || m.state === "unknown")) n++;
	});
	if (!n) return lk;
	const out = Object.assign({}, lk, { label: lk.label + " · " + n + " uitgevallen" });
	if (lk.kind !== "active") { out.color = "orange"; out.kind = "ruled"; }
	return out;
}

// volgorde zoals de pop-up in Home Assistant: wat aandacht vraagt bovenaan
const RANK = { off: 0, active: 1, ruled: 1, neutral: 2, inactive: 3 };

function drawMembers(el, ids, s, top) {
	// voor de leden gelden de kleuren van de kaart, niet de regels (die
	// horen bij de groep) en geen vast icoon
	const ms = Object.assign({}, s, { rules: "", icon: "" });
	const rows = ids.map(id => {
		remember(id);
		const st = retoon.state(id);
		const lk = look(id, st, ms);
		// een uitgevallen lid valt op, net als oranje in het HA-dashboard
		if (st && lk.kind === "off") { lk.color = "orange"; lk.icon = "mdi:alert-circle-outline"; }
		return { id, name: (st && st.name) || id, lk, rank: st ? RANK[lk.kind] : 9 };
	}).sort((a, b) => (a.rank - b.rank) || a.name.localeCompare(b.name));

	const rowH = 44, perCol = Math.max(1, Math.floor((el.height - top) / rowH));
	const cols = rows.length > perCol ? 2 : 1;
	const max = perCol * cols;
	const shown = rows.length > max ? rows.slice(0, max - 1) : rows;
	const colW = Math.floor(el.width / cols);

	shown.forEach((r, i) => {
		const x = Math.floor(i / perCol) * colW, y = top + (i % perCol) * rowH;
		el.icon(r.lk.icon, { x, y: y + 6, size: "small", color: r.lk.color });
		el.text(r.name, { x: x + 38, y: y + 9, w: colW - 230, font: "body", color: "text" });
		el.text(r.lk.label, { x: x + colW - 190, y: y + 9, w: 176, textAlign: "right", font: "body",
			color: r.lk.kind === "inactive" ? "muted" : r.lk.kind === "off" ? r.lk.color : "text" });
	});
	if (shown.length < rows.length) {
		const i = shown.length, x = Math.floor(i / perCol) * colW, y = top + (i % perCol) * rowH;
		el.text("+ " + (rows.length - shown.length) + " meer", { x: x + 38, y: y + 9, color: "muted" });
	}
}

function drawScreen(el, card) {
	const s = settingsOf(card);
	const id = String(s.entity || "").trim();
	if (!id) {
		el.text("Kies een entiteit in de kaartinstellingen", { align: "center", color: "muted" });
		return;
	}
	remember(id);
	const st = retoon.state(id);
	const lk = markUnavailable(look(id, st, s), st, s);
	const iconColor = lk.kind === "off" ? "muted" : lk.color;
	const members = membersOf(st);

	el.icon(lk.icon, { x: 0, y: 6, size: "big", color: iconColor });
	el.text(nameOf(id, st, s), { x: 64, y: 2, font: "head", color: "text" });
	if (members) {
		const n = members.length;
		el.text(lk.label + "  |  " + n + (n === 1 ? " item" : " items"), { x: 64, y: 32, font: "body",
			color: lk.kind === "off" ? "muted" : "text" });
		el.line([0, 74, el.width, 74], { width: 1, color: "muted", opacity: 0.4 });
		drawMembers(el, members, s, 86);
		return;
	}

	el.text(id, { x: 64, y: 34, font: "small", color: "muted" });
	el.text(lk.label, { x: 0, y: 80, font: "mid", color: lk.kind === "off" ? "muted" : "text" });
	if (!st) return;
	const rows = Object.keys(st.attributes || {}).filter(k => !HIDDEN.has(k)).slice(0, 12);
	const colW = Math.floor(el.width / 2);
	rows.forEach((k, i) => {
		const x = (i % 2) * colW, y = 150 + Math.floor(i / 2) * 32;
		el.text(k.replace(/_/g, " "), { x, y, font: "small", color: "muted" });
		el.text(show(st.attributes[k]), { x: x + 190, y, w: colW - 200, font: "small", color: "text" });
	});
}

retoon.tile(drawTile);
retoon.screen(drawScreen);
retoon.onSettings(() => { ruleCache.clear(); retoon.update(); });
