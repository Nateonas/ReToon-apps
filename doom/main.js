// Starts Doom. An app cannot start programs: it sends a message on the Toon's
// own broker, which "doom.sh listen" (a bootscript) is waiting for.
const RED = "#c81e1e";
let ready = false;	// the Doom package says it is there
let started = false;
let pads = { state: "none" };	// doompad's last line: Bluetooth pads and keyboards
let choosing = false;		// the controllers page is shown

retoon.subscribe("app/doom/state", (topic, payload) => {
	ready = payload === "ready";
	retoon.update();
});

retoon.subscribe("app/doom/pad", (topic, payload) => {
	try { pads = JSON.parse(payload); } catch (e) { pads = { state: "none" }; }
	retoon.update();
});
const pad = command => retoon.publish("app/doom/pad/set", command);

function controllers(el) {
	const busy = pads.state === "pairing", list = (pads.devices || [])
		.sort((a, b) => b.connected - a.connected || b.paired - a.paired).slice(0, 5);
	el.text(pads.message || "Controllers", { x: 0, y: 6, w: el.width - 20, font: "head",
		color: pads.state === "error" ? "bad" : "text" });
	list.forEach((d, i) => {
		const y = 56 + i * 58;
		el.icon(d.kind === "pad" ? "mdi:gamepad-variant" : "mdi:keyboard", { x: 0, y: y + 6, size: "mid" });
		el.text(d.name, { x: 50, y: y + 12, w: el.width - 330 });
		if (busy) return;
		if (d.connected) el.text("Connected", { x: el.width - 270, y: y + 12, color: "ok" });
		else el.button(d.paired ? "Pair again" : "Pair", { x: el.width - 270, y, w: 130 }, () => pad("pair " + d.id));
		if (d.paired) el.button("Forget", { x: el.width - 130, y, w: 120 }, () => pad("forget " + d.id));
	});
	if (!list.length && !busy)
		el.text(pads.state === "scan" ? "Looking..." : "No controllers yet.", { align: "center", color: "muted" });
	el.button("Back", { align: "bottom-left", w: 140 }, () => { choosing = false; pad("stop"); retoon.update(); });
	if (!busy)
		el.button(pads.state === "scan" ? "Stop looking" : "Look for controllers", { align: "bottom-right", w: 250 },
			() => pad(pads.state === "scan" ? "stop" : "scan"));
}

function start(shape) {
	if (started) return;
	const v = Math.round(Number(retoon.settings.volume));
	const volume = v >= 0 && v <= 100 ? v : 15;
	started = retoon.publish("app/doom/start", shape + " " + volume) !== false;
	retoon.update();
	// still here after a while: it did not start
	setTimeout(() => { started = false; retoon.update(); }, 15000);
}

retoon.tile(el => {
	el.set({ bg: "#1c0b0b" });
	el.icon("mdi:skull", { x: 0, y: 0, size: "mid", color: RED });
	el.text("DOOM", { align: "center", font: "mid", color: RED });
});

retoon.screen(el => {
	if (choosing && !started) return controllers(el);
	el.icon("mdi:skull", { align: "top-mid", y: 10, size: "big", color: RED });
	if (!ready || started) {
		el.text(started ? "Starting Doom..." : "The Doom package is not running on this Toon.",
			{ align: "center", font: "head" });
		return;
	}
	el.button("Play (4:3)", { align: "center", x: -130, w: 230 }, () => start("normal"));
	el.button("Play full screen", { align: "center", x: 130, w: 230 }, () => start("full"));
	if (pads.state !== "none")
		el.button("Controllers (Bluetooth)", { align: "center", y: 75, w: 490 },
			() => { choosing = true; pad("scan"); retoon.update(); });
	el.text("Back to ReToon: hold a finger on the screen for 3 seconds.",
		{ align: "bottom-mid", y: -20, color: "muted" });
});
