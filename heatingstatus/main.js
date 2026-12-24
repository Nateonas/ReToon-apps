const heating = "toon.heating_active";
const hotWater = "toon.hot_water_active";
const heatRequest = "toon.heat_request";
const connection = "toon.boiler_connection";

// Theme colors adapt to the system palette, but a forced black card always needs light defaults.
const blackCardColors = { text: "#e9edf3", muted: "#8c96a8", warn: "#ffb300" };

const statuses = {
  heating: { label: "Verwarmt", icon: "mdi:radiator", color: "warn", colorKey: "heatingIconColor" },
  hotWater: { label: "Tapwater actief", icon: "mdi:water-boiler", color: "text", colorKey: "hotWaterIconColor" },
  heatRequest: { label: "Warmtevraag", icon: "mdi:radiator", color: "text", colorKey: "heatRequestIconColor" },
  idle: { label: "Verwarming in rust", icon: "mdi:radiator-off", color: "muted", colorKey: "idleIconColor" },
  unknown: { label: "Status onbekend", icon: "mdi:help-circle-outline", color: "muted", colorKey: "unknownIconColor" }
};

function readSwitch(id) {
  const state = retoon.state(id)?.state;
  if (state === "on" || state === "1") return true;
  if (state === "off" || state === "0") return false;
  return null;
}

function status() {
  const heatingActive = readSwitch(heating);
  if (heatingActive === true) return statuses.heating;
  const hotWaterActive = readSwitch(hotWater);
  if (hotWaterActive === true) return statuses.hotWater;
  const requested = readSwitch(heatRequest);
  if (requested === true) return statuses.heatRequest;
  if (heatingActive === false && hotWaterActive === false) return statuses.idle;
  // An on/off installation has no actual boiler-status feedback.
  if (retoon.state(connection)?.state === "On/off" && requested === false) return statuses.idle;
  return statuses.unknown;
}

retoon.tile((el, card) => {
  const current = status();
  const { label, icon, color, colorKey } = current;
  const settings = card?.settings;
  const blackBackground = settings?.blackBackground;
  const active = current === statuses.heating || current === statuses.hotWater || current === statuses.heatRequest;
  const animate = active && settings?.animateActive !== false && el.height >= 56 && el.width >= 32;
  const iconColor = settings?.[colorKey] || (blackBackground ? blackCardColors[color] : color);

  if (blackBackground) el.set({ bg: "#000000", border: 0 });
  if (settings?.iconOnly) {
    const available = Math.min(el.width, el.height - (animate ? 20 : 0));
    let size = "small";
    if (available >= 152) size = 144;
    else if (available >= 104) size = 96;
    else if (available >= 48) size = "big";
    else if (available >= 32) size = "mid";
    el.icon(icon, { align: "center", size, color: iconColor });
    if (animate) {
      const pixels = typeof size === "number" ? size : { small: 26, mid: 32, big: 48 }[size];
      el.image({ file: "activity.gif", align: "center", w: 16, h: 4, y: pixels / 2 + 8 });
    }
    return;
  }

  el.icon(icon, { align: "left-mid", size: "mid", color: iconColor });
  if (animate) el.image({ file: "activity.gif", align: "left-mid", x: 8, y: 24, w: 16, h: 4 });
  el.text(label, { align: "left-mid", x: 44, font: "head", color: blackBackground ? blackCardColors.text : "text" });
});

retoon.watch([heating, hotWater, heatRequest, connection], () => retoon.update());
