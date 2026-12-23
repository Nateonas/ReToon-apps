# Writing an app

An app is a folder with a `manifest.json` and one JavaScript file. It draws
its own card on a page of the Toon's screen, and optionally a full screen
that opens when the card is tapped.

The quickest start is to copy [`example-app`](example-app) and change it.
Using an AI assistant? Point it at [`AGENTS.md`](../AGENTS.md), see
[Using AI](#using-ai) below.

## Where it runs

Apps run inside the Toon's screen program, in QuickJS (modern JavaScript,
ES2023). Each app has its own JavaScript runtime:

- 24 MB of memory, and at most 2 seconds for each call into the app.
- From ReToon 1.89: at most 64 timers, 4 `retoon.fetch` requests at a time
  and 64 pictures (`el.image`) per app, and 32 different pictures on the
  whole Toon (64 from ReToon 1.102). Past a limit the call throws an error (a `RangeError`), so the
  app can catch it. Pictures are decoded one at a time on a Toon 1 and two at
  a time on a Toon 2; the others wait their turn.
- One file of code: there is no `import`, `require` or `export`, and no
  second file can be loaded.
- No browser: no DOM, no `window`, no `fetch`, no `localStorage`, no `Intl`.
  An app cannot reach files or start programs. It has only what is listed
  below.
- The Toon has one slow CPU core. Drawing costs real time, see
  [Drawing efficiently](#drawing-efficiently).

## The folder

```
my-app/
  manifest.json
  main.js
```

The folder name is the app's `id`: lower case letters, digits and `-`.

### manifest.json

```json
{
	"id": "my-app",
	"name": "My app",
	"version": "1.0.0",
	"api": 2,
	"main": "main.js",
	"description": "One or two sentences. Shown in the web interface, above the settings.",
	"author": "Your name",
	"tile": { "height": 150 },
	"settings": [
		{ "key": "entity", "label": "Temperature sensor", "type": "entity", "units": ["°C"] },
		{ "key": "title", "label": "Title", "type": "text", "default": "Outside" },
		{ "key": "warn", "label": "Warn above (°C)", "type": "number", "default": 25 },
		{ "key": "big", "label": "Big numbers", "type": "bool", "default": true }
	]
}
```

| Field | |
|---|---|
| `id` | The folder name |
| `name` | Shown in the web interface and above the full screen |
| `version` | `"1.2.3"`. Raise it with every change: the Toons offer an update when the catalogue's version is higher |
| `api` | The level of the interface the app needs, see [API levels](#api-levels) |
| `main` | The code file, in the folder |
| `description`, `author` | Shown in the web interface |
| `tile.height` | The card's height in screen pixels (60–520, default 150). A page can override it with `"height"` on the card |
| `tile.bleed` | `true` (level 19): on a page of its own the app draws to the edges of the screen, see [A whole screen](#a-whole-screen) |
| `settings` | What the user can set in the web interface, see below |
| `services` | The Home Assistant services the app calls with `retoon.call` (level 7), for example `["media_player.join", "media_player.unjoin"]`, or `["media_player.*"]` for a whole domain. Other services are refused. The web interface shows the list with the app, also before it is installed, so list only what the app needs |
| `cameras` | The Home Assistant cameras the app shows with `el.image({ camera })` (level 8), for example `["camera.door"]`, or `["camera.*"]` for any camera, as when the user picks it in the settings. From level 15 also Home Assistant image entities, `"image.guest_wifi"` or `"image.*"` for any. Other cameras and images are refused; the web interface shows the list with the app |
| `cardSettings` | Settings per card (level 10), see [Settings per card](#settings-per-card) |

### Settings

The web interface makes a form from `settings`. The values are in
`retoon.settings`, by `key`: the saved value, or the `default`.

| `type` | Input | Value |
|---|---|---|
| `text` | A text field | string |
| `secret` | A password field, for tokens and keys | string |
| `number` | A number field | number |
| `bool` | A check box | `true` / `false` |
| `entity` | One entity, picked from Home Assistant | entity id, e.g. `"sensor.outside"` |
| `entities` | A list of entities, each with extra `fields` (`text`, `number` or `bool`); also `max` and `addLabel` | `[{ "entity": "...", <field keys> }]` |
| `color` | A colour list (white, red, teal…, or an own colour); level 9 | a colour name or `"#rrggbb"`, `""` for Standard (the app's own): give it straight to `color` or `bg` |
| `select` | A list to choose from; `options`: values (`["small", "large"]`) or `[{ "value": "small", "label": "Small" }]`; level 9 | the chosen value, a string |
| `location` | A map: Home Assistant's home location as the default, this device's location (the browser asks), or a place tapped on the map; level 17 | `{ lat, lon, source }` (`source` `"browser"` or `"map"`), or `""`: follow Home Assistant's home location, which the app reads from `zone.home` (`attributes.latitude`, `attributes.longitude`; `watch` it) |
| `list` | A list of entries the user adds and removes, each with its own `fields`; level 19, see [Repeated settings](#repeated-settings) | `[{ <field keys> }]` |

`units` (with `entity` and `entities`) limits the picker to entities in those
units, e.g. `["W", "kW"]`. See `powerflow/manifest.json` for an `entities`
setting with fields.

From level 14, a long list of settings can be put in order (in `settings`
and in `cardSettings`):

- `{ "type": "section", "label": "Camera", "collapsed": true }` starts a
  group under a heading, up to the next section. The heading folds the
  group open and shut; `collapsed` starts it shut. A section has no `key`
  and no value.
- `"showIf": { "kind": "camera" }` on a setting shows it only while the
  setting `kind` has that value. A list allows more values
  (`{ "kind": ["camera", "mosaic"] }`), and with more keys all must match.
  `true`/`false` work for a `bool`. On a section it hides the whole group.
  In `cardSettings` it may also name one of the app's own `settings`.
  A hidden setting keeps its value.

```json
"cardSettings": [
	{ "key": "kind", "label": "Card type", "type": "select", "options": ["sensor", "camera"], "default": "sensor" },
	{ "type": "section", "label": "Camera", "showIf": { "kind": "camera" } },
	{ "key": "camera", "label": "Camera", "type": "entity", "default": "" }
]
```

Older ReToon versions show a section as an empty field, so an app that uses
them needs `"api": 14`.

### Repeated settings

A setting of type `list` (level 19, in `settings` and in `cardSettings`)
repeats a small form for every entry the user adds, for example news
sources, cameras or places:

```json
{ "key": "feeds", "label": "Sources", "type": "list", "default": [], "max": 10,
  "addLabel": "Add a source", "itemLabel": "name", "fields": [
	{ "key": "name", "label": "Name", "type": "text" },
	{ "key": "url", "label": "Address", "type": "text" },
	{ "key": "kind", "label": "Kind", "type": "select", "options": ["rss", "p2000"], "default": "rss" },
	{ "key": "radius", "label": "Radius (km)", "type": "number", "default": 10, "showIf": { "kind": "p2000" } }
] }
```

The app gets a list of objects:
`[{ "name": "NOS", "url": "https://...", "kind": "rss", "radius": 10 }]`.

- `fields` are settings as above, of any type but `list`, `entities` and
  `section`. `showIf` looks at the fields of the entry first, then at the
  settings around the list.
- `itemLabel` is the key of the field that names an entry in the web
  interface; without it (or while it is empty) entries have a number.
- `max` is the most entries (standard 50), `addLabel` the text of the button.
- An entry saved before you added a field does not have that field until
  the user saves again: `item.radius ?? 10`.

### Settings per card

An app can be placed on more than one card, for example a clock on a page
and another on the dimmed home page. With `cardSettings` (level 10) each
card can look different: what it lists is set in the card's own editor (on
the page, not under Apps), the same types as `settings` except `secret`.

```json
"settings": [
	{ "key": "calendar", "label": "Calendar", "type": "entity", "default": "" }
],
"cardSettings": [
	{ "key": "face", "label": "Clock face", "type": "select", "options": ["analog", "digital"], "default": "analog" },
	{ "key": "color", "label": "Colour", "type": "color", "default": "" }
]
```

The app reads them from `card.settings` in `retoon.tile((el, card) => ...)`
and `retoon.screen((el, card) => ...)` (the card that was tapped):
`retoon.settings` with this card's values over them. So use
`card.settings.face` and `card.settings.calendar`; `retoon.settings` has
only what is the same for every card.

## The code

A card showing one temperature:

```js
const S = () => retoon.settings;

function draw(el) {
	const st = retoon.state(S().entity);
	const v = st ? st.value : NaN;
	el.text(S().title, { x: 0, y: 0, color: "muted" });
	el.text(isFinite(v) ? v.toFixed(1) + " °C" : "-", {
		align: "center", font: S().big ? "big" : "mid",
		color: v > S().warn ? "bad" : "text" });
}

function follow() {
	retoon.watch([S().entity], () => retoon.update());
}

retoon.tile(draw);
retoon.onSettings(() => { follow(); retoon.update(); });
follow();
```

The file runs once when the screen starts. It registers draw functions and
starts timers; the screen calls the draw functions whenever the card has to
be drawn.

### retoon

| | |
|---|---|
| `retoon.tile(fn)` | `fn(el, card)` draws the card. `card` is the card's configuration from the page (`{ type, app, height, ... }`); from level 10 `card.settings` is the app's settings with this card's own over them (see [Settings per card](#settings-per-card)) |
| `retoon.screen(fn)` | `fn(el, card)` draws the full screen. Without it, tapping the card does nothing. The screen has the app's name and a Close button above the drawing area. From ReToon 1.92 a card that opens a screen shows small expand arrows in its top right corner, in the card's edge; keep the very corner free. `card` (level 10): the card that was tapped, with its `settings` as for `retoon.tile` |
| `retoon.update()` | Draw the card(s) and the open full screen again, soon (not during this call) |
| `retoon.settings` | The settings: saved values over the manifest's defaults |
| `retoon.onSettings(fn)` | `fn()` is called after the user saved new settings; `retoon.settings` already has them |
| `retoon.theme` | `"day"` or `"night"`: the theme the screen shows now (Screen, Theme). For an app's own colours that have no theme name: `const gas = retoon.theme === "day" ? "#b35c00" : "#ff9800"`. When the theme switches, the cards are made again, so the app draws again with the new value. Level 13 |
| `retoon.watch(ids, fn)` | Keep these entities up to date: Home Assistant entities, `mqtt.*` and the Toon's own `toon.*`. `fn(id)` is called when the state or an attribute of one changes (attributes from level 7, before only the state). A new call replaces the list |
| `retoon.state(id)` | `{ state, value, unit, name, attributes }`, or `null` when unknown. `state` is the text, `value` the state as a number (`NaN` if it is not one), `unit` the unit or `null`, `name` the friendly name. Only entities in a `watch` list are kept up to date |
| `retoon.fetch(url, opts)` | http or https. `opts`: `method`, `headers` (object), `body` (string), `timeout` (seconds, 1–120, default 30), and for HTTP authentication `user`, `password` and `auth` (`"basic"`, `"digest"` or `"any"`, the default when a user is given). A Promise of `{ status, text, headers }` (`headers`: the answer's, names in lower case; level 4). It resolves for every HTTP status (check `status`) and rejects only when there was no answer. At most 4 MB |
| `retoon.notify(msg, fn)` | Show a message on the Toon: a banner at the top, or a popup in the middle (see [Notifications](#notifications)). `fn(button)` is called with the label of the tapped button, or with `null` when the message was closed without one. Returns `false` when `msg` is not an object |
| `retoon.sound(name, volume)` | Play `"beep"`, `"chime"` or a WAV file from the Toon's sound folder. `volume` 0–100 is optional (default: the Toon's sound setting). From level 17 `name` is first looked for as `name.wav` in the app's own folder (PCM WAV, 8 or 16 bit; 16 kHz is enough), and so is the `sound` of `retoon.notify` |
| `retoon.preload(files, opts)` | Level 18: decode pictures from the app's own folder ahead, at the size `el.image` will show them: `files` a name or a list of names, `opts` `{ w, h }` as given to `el.image` (standard 320 × 240). Then `el.image({ file })` and `el.set({ file })` show them at once, for an animation made of separate pictures. A preloaded picture that is not shown is kept for a minute |
| `retoon.model` | `"toon1"` or `"toon2"` (level 17). The Toon 1 has a much louder speaker than the Toon 2's buzzer: an alarm at volume 100 on a Toon 2 sounds about like 45 on a Toon 1 |
| `retoon.publish(topic, payload, opts)` | Send an MQTT message on the Toon's own broker (see [MQTT](#mqtt-on-the-toon)). `payload`: a string, or anything else as JSON; `opts`: `{ retain }`. Returns `false` when the broker cannot be reached. Level 5 |
| `retoon.subscribe(pattern, fn)` | `fn(topic, payload)` for every message on a topic that matches (`+` and `#` as in MQTT); `payload` is a string. Kept (retained) messages arrive right away. A second call with the same pattern replaces `fn`; at most 32 per app. Level 5 |
| `retoon.unsubscribe(pattern)` | Stop that subscription. Level 5 |
| `retoon.call(service, data, opts)` | Call a Home Assistant service over the Toon's own connection, so the app needs no token: `retoon.call("media_player.volume_set", { entity_id: "media_player.kitchen", volume_level: 0.3 })`. The service must be in the manifest's `services`. `opts`: `{ response: true }` for a service that answers, such as `calendar.get_events` or `weather.get_forecasts`. A Promise of the answer (`null` without one); it rejects with Home Assistant's reason, or when the Toon is not connected to it. From ReToon 1.37 a call made while the connection is not up yet (just after a start, or during a short drop) waits for it, up to a minute. ReToon 1.36 rejects such a call at once, so an app that calls at start should try again after a minute when it fails. Level 7 |
| `retoon.app` | `{ id, name, version }` |
| `retoon.log(...)`, `console.log(...)` | Print to the screen program's output, see [trying-an-app.md](trying-an-app.md) |
| `setTimeout`, `setInterval`, `clearTimeout`, `clearInterval` | As in a browser |

### MQTT on the Toon

Every ReToon from 1.20 on has its own MQTT broker. The Toon puts its state
there, each as one JSON object, kept (retained) so a new subscriber gets it
at once:

| Topic | What |
|---|---|
| `retoon/climate` | `temperature`, `humidity`, `illuminance` |
| `retoon/voc` | the air-quality sensor: `index`, `quality` (`good`, `fair`, `moderate`, `poor`) and more (Toon 2) |
| `retoon/boiler` | the thermostat and boiler: `hvac` (`heat`/`off`), `target`, `room`, `preset`, `heat` (1 while heating), `link`, `message` and more |
| `retoon/display` | `{ "on": true, "brightness": 80 }` |
| `retoon/notify/event` | a tap on a message on the screen |

and takes commands:

| Topic | Payload |
|---|---|
| `retoon/boiler/set` | `"target 20.5"`, `"hvac heat"`, `"hvac off"`, `"preset comfort"` (`home`, `sleep`, `away`), `"program resume"` |
| `retoon/display/set` | `"ON"`, `"OFF"` or a brightness 0–100 |
| `retoon/notify/set` | the JSON of `retoon.notify` |
| `retoon/ui/set` | `"view 2"` (show that page) or `"wake"` |

For data of its own an app uses topics under `app/<its id>/`, for example
to share a value with another app. When the user opened the broker to the
network, devices and scripts can use the same topics. Only command the
thermostat when that is what the user set the app up for.

```js
let room = null;
retoon.subscribe("retoon/boiler", (topic, payload) => {
	room = JSON.parse(payload).room;
	retoon.update();
});
retoon.tile(el => {
	el.text(room === null ? "-" : room.toFixed(1) + " °C", { font: "mid" });
	// a button that sets the thermostat
	el.button("21 °C", { x: 0, y: 60 }, () => retoon.publish("retoon/boiler/set", "target 21"));
});
```

A retained message lasts until the Toon restarts. An app also receives the
messages it sends itself when it subscribed to their topic.

### Notifications

`retoon.notify` takes the same message as Home Assistant sends to the Toon:

```js
retoon.notify({ title: "Cheap hour", message: "Electricity is cheapest from 14:00.",
	icon: "mdi:flash", tag: "cheap" });

retoon.notify({ title: "Bin day", message: "Put the green bin out tonight.",
	level: "warning", buttons: ["Done", "Remind me later"], tag: "bins" },
	button => retoon.log("answer: " + button));	// "Done", "Remind me later" or null
```

| Field | |
|---|---|
| `title`, `message` | The text; a message alone is fine |
| `level` | `"info"` (default), `"warning"` or `"alert"`: colour, icon and default sound |
| `icon` | An `mdi:` icon instead of the one for the level |
| `style` | `"banner"` or `"popup"`. Default: a popup for an alert, with buttons or with `timeout` 0, a banner otherwise |
| `timeout` | Seconds until it goes by itself, 0 = until tapped. Default 10 for a banner, 0 for a popup |
| `buttons` | Up to three labels (popup only) |
| `sound` | `"none"`, `"beep"`, `"chime"`, `"alarm"` (repeats while the popup is open) or a WAV file name. Default: none for info, beep for a warning, chime for an alert |
| `volume` | 0–100 |
| `tag` | A new message with the same tag replaces the old one; `{ tag: "bins", dismiss: true }` takes it away |
| `wake` | `false`: a dimmed screen stays dimmed |

A banner that is tapped opens as a popup. Use a `tag` for anything that can
come again, so the Toon shows the newest one instead of a pile, and keep
sounds for what really needs attention: the Toon hangs on a wall in
someone's living room.

### Drawing

A draw function gets `el`, an empty area. Everything drawn on it, or on
anything drawn on it, is an `el` again, so you can draw inside a box.
Positions are in pixels of the screen as if it is 1024 wide; on a Toon 1
(800 wide) everything is scaled. `(0, 0)` is the top left of the area.

| | |
|---|---|
| `el.width`, `el.height` | The size of the area. A card's area is the card minus 12 px padding; the full screen's area is about 990 × 520 |
| `el.box(opts)` | A rectangle, for backgrounds, bars and groups |
| `el.text(string, opts)` | Text. `font`, `textAlign` (`left`, `center`, `right`; needs `w`) |
| `el.button(label, opts, fn)` | A button, 48 px high; `fn()` on a tap |
| `el.icon("mdi:name", opts)` | A [Material Design icon](https://pictogrammers.com/library/mdi/); `size`: `small` (26 px), `mid` (32), `big` (48); from level 14 also a number: `96` and `144` give large icons (for a weather symbol or a status on a page of its own), a smaller number the nearest of the three |
| `el.circle(opts)` | `x`, `y` are the centre, `r` the radius; from level 9 `el.set({ x, y, r })` keeps them that (before, `el.set` took `x`, `y` as its top left) |
| `el.arc(opts)` | A part of a ring, drawn as one object: a meter's band, the filled part of a gauge, a progress ring. `x`, `y` its centre, `r` the middle of the band (default 50), `width` the band (default 8), `start` and `end` in degrees: 0 is to the right and it goes clockwise, so 180 to 360 is the upper half ring (the default) and 0 to 360 a whole ring; `end` at or before `start` shows nothing. `color` (default `accent`), `opacity` (0–1), `rounded: true` for round ends (default square). `el.set` changes any of these and keeps the others: `fill.set({ end: 180 + 180 * fraction })` moves a meter's fill. Much lighter than building a ring from many short lines, which is slow on a Toon 1. Level 12 |
| `el.line([x1, y1, x2, y2, ...], opts)` | A line through these points (at least two), with round ends; `width` (default 2), `color`, `opacity`. From level 9 `el.set({ points: [...] })` moves it: a clock's hand or a meter's needle is one line, moved by giving its new end points |
| `el.flow(opts)` | Dots moving from `x1, y1` to `x2, y2` by themselves; `speed` in pixels a second (below 0 the other way, 0 still), `gap` (30), `size` (8), `color` |
| `el.time(opts, fn)` | A time picker: an hour wheel and a minute wheel the user scrolls. `value` (`"HH:MM"`), `step` (minutes between the minute wheel's entries, a divisor of 60, default 1), `rows` (visible rows, 1–7, default 3), `font`. `fn("HH:MM")` is called after the user turns a wheel |
| `el.image(opts)` | A picture from a URL: a JPEG (baseline, not progressive) or PNG, for example a camera snapshot. `url`, and for the request `user`, `password`, `auth`, `headers` as with `retoon.fetch`; `x`, `y`, `w`, `h` (fitted into `w` × `h` without growing, standard 320 × 240), `align`, `radius`; `every`: fetch a new one that often (seconds, at least 2) while it is on the screen. A picture is kept per URL and size, so drawing again shows it at once. Keep pictures small (640 pixels wide is plenty). Level 6. From level 8: `camera: "camera.door"` instead of `url`, a Home Assistant camera over the Toon's own connection, with no token (it must be in the manifest's `cameras`); `stream: true` for moving MJPEG video, from a `camera` or from a `url` that gives `multipart/x-mixed-replace`; `fps` at most that many frames a second (1–10, default 5). A stream runs only while the picture is on the screen. A 640 × 360 stream is about what a Toon manages: a Toon 2 shows 5 frames a second of it, a Toon 1 about 4. From ReToon 1.39 progressive JPEGs work too. From level 11 (ReToon 1.59), GIF pictures work too, including animated GIFs, through the same image function. GIF animation does not require an MJPEG stream. Cameras that Home Assistant only has as WebRTC (newer Google Nest cameras) give no picture. From level 15, `camera` may also be a Home Assistant image entity (`"image.guest_wifi"`: a WiFi QR code, a vacuum's map), fetched the same way, always as a still picture. From level 13, `cover: true` fills the whole area (`w` × `h`) and cuts off what sticks out, around the middle, instead of fitting the whole picture inside it. From level 18, `file: "cat.png"` instead of `url`: a JPEG, PNG or GIF (also animated) from the app's own folder, without network; `"frames/cat1.png"` for a subfolder (letters, digits, `-`, `_` and `.`; up to 8 MB). `el.set({ file: "cat2.png" })` on such a picture shows another one in its place (see `retoon.preload`) |
| `el.qr(opts)` | A QR code of a text, drawn by the Toon itself: `text` (1–1024 bytes, required), `w` (the whole square, standard 200), `x`, `y`, `align`. Always dark on white with a quiet zone around it, so phones can scan it on any card colour. For a guest WiFi code, build `WIFI:T:WPA;S:<network name>;P:<password>;;` from a `text` setting and a `secret` one (put a `\` before any `\`, `;`, `,`, `:` or `"` in the name and password). Throws on a missing or too long text. Level 16 |
| `el.onClick(fn)` | `fn()` when it is tapped |
| `el.set(opts)` | Change something already drawn: its options, a text's `text`, a flow's `speed` or `color`, a time picker's `value` (without calling its `fn`). From level 9, on the `el` that `retoon.tile` gives: `bg`, `border`, `borderColor` and `radius` style the whole card (it is dark grey otherwise), for example `el.set({ bg: "#1d4e89" })`; on the `el` of `retoon.screen` the whole screen. Set it on each drawing: a drawing without it shows the standard colour again |

Options:

| | |
|---|---|
| `x`, `y` | The position. With `align`, the offset from that spot |
| `w`, `h` | The size; without it, a text or icon is as large as it needs |
| `align` | `top-left`, `top-mid`, `top-right`, `left-mid`, `center`, `right-mid`, `bottom-left`, `bottom-mid`, `bottom-right`, within the parent |
| `color` | Text, icon and line colour |
| `bg` | Background colour |
| `opacity` | 0–1 |
| `radius`, `border`, `borderColor` | Rounded corners, a border |
| `font` | `small` (16 px), `body` (19, the default), `head` (22, semibold), `mid` (34), `big` (78, light) |

Colours are `"#rrggbb"` or a theme name: `text`, `muted`, `accent`, `ok`,
`warn`, `bad`, `card`, `background`. The theme names follow the Toon's
colours, so use them where you can. From level 9 also the names the
dashboard and a `color` setting use: `white`, `grey`, `red`, `orange`,
`amber`, `yellow`, `green`, `teal`, `cyan`, `blue`, `purple`, `pink` (and
the other Home Assistant colour names).

The font has Latin, Greek and Cyrillic letters and the usual symbols
(`°`, `€`, `–`, `…`), but no emoji.

### A whole screen

A card that has a page without the navigation bar to itself (or the dimmed
page) and fills it, 12 columns by 8 rows, gets the whole screen from ReToon
1.119 on: no margins around it and no rounded corners. The 12 px padding
stays, so text does not end up against the edge. An app that wants to draw to
the edges themselves, a picture for example, has `"bleed": true` in its
manifest's `tile` (level 19); its area is then the whole screen, 1024 × 600.
Everywhere else its card looks as any other, with padding. Always use
`el.width` and `el.height`; the size tells which of the two it is.

### Drawing efficiently

`retoon.update()` throws away everything drawn before and calls the draw
functions again. That is fine every few seconds. For something that changes
several times a second, keep the element and change it with `el.set`:

```js
let clock = null;	// the text element of the last drawing

function tick() {
	if (clock) clock.set({ text: new Date().toTimeString().slice(0, 8) });
}
retoon.tile(el => {
	clock = el.text("", { align: "center", font: "mid" });
	tick();
});
setInterval(tick, 1000);
```

Other tips:

- Fetch in the background (on a timer) and keep the result in a variable;
  draw from that variable. Never fetch inside a draw function.
- Call `retoon.update()` once after a change, not once per value.
- Keep drawings small: a few dozen elements, not hundreds. For a bar graph,
  one `el.box` per bar is fine.

### Errors

When the code throws while starting or drawing, the card shows the error
instead. A failing fetch rejects its Promise: catch it, and draw a message
from a variable.

## A program of its own

Most apps need only JavaScript. For something that cannot be done with it, such
as a game, an app can bring a program that runs directly on the Toon, next to
ReToon (level 20, ReToon 1.120 and later). [doom](../doom) is an example.

The app stays an ordinary app folder, with a `package.txt` next to the
manifest: one line per Toon model the program is for.

```
toon1 <sha256> <bytes> <address of a .tar.gz>
toon2 <sha256> <bytes> <address of a .tar.gz>
```

- The archive must be on `https://github.com/ToonSoftwareCollective/`, at most
  20 MB. ReToon refuses any other place, and an archive with another checksum.
  So open an issue or a pull request first: the program, with its source and
  licences, gets a place there after it has been read.
- The archive has one folder with an `install.sh` in it. ReToon unpacks it in
  memory and runs `install.sh` with `TOON_APP` set to the app's id, also for an
  update; `install.sh remove` runs from `/mnt/data/<id>` when the app is removed. It installs in
  `/mnt/data/<id>` and nowhere else, apart from a start script in
  `/mnt/data/toon-os/bootscripts`. `/mnt/data` is read-only: make it writable
  for the moment of writing only.
- When it fails, `install.sh` ends with an exit code other than 0 and a last
  line `install.sh: <the reason>`; the web interface shows that reason.
- A Toon 1 has an ARMv5 processor without floating point unit and about 13 to
  19 MB of room; a Toon 2 has an ARMv7 one. ReToon does not install a program
  that would leave no room for its own updates.
- The app still cannot start programs. It talks with the program over the
  [Toon's own broker](#mqtt-on-the-toon): the program waits for a message.
- A program that takes over the whole screen writes `<its pid> <its name>` to
  `/run/toon/screen-owner` and stops ReToon's screen; when it is gone, ReToon
  brings its screen back.

The web interface tells the user that the app installs a program and how large
it is, and asks before it does.

## API levels

The manifest's `api` is the lowest level of this interface the app needs. A
ReToon with a lower level does not offer the app for installing, and does not
start it.

| Level | Added |
|---|---|
| 1 | `retoon.tile`, `screen`, `update`, `settings`, `onSettings`, `fetch`, `app`, `log`, timers; `el.box`, `text`, `button`, `onClick`, `width`, `height` |
| 2 | `retoon.watch`, `retoon.state`; `el.icon`, `el.circle`, `el.line`, `el.flow`, `el.set` |
| 3 | `retoon.notify`, `retoon.sound` (ReToon 1.15 and later) |
| 4 | `retoon.fetch` with `user`/`password`/`auth` and an answer `headers`; `el.time` (ReToon 1.19 and later) |
| 5 | `retoon.publish`, `retoon.subscribe`, `retoon.unsubscribe`: MQTT on the Toon's own broker (ReToon 1.20 and later) |
| 6 | `el.image`: a picture from a URL (ReToon 1.33 and later) |
| 7 | `retoon.call` and the manifest's `services`; `retoon.watch` also reports attribute changes (ReToon 1.36 and later) |
| 8 | `el.image` with `camera`, `stream` and `fps`, and the manifest's `cameras` (ReToon 1.39 and later) |
| 9 | `el.set({ bg })` on the tile's own `el` colours the whole card; `el.set({ points })` moves a line; `el.set` keeps a circle's `x`, `y` as its centre; settings of type `color` and `select`; the dashboard's colour names (ReToon 1.40 and later) |
| 10 | The manifest's `cardSettings`: settings per card, in `card.settings`; `retoon.screen`'s `fn` gets the tapped card too (ReToon 1.50 and later) |
| 11 | `el.image` also decodes GIF pictures, including animation (ReToon 1.59 and later) |
| 12 | `el.arc`: a part of a ring as one object, for meters and gauges (ReToon 1.66 and later) |
| 13 | `retoon.theme`; `el.image({ cover: true })` (ReToon 1.85 and later) |
| 14 | `el.icon` sizes `96` and `144`; sections and `showIf` in `settings` and `cardSettings` (ReToon 1.86 and later) |
| 15 | `el.image({ camera })` also shows Home Assistant image entities (`image.*`), listed in `cameras` (ReToon 1.93 and later) |
| 16 | `el.qr`: a QR code of a text, drawn by the Toon (ReToon 1.95 and later) |
| 17 | An app's own WAV sounds; `retoon.model`; settings of type `location`, a map (ReToon 1.98 and later) |
| 18 | Pictures from the app's own folder: `el.image({ file })`, `el.set({ file })`, `retoon.preload` (ReToon 1.102 and later) |
| 19 | Settings of type `list`; `tile.bleed` (ReToon 1.119 and later) |
| 20 | `package.txt`: an app with a program of its own, see [A program of its own](#a-program-of-its-own) (ReToon 1.120 and later) |

## Trying it, and publishing it

Put the app on your own Toon over SSH while you work on it:
[trying-an-app.md](trying-an-app.md). When it works, add it to the catalogue
with a pull request, see the [README](../README.md#adding-your-app).

## Using AI

[`AGENTS.md`](../AGENTS.md) in the root of this repository is written for AI
coding assistants: the complete interface, the rules, and a checklist.
Assistants that work in a copy of this repository (Claude Code, Codex,
Cursor, Copilot and others) read it by themselves. With a chat assistant,
attach or paste `AGENTS.md` and describe your app, for example:

> Write a ReToon app that shows the next three departures from my bus stop
> on the card, using this API: ... Follow AGENTS.md.

Then try the result on your Toon with [trying-an-app.md](trying-an-app.md),
and give the assistant whatever the card shows when something is wrong.
