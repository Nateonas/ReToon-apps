// API 8 resolves cameras through the system Home Assistant connection.
// This app never reads picture URLs, HA addresses or camera access tokens.
let selected = null;        // camera index a tile tap chose for the full screen
const contexts = new Map(); // drawn cards by settings key, for change watching
let watchTimer = null;      // pending debounced retoon.watch subscription
let watchKey = "[]";        // entity ids the current watch list covers

// Cameras for one card: its own camera rows when filled in, else the shared app settings.
function cameraList(settings) {
    const own = Array.isArray(settings.cardCameras) ? settings.cardCameras
        .filter(row => row && typeof row.entity === "string" && row.entity.trim()).slice(0, 2) : []; // at most two per card
    if (own.length) return own.map(row => ({ entity: row.entity.trim(), name: row.name || "" }));
    const shared = [{ entity: settings.camera1 || "", name: settings.name1 || "" }];
    if (settings.twoCameras) shared.push({ entity: settings.camera2 || "", name: settings.name2 || "" });
    return shared;
}

// Whether the full screen streams MJPEG for this card.
function detailVideo(settings) {
    if (settings.cardDetailMode === "snapshot") return false;
    if (settings.cardDetailMode === "mjpeg") return true;
    return Boolean(settings.stream);
}

// Stable identity of a card's camera selection; the key into contexts.
function settingsKey(settings) {
    return JSON.stringify([cameraList(settings), detailVideo(settings)]);
}

// Entity ids of the card's cameras, in display order.
function cameras(settings) {
    return cameraList(settings).map(row => row.entity);
}

// Whether the id looks like a Home Assistant camera entity.
function validCamera(id) {
    return typeof id === "string" && /^camera\.[a-z0-9_]+$/.test(id);
}

// Clamp a numeric setting into [low, high]; fall back when it is not a number.
function bounded(value, fallback, low, high) {
    const number = Number(value);
    return Math.max(low, Math.min(high, Number.isFinite(number) ? number : fallback));
}

// Seconds between snapshots, clamped to the documented range.
function interval(settings) {
    return bounded(settings.every, 5, 2, 300);
}

// Pixels between the card edge and the picture (the new border setting).
function imageBorder(settings) {
    return bounded(settings.border, 8, 0, 200);
}

// MJPEG frame rate, clamped to 1-10.
function frameRate(settings) {
    return Math.round(bounded(settings.fps, 5, 1, 10));
}

// Best display name: the card's custom name, then HA's, then a fallback.
function cameraName(settings, id, index, state) {
    const customName = String(cameraList(settings)[index].name || "").trim();
    return customName || state && state.name || (id ? "Camera " + (index + 1) : "Camera instellen");
}

// JSON fingerprint of names and availability, so changes can be compared cheaply.
function availability(state) {
    if (!state) return "missing";
    if (state.state === "unavailable" || state.state === "unknown") return "unavailable";
    return "available";
}
function displayState(settings) {
    return JSON.stringify(cameras(settings).map((id, index) => {
        const state = validCamera(id) ? retoon.state(id) : null; // null when the id is not a valid camera
        return [cameraName(settings, id, index, state), availability(state)];
    }));
}

// Redraw when a watched camera's name or availability changed.
function cameraChanged() {
    // Native images manage frames and authentication independently of redraws.
    // Ignore token/attribute changes that do not affect our labels or visibility.
    let changed = false;
    contexts.forEach(context => {
        const next = displayState(context.settings);
        if (next !== context.display) {
            context.display = next;
            changed = true;
        }
    });
    if (changed) retoon.update();
}

// Re-subscribe the watch list to exactly the drawn cameras (debounced).
function followCameras() {
    watchTimer = null;
    const ids = new Set();
    contexts.forEach(context => cameras(context.settings).filter(validCamera).forEach(id => ids.add(id)));
    const list = [...ids].sort();
    const key = JSON.stringify(list);
    if (key !== watchKey) {
        watchKey = key;
        retoon.watch(list, cameraChanged);
    }
}

// Record a drawn card so its cameras get watched; subscribe after drawing.
function remember(settings) {
    const key = settingsKey(settings);
    if (!contexts.has(key)) {
        contexts.set(key, { settings, display: displayState(settings) });
        // Subscribe after drawing; one card must not replace another's watch list.
        if (watchTimer === null) watchTimer = setTimeout(followCameras, 0);
    }
}

// Draw one camera panel: the picture with the name and the status over it,
// or a placeholder text when no picture can be shown.
function panel(el, settings, id, index, x, width, height, large) {
    const streaming = large && detailVideo(settings); // MJPEG is a full-screen option only
    const valid = validCamera(id);
    const state = valid ? retoon.state(id) : null;
    const box = el.box({ x, y: 0, w: width, h: height, bg: large ? "background" : "card",
        border: 0, radius: large ? 0 : 16 });
    const name = cameraName(settings, id, index, state);
    // On a tile the picture fills the whole card and the texts are drawn over
    // it; the full screen keeps the texts above and below a fitted picture.
    // The picture is drawn straight on the panel box: the separate image box
    // underneath only repeated the same fill, which costs on a Toon 1.
    const b = imageBorder(settings); // gap between card edge and picture
    const area = large
        ? { x: 8 + b, y: 52 + b, w: Math.max(1, width - 16 - 2 * b),
            h: Math.max(1, height - 86 - 2 * b) }
        : { x: b, y: b, w: Math.max(1, width - 2 * b), h: Math.max(1, height - 2 * b) };
    let drawn = false; // whether a picture (not a placeholder text) was drawn
    if (valid && availability(state) === "available") {
        // ReToon owns authentication, reconnects and visible-image lifecycle.
        // align centers the picture in the panel; on the full screen the area's
        // middle sits 9 px under the panel's (52 above, 34 below), hence the
        // 9 px offset. x and y would be offsets from that spot, not positions.
        const image = { camera: id, w: Math.max(1, Math.min(area.w, 640)),
            h: streaming ? Math.min(area.h, 360) : area.h, align: "center" };
        if (large) image.y = 9;
        if (!large && settings.fill) image.cover = true;
        if (streaming) {
            image.stream = true;
            image.fps = frameRate(settings);
        } else {
            image.every = interval(settings);
        }
        box.image(image);
        drawn = true;
    } else {
        box.text(!valid ? "Kies een camera-entiteit onder Apps" : !state ? "Wachten op camera" : "Camera niet beschikbaar",
            { x: area.x + 20, y: area.y + area.h / 2 - 10, w: Math.max(1, area.w - 40),
                textAlign: "center", color: "muted", font: "small" });
    }
    const status = valid && !state ? "Controleer camerakeuze" : streaming ? "MJPEG · max. " + frameRate(settings) + " fps"
        : "Snapshot · " + interval(settings) + " s";
    if (large) {
        box.icon("mdi:video", { x: 12, y: 10, size: "small", color: "accent" });
        box.text(name, { x: 46, y: 13, w: Math.max(0, width - 58), font: "head" });
        box.text(status, { x: 12, y: height - 26, font: "small", color: "muted" });
    } else if (drawn) {
        // translucent strips in the theme's own background colour keep the name
        // and the status readable over the picture, in Day and in Night
        box.box({ x: area.x, y: area.y, w: area.w, h: 34, bg: "background", opacity: 0.45 });
        box.icon("mdi:video", { x: area.x + 10, y: area.y + 4, size: "small", color: "accent" });
        box.text(name, { x: area.x + 44, y: area.y + 7, w: Math.max(0, area.w - 56), font: "head" });
        box.box({ x: area.x, y: area.y + area.h - 23, w: area.w, h: 24, bg: "background", opacity: 0.45 });
        box.text(status, { x: area.x + 10, y: area.y + area.h - 20, font: "small" });
    } else {
        box.text(name, { x: 12, y: 10, w: Math.max(0, width - 24), font: "head" });
        box.text(status, { x: 12, y: height - 26, font: "small", color: "muted" });
    }
    if (!large) box.onClick(() => {
        // Let the click bubble to ReToon's card, which opens the full screen.
        // Do not redraw here: the selected screen is drawn by that card click.
        selected = { key: settingsKey(settings), index };
    });
}

function draw(el, full, settings) {
    // Include the card's own background/padding and the gap between panels.
    // The tile keeps the standard dark grey card with rounded corners; the
    // full screen is black.
    el.set({ bg: full ? "background" : "card", border: 0, radius: full ? 0 : 16 });
    remember(settings);
    const ids = cameras(settings);
    const focus = selected && selected.key === settingsKey(settings) && selected.index < ids.length
        ? selected.index : 0; // keep the camera the tap chose while the full screen is open
    const shown = full ? [focus] : ids.map((_, index) => index); // panel indexes to draw
    const gap = 12; // pixels between side-by-side panels
    const width = (el.width - gap * (shown.length - 1)) / shown.length;
    shown.forEach((index, column) => panel(el, settings, ids[index], index, column * (width + gap),
        width, Math.max(100, el.height), full));
}

// Forget all cards and watches after a settings change, then redraw.
function follow() {
    selected = null;
    contexts.clear();
    if (watchTimer !== null) clearTimeout(watchTimer);
    watchTimer = null;
    watchKey = "[]";
    retoon.watch([], cameraChanged);
    retoon.update();
}
retoon.tile((el, card) => draw(el, false, card.settings)); // one draw per tile card
retoon.screen((el, card) => draw(el, true, card.settings)); // one draw per full screen
retoon.onSettings(follow);
follow(); // initial draw
