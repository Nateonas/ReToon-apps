# Instructions for AI assistants: writing a ReToon app

You are helping someone write an app for ReToon, an open system for the
Eneco/Quby Toon thermostat display. An app draws a card on a page of the
Toon's touch screen (1024 × 600 on a Toon 2, 800 × 480 on a Toon 1), and
optionally a full screen that opens when the card is tapped. This file is
the complete interface. Do not use anything that is not in it: it will not
exist on the Toon.

The longer guide for people is [docs/writing-apps.md](docs/writing-apps.md).
A complete working app to start from is [docs/example-app](docs/example-app).
Two real apps: [spotenergy](spotenergy) (fetches prices, draws a bar graph)
and [powerflow](powerflow) (Home Assistant entities, moving dots).

## Before opening a pull request

- **The app must have run on a real Toon** (see
  [docs/trying-an-app.md](docs/trying-an-app.md)); on a Toon 2 and a Toon 1
  when possible. `node --check` is not a test of what it shows. If it has
  not run on a Toon, help the person try it first instead of opening the PR.
- **It should be useful for other ReToon users too**, not only for one
  person's own setup: give it settings instead of fixed entities, names or
  addresses.
- **One app or one change per PR.** A change that needs something new in
  ReToon itself (a new `retoon.*` function, a manifest field) is an issue in
  ToonSoftwareCollective/ReToon first, not a PR here.

## Hard rules

1. An app is one folder, `<id>/`, with `manifest.json` and one JavaScript
   file (`main.js`). The folder name equals `"id"`: `[a-z0-9-]`, starting
   with a letter or digit, at most 47 characters.
2. The JavaScript is a plain script run by QuickJS (ES2023). **No `import`,
   `export` or `require`; no second file; no npm packages.** Put everything
   in the one file.
3. **No browser or Node APIs.** There is no DOM, `document`, `window`,
   `fetch`, `XMLHttpRequest`, `WebSocket`, `localStorage`, `Buffer`,
   `process`, `fs`, `Intl`, `TextEncoder`, `atob`/`btoa`, `requestAnimationFrame`
   or canvas. Use only `retoon.*`, the `el` drawing functions below, the
   timers, and standard JavaScript (`JSON`, `Math`, `Date`, `Array`,
   `String`, `RegExp`, `Map`, `Set`, `Promise`, `async`/`await`).
4. Every call into the app (start, a draw function, a callback) must finish
   within **2 seconds**; memory is limited to **24 MB**. Never loop waiting
   for something; use `await` or a timer. From ReToon 1.89 an app has at
   most **64 timers**, **4 fetches at a time** and **64 pictures**; past
   that the call throws a `RangeError`. Clear timers you no longer need.
5. **Never fetch inside a draw function.** Fetch on a timer, keep the result
   in a variable, call `retoon.update()`, and draw from the variable.
6. Draw functions must work with no data yet (show "Loading…" or "-") and
   with missing settings (tell the user what to set under Apps in the web
   interface). `retoon.state()` returns `null` for an unknown entity.
7. No state survives a restart of the screen. There is no storage; settings
   are only written by the web interface. (A retained MQTT message, level 5,
   lasts until the Toon restarts.)
8. Text has no emoji: the font has letters and common symbols only. Icons
   come from `el.icon("mdi:...")`.
9. Raise `"version"` with every change. Set `"api"` to the lowest level that
   has every function the app uses (see the API levels table).

## manifest.json

```json
{
	"id": "bus-times",
	"name": "Bus times",
	"version": "1.0.0",
	"api": 2,
	"main": "main.js",
	"description": "The next departures from your stop.",
	"author": "Your name",
	"tile": { "height": 150 },
	"settings": [
		{ "key": "stop", "label": "Stop code", "type": "text", "default": "" },
		{ "key": "apiKey", "label": "API key", "type": "secret", "default": "" },
		{ "key": "count", "label": "Departures to show", "type": "number", "default": 3 },
		{ "key": "showLine", "label": "Show the line number", "type": "bool", "default": true },
		{ "key": "sensor", "label": "Outside temperature", "type": "entity", "units": ["°C"] }
	]
}
```

Required: `id`, `name`, `version` (`"x.y.z"`), `api` (whole number),
`main`, `description`, `author`. Optional: `tile.height` (card height in
pixels, 60–520, default 150), `settings`, `services` (level 7: the Home
Assistant services the app calls with `retoon.call`, as `"domain.service"`
or `"domain.*"`; list only what it needs, the user sees the list),
`cameras` (level 8: the Home Assistant cameras the app shows with
`el.image({ camera })`, `"camera.door"` or `"camera.*"` for any (level 15: also
`"image.qr"` or `"image.*"`), as when the
user picks the camera in the settings), `cardSettings` (level 10: settings
per card, same format as `settings`, no `secret`; see below).

Setting types: `text`, `secret` (password field), `number`, `bool`,
`entity` (picks one Home Assistant entity id; `units` filters the list),
`entities` (a list of rows `{ entity, ...fields }`; takes `fields` with types
`text`/`number`/`bool`, `max`, `addLabel`, `units`), and from level 9
`color` (a colour list; the value is a colour name or `#rrggbb`, `""` =
the app's own) and `select` (`options`: values or `{ value, label }`; the
value is the chosen one), and from level 17 `location` (a map in the web
interface; the value is `{ lat, lon, source }`, or `""` for Home
Assistant's home location: read that from `zone.home`'s `latitude` and
`longitude`, and `watch` it). Every setting has
`key` and `label`; give a `default`.

Settings per card (level 10): an app placed on several cards (a clock on a
page and on the dimmed home page) can look different on each.
`cardSettings` lists what is set per card, in the card's own editor; the
rest stays in `settings`, set once under Apps. The app reads them from
`card.settings`, which `retoon.tile` and `retoon.screen` give it: the app's
`settings`, with the card's own over them. Draw from `card.settings`, not
`retoon.settings`, for anything that can differ per card.

## The interface

### retoon

```
retoon.tile(fn)            fn(el, card): draw the card. card = the card's JSON from the page;
                           card.settings = the app's settings with this card's own over them (level 10)
retoon.screen(fn)          fn(el, card): draw the full screen (optional; without it a tap does
                           nothing); card = the card that was tapped, as for retoon.tile (level 10);
                           from 1.92 such a card shows small expand arrows in its top right corner
retoon.update()            redraw the card(s) and the open full screen, soon (async)
retoon.settings            object: saved settings over the manifest's defaults, by key
retoon.onSettings(fn)      fn(): the user saved new settings (retoon.settings has them)
retoon.watch(ids, fn)      follow these entity ids; fn(id) when the state or an attribute changes
                           (attributes from level 7; before only the state); replaces the old list
retoon.state(id)           { state, value, unit, name, attributes } | null
                           state: string; value: number or NaN; unit: string | null;
                           name: friendly name; attributes: object (as in Home Assistant)
retoon.fetch(url, opts)    Promise<{ status, text, headers }>; opts: { method, headers,
                           body, timeout, user, password, auth }
                           http/https; body is a string; timeout in s (1-120, default 30);
                           user/password do HTTP authentication, auth is "basic", "digest" or
                           "any" (the default when a user is given); the answer's headers are in
                           headers with names in lower case (both level 4);
                           resolves for every HTTP status, rejects only without an answer;
                           text only (no binary), at most 4 MB
retoon.notify(msg, fn)     banner at the top or popup in the middle; msg: { title, message,
                           level: "info"|"warning"|"alert", icon: "mdi:x", style: "banner"|"popup",
                           timeout: s (0 = until tapped), buttons: [up to 3 labels], sound:
                           "none"|"beep"|"chime"|"alarm"|wav name, volume: 0-100, tag, dismiss,
                           wake }; fn(label) after a button, fn(null) when closed without one.
                           Same tag = replaces the old message. Returns false if msg is no object
retoon.sound(name, volume) "beep" | "chime" | wav name; volume 0-100 optional. From level 17 a
                           name is first looked for as <name>.wav in the app's own folder
                           (PCM WAV, 8/16 bit, 16 kHz is enough), also for notify's sound
retoon.preload(files, opts) level 18: decode pictures of the app's folder ahead at opts
                           { w, h } (as el.image, standard 320 x 240); files a name or list.
                           Then el.image/el.set({ file }) show them at once (animation).
                           Not shown: kept a minute
retoon.publish(topic, payload, opts)
                           MQTT message on the Toon's own broker (level 5); payload a
                           string, or anything else as JSON; opts: { retain }; null
                           payload with retain removes a kept message; no + or # in
                           the topic; returns false if the broker cannot be reached
retoon.subscribe(pattern, fn)
                           fn(topic, payload) for every message on a matching topic
                           (+ and # wildcards; payload is a string, JSON.parse it
                           yourself); kept (retained) messages arrive right away;
                           again with the same pattern replaces fn; at most 32 (level 5)
retoon.unsubscribe(pattern)
retoon.call(service, data, opts)
                           Home Assistant service over the Toon's own connection (level 7):
                           service "domain.service", listed in the manifest's "services";
                           data the service data with entity_id; opts: { response: true } for
                           a service that answers (calendar.get_events, weather.get_forecasts).
                           Promise of the answer (null without one); rejects with the reason,
                           also when the Toon is not connected to Home Assistant. From ReToon
                           1.37 a call waits for the connection (up to a minute); on 1.36 it
                           rejects at once just after a start: retry such a call after a minute
retoon.app                 { id, name, version }
retoon.model               "toon1" | "toon2" (level 17): the Toon 1 has a much louder speaker,
                           the Toon 2 a buzzer
retoon.log(...args)        log line "app <id>: ..." (console.log is the same)
setTimeout, setInterval, clearTimeout, clearInterval
```

Entity ids: any Home Assistant entity (`sensor.x`, `light.y`, ...), MQTT
values as `mqtt.<name>`, and the Toon's own entities, which work without
Home Assistant: `toon.temperature`, `toon.internal_temperature`,
`toon.outside_temperature`, `toon.humidity`, `toon.illuminance`,
`toon.air_quality`, `toon.thermostat`, `toon.boiler_connection`,
`toon.boiler_water`, `toon.return_water`, `toon.flow_setpoint`,
`toon.hot_water_setpoint`, `toon.hot_water`, `toon.max_heating_setpoint`,
`toon.modulation`, `toon.water_pressure`, `toon.fault_code`,
`toon.boiler_fault`, `toon.boiler_message`, `toon.flame`,
`toon.heating_active`, `toon.hot_water_active`, `toon.cooling_active`,
`toon.heat_request`, `toon.cool_request`, `toon.display`, `toon.wifi`.
The boiler's own flags (`toon.flame`, `toon.heating_active`,
`toon.hot_water_active`, `toon.cooling_active`, `toon.boiler_fault`) come
from OpenTherm: with an on/off boiler they are `unavailable`, and
`toon.heat_request` is what the Toon asks for. To act in Home Assistant, use `retoon.call` (level 7) with the
service in the manifest's `services`, and to show a camera `el.image({ camera })`
(level 8) with it in `cameras`; never ask the user for a Home
Assistant token. `retoon.state` of an entity
that is not in a `watch` list may be missing or stale: watch what you show.

The Toon's own MQTT broker (level 5) carries the Toon's state as retained
JSON: `retoon/climate`, `retoon/voc`, `retoon/boiler` (fields such as
`hvac`, `target`, `room`, `preset`, `heat`), `retoon/display`; and takes
commands: `retoon/boiler/set` with `"target 20.5"`, `"hvac heat"`,
`"hvac off"`, `"preset comfort"` (`home`, `sleep`, `away`) or
`"program resume"`; `retoon/display/set` with `"ON"`, `"OFF"` or 0-100;
`retoon/notify/set` with the JSON of `retoon.notify`; `retoon/ui/set` with
`"view 2"` or `"wake"`. For data of its own, an app uses topics under
`app/<its id>/`. Devices on the network can use the same broker when the
user opened it to the network. Only command the thermostat when that is what
the user set the app up to do.

### Drawing

A draw function gets `el`, an empty area. Every function below returns a new
`el` for what it drew, so you can draw inside a box. Coordinates are pixels
of a 1024-wide screen; the Toon scales them. `(0, 0)` is the area's top
left. Everything drawn before is removed when the app is drawn again.

```
el.width, el.height                  size of the area (card: card minus 12 px padding;
                                     full screen: about 990 x 520)
el.box(opts)                         rectangle
el.text(string, opts)                text; opts.font, opts.textAlign ("left"|"center"|"right", needs w)
el.button(label, opts, fn)           button, 48 high; fn() on tap
el.icon("mdi:name", opts)            Material Design icon; opts.size "small"(26) | "mid"(32) | "big"(48)
el.circle(opts)                      opts.x, opts.y = centre, opts.r = radius (also in
                                     el.set from level 9)
el.arc(opts)                         part of a ring as one object (level 12): x, y = centre,
                                     r = middle of the band (50), width (8), start/end in
                                     degrees (0 right, clockwise; 180-360 = upper half, the
                                     default); color, opacity, rounded (false); el.set
                                     changes any of them. Use it for meters, not many lines
el.line([x1, y1, x2, y2, ...], opts) polyline, at least 2 points (4 numbers); opts.width (2)
el.flow(opts)                        dots moving x1,y1 -> x2,y2 by themselves; opts.speed px/s
                                     (negative: the other way, 0: still), gap (30), size (8)
el.time(opts, fn)                    time picker (hour + minute wheels); opts.value "HH:MM",
                                     step (minutes, a divisor of 60; default 1), rows (1-7,
                                     default 3), font; fn("HH:MM") after a wheel is turned
el.image(opts)                       picture from a URL (level 6): JPEG (not progressive) or PNG;
                                     opts.url, user, password, auth, headers (as fetch), x, y,
                                     w, h (fitted, standard 320 x 240), align, radius, every
                                     (refetch every that many s, at least 2, while shown);
                                     level 8: camera ("camera.x", in the manifest's "cameras",
                                     no token, instead of url), stream (MJPEG, from a camera or
                                     a url), fps (1-10, default 5); a stream runs only while
                                     shown. Keep streams small (640 x 360): a Toon 1 manages
                                     about 4 frames a second. From 1.39 progressive
                                     JPEGs work too; level 11 (ReToon 1.59) also decodes GIFs,
                                     including animation, through the same image function.
                                     Level 18: file ("cat.png", "frames/cat1.png") instead of
                                     url: JPEG/PNG/GIF from the app's own folder, no network,
                                     max 8 MB; el.set({ file }) swaps it (see retoon.preload)
el.onClick(fn)                       fn() when tapped
el.set(opts)                         change in place: any option, a text's { text },
                                     a flow's { speed, color }, a time picker's { value }
                                     (no fn call); cheap, no redraw of the rest.
                                     Level 9: a line's { points, width, color };
                                     a circle's { x, y, r } (centre, as el.circle).
                                     Level 9: on the el that the tile fn gets,
                                     { bg, border, borderColor, radius } style the
                                     whole card (standard: dark grey); on the screen
                                     fn's el, the whole screen. Set it on every drawing
```

Options: `x`, `y`, `w`, `h`; `align` (`top-left`, `top-mid`, `top-right`,
`left-mid`, `center`, `right-mid`, `bottom-left`, `bottom-mid`,
`bottom-right`; then `x`, `y` are an offset); `color` (text, icon, line);
`bg` (fill); `opacity` (0–1); `radius`; `border` (width); `borderColor`;
`font`: `small` (16 px), `body` (19, default), `head` (22, semibold), `mid`
(34), `big` (78, light).

Colours: `"#rrggbb"`, or better a theme name: `text`, `muted`, `accent`,
`ok`, `warn`, `bad`, `card`, `background`. The screen background is black;
cards are dark grey (`card`).

### API levels (the manifest's "api")

- 1: `retoon.tile`, `screen`, `update`, `settings`, `onSettings`, `fetch`,
  `app`, `log`, timers; `el.box`, `text`, `button`, `onClick`, `width`,
  `height`.
- 2: adds `retoon.watch`, `retoon.state`, `el.icon`, `el.circle`, `el.line`,
  `el.flow`, `el.set`.
- 3 (ReToon 1.15): adds `retoon.notify`, `retoon.sound`. Use a `tag` for
  messages that can repeat, and sounds only for what needs attention.
- 4 (ReToon 1.19): `retoon.fetch` gains `user`, `password` and `auth` for HTTP
  authentication (basic/digest), and returns the answer's `headers`; `el.time`
  adds a time picker.
- 5 (ReToon 1.20): `retoon.publish`, `retoon.subscribe`, `retoon.unsubscribe`
  (MQTT on the Toon's own broker).
- 6 (ReToon 1.33): `el.image`, a JPEG or PNG from a URL (camera snapshots;
  keep them about 640 pixels wide).
- 7 (ReToon 1.36): `retoon.call` and the manifest's `services`;
  `retoon.watch` also reports attribute changes.
- 8 (ReToon 1.39): `el.image` with `camera` (the manifest's `cameras`),
  `stream` (MJPEG) and `fps`.
- 9 (ReToon 1.40): `el.set({ bg })` on the tile's own `el` colours the whole
  card; `el.set({ points })` moves a line (a hand, a needle); `el.set` keeps
  a circle's `x`, `y` as its centre; setting types `color` and `select`;
  colours may also be the dashboard's names (`red`, `teal`, `white`...).
- 10 (ReToon 1.50): the manifest's `cardSettings`: settings per card, in
  `card.settings`; `retoon.screen`'s fn gets the tapped card too.
- 11 (ReToon 1.59): `el.image` also decodes GIF pictures, including animation.
- 12 (ReToon 1.66): `el.arc`, a part of a ring as one object.
- 15 (ReToon 1.93): `el.image({ camera })` also takes a Home Assistant image
  entity (`image.*`, in the manifest's `cameras`), as a still picture.
- 16 (ReToon 1.95): `el.qr({ text, w, x, y, align })`, a QR code of a text
  drawn by the Toon (a guest WiFi code: `WIFI:T:WPA;S:<name>;P:<password>;;`).
- 17 (ReToon 1.98): an app's own sounds (`retoon.sound("name")` and the
  `sound` of `retoon.notify` play `name.wav` from the app's folder);
  `retoon.model` (`"toon1"` or `"toon2"`); setting type `location` (a map).
- 18 (ReToon 1.102): pictures from the app's own folder: `el.image({ file })`,
  `el.set({ file })` to swap one, `retoon.preload(files, { w, h })` to decode
  ahead (an animation of separate pictures, fully offline).

## The shape of an app

```js
// <What the app does, in a sentence or two.>

const S = () => retoon.settings;

let data = null;	// the last good result
let error = "";		// why the last fetch failed

async function load() {
	if (!S().stop) { error = "Set the stop code under Apps in the web interface"; retoon.update(); return; }
	try {
		const r = await retoon.fetch("https://example.org/api?stop=" + encodeURIComponent(S().stop), { timeout: 30 });
		if (r.status !== 200) throw new Error("HTTP " + r.status);
		data = JSON.parse(r.text);
		error = "";
	} catch (e) {
		error = "Could not load: " + e.message;
		retoon.log(error);
	}
	retoon.update();
}

function drawTile(el) {
	if (!data) {
		el.text(error || "Loading…", { align: "center", color: error ? "bad" : "muted" });
		return;
	}
	el.text("...", { x: 0, y: 0, font: "head" });
}

retoon.tile(drawTile);
retoon.onSettings(() => load());
load();
setInterval(load, 5 * 60 * 1000);
```

For an app that shows entities instead: call `retoon.watch([...ids],
() => retoon.update())` at start and again in `onSettings`, and read
`retoon.state(id)` in the draw function.

## Layout hints

- The default card is about 490 × 150 in a two-column page (area about
  466 × 126). Design for `el.width`/`el.height`, not fixed sizes, because
  cards can be full width or taller.
- One clear value on the card, details on the full screen. Big numbers use
  `font: "mid"` or `"big"`; labels `muted`.
- Leave about 8–12 px between elements. Touch targets at least 48 px.
- For bars or graphs, compute positions from `el.width`/`el.height`.
- Avoid hundreds of elements; one `el.line` with many points is cheaper than
  many lines. Something that turns (a clock's hand, a needle) is one
  `el.line`, moved with `el.set({ points })` (level 9). Things that change often: `el.set`, not `retoon.update()`.

## Check before you hand it over

- [ ] Folder name = `id`; `version` raised; `api` matches the functions used.
- [ ] No `import`/`require`/`fetch(`/`document`/`window`/`localStorage` in the code.
- [ ] `python3 tools/build-index.py --check <folder>` prints `ok`.
- [ ] `node --check <folder>/main.js` passes (if node is available).
- [ ] Works without settings filled in and before data arrives.
- [ ] Fetches are on a timer, not in draw functions; errors are shown on the card.
- [ ] `onSettings` reloads or redraws.

## Trying it on a Toon

If you can run commands and the user gives you the Toon's address and SSH
access (user `root`), install it with:

```sh
tools/push-app.sh <toon address> <app folder>
```

Otherwise give the user that command, or the manual steps in
[docs/trying-an-app.md](docs/trying-an-app.md). Then the user adds an App
card to a page in the web interface. If the card shows an error, ask the
user for its text and fix the code. To see `retoon.log` output, the screen
program has to run by hand, see that same file.

## Publishing

When it works, the app goes into the catalogue by a pull request that adds
its folder at the top level of this repository (see [README.md](README.md)).
