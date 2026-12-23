#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-2.0-or-later
"""Check every app folder and pack it for the Toons.

    tools/build-index.py <out dir>
    tools/build-index.py --check <app folder>

Writes <id>-<version>.tar.gz per app (the app's files, without its folder),
index.json (the list the web interface shows) and index.txt (the same as
lines "<id> <version> <api> <sha256> <file>", for the Toon's shell script).
The archives are packed the same way every time, so an app that did not
change keeps its checksum. Stops with an error on the first app that is not
right. With --check, only checks the one app folder, which can be anywhere.
"""
import gzip
import hashlib
import io
import json
import os
import re
import sys
import tarfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REQUIRED = ("id", "name", "version", "api", "main", "description", "author")
ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,46}$")
VERSION = re.compile(r"^\d+\.\d+\.\d+$")
SETTING_TYPES = {"text", "secret", "number", "bool", "entity", "entities", "color", "select", "location", "list"}
SERVICE = re.compile(r"^[a-z0-9_]+\.([a-z0-9_]+|\*)$")	# "media_player.join", "media_player.*"
CAMERA = re.compile(r"^(camera|image)\.([a-z0-9_]+|\*)$")	# "camera.door", "camera.*", "image.*"
MAX_SIZE = 1 << 20	# an app is packed to at most this many bytes
PROGRAM_FROM = "https://github.com/ToonSoftwareCollective/"	# the Toons refuse any other place
MAX_PROGRAM = 20000000
PROGRAM = re.compile(r"^(toon1|toon2) ([0-9a-f]{64}) (\d+) (https://\S+\.tar\.gz)$")


def fail(app, msg):
	sys.exit(f"{app}: {msg}")


def check(folder, m, base=ROOT):
	for k in REQUIRED:
		if k not in m:
			fail(folder, f'manifest.json has no "{k}"')
	if m["id"] != folder:
		fail(folder, f'"id" is "{m["id"]}", it must be the folder name')
	if not ID.match(folder):
		fail(folder, "the id may only have a-z, 0-9 and -")
	if not isinstance(m["version"], str) or not VERSION.match(m["version"]):
		fail(folder, '"version" must look like "1.2.3"')
	if not isinstance(m["api"], int) or m["api"] < 1:
		fail(folder, '"api" must be a whole number from 1')
	main = os.path.join(base, folder, m["main"])
	if os.path.dirname(os.path.normpath(m["main"])) or not os.path.isfile(main):
		fail(folder, f'"main" ({m["main"]}) is not a file in the folder')
	services = m.get("services", [])
	if not isinstance(services, list) or not all(isinstance(s, str) and SERVICE.match(s) for s in services):
		fail(folder, '"services" must be a list like ["media_player.join", "calendar.*"]')
	if services and m["api"] < 7:
		fail(folder, '"services" needs "api" 7 or higher (retoon.call)')
	cameras = m.get("cameras", [])
	if not isinstance(cameras, list) or not all(isinstance(c, str) and CAMERA.match(c) for c in cameras):
		fail(folder, '"cameras" must be a list like ["camera.door"], ["camera.*"] or ["image.*"]')
	if cameras and m["api"] < 8:
		fail(folder, '"cameras" needs "api" 8 or higher (el.image with camera)')
	if any(c.startswith("image.") for c in cameras) and m["api"] < 15:
		fail(folder, '"cameras" with image entities needs "api" 15 or higher')
	card_settings = m.get("cardSettings", [])
	if not isinstance(card_settings, list):
		fail(folder, '"cardSettings" must be a list, as "settings"')
	if card_settings and m["api"] < 10:
		fail(folder, '"cardSettings" needs "api" 10 or higher (settings per card)')
	for s in card_settings:
		if isinstance(s, dict) and s.get("type") == "secret":
			fail(folder, f"card setting {s.get('key')!r}: a secret cannot be per card (the page shows it)")
	if isinstance(m.get("tile"), dict) and m["tile"].get("bleed") and m["api"] < 19:
		fail(folder, '"tile": {"bleed": true} needs "api" 19 or higher')
	for s in m.get("settings", []) + card_settings:
		if isinstance(s, dict) and (s.get("type") == "section" or "showIf" in s):
			if m["api"] < 14:
				fail(folder, f"setting {s.get('key') or s.get('label')!r}: sections and \"showIf\" need \"api\" 14 or higher")
			if "showIf" in s and not (isinstance(s["showIf"], dict) and s["showIf"]):
				fail(folder, f"setting {s.get('key') or s.get('label')!r}: \"showIf\" must be an object like {{\"kind\": \"camera\"}}")
			if s.get("type") == "section":
				continue
		if "key" not in s or s.get("type") not in SETTING_TYPES:
			fail(folder, f"setting {s.get('key')!r}: needs a key and a type "
			     f"({', '.join(sorted(SETTING_TYPES))})")
		elif s["type"] == "list":
			check_list(folder, m, s, s in card_settings)
		elif s["type"] == "location" and m["api"] < 17:
			fail(folder, f"setting {s['key']!r}: type 'location' needs \"api\" 17 or higher")
		elif s["type"] in ("color", "select") and m["api"] < 9:
			fail(folder, f"setting {s['key']!r}: type {s['type']!r} needs \"api\" 9 or higher")
		elif s["type"] == "select":
			opts = s.get("options")
			if not isinstance(opts, list) or not opts or not all(
					isinstance(o, (str, int, float)) or (isinstance(o, dict) and "value" in o) for o in opts):
				fail(folder, f"setting {s['key']!r}: a select needs \"options\", a list of values or of {{ value, label }}")


def check_list(folder, m, s, per_card):
	"""a setting of type "list": its fields are settings of their own"""
	key = s["key"]
	if m["api"] < 19:
		fail(folder, f"setting {key!r}: type 'list' needs \"api\" 19 or higher")
	fields = s.get("fields")
	if not isinstance(fields, list) or not fields:
		fail(folder, f"setting {key!r}: a list needs \"fields\", a list of settings")
	keys = []
	for f in fields:
		if not isinstance(f, dict) or "key" not in f or f.get("type") not in SETTING_TYPES - {"list", "entities"}:
			fail(folder, f"setting {key!r}: each of its fields needs a key and a type, not list, entities or section")
		if per_card and f["type"] == "secret":
			fail(folder, f"card setting {key!r}: a secret cannot be per card (the page shows it)")
		if "showIf" in f and not (isinstance(f["showIf"], dict) and f["showIf"]):
			fail(folder, f"setting {key!r}: \"showIf\" must be an object like {{\"kind\": \"camera\"}}")
		if f["type"] == "select" and not (isinstance(f.get("options"), list) and f["options"]):
			fail(folder, f"setting {key!r}: a select needs \"options\"")
		keys.append(f["key"])
	if len(set(keys)) != len(keys):
		fail(folder, f"setting {key!r}: two fields have the same key")
	if "itemLabel" in s and s["itemLabel"] not in keys:
		fail(folder, f"setting {key!r}: \"itemLabel\" must be the key of one of its fields")
	if "max" in s and (not isinstance(s["max"], int) or s["max"] < 1):
		fail(folder, f"setting {key!r}: \"max\" must be a whole number from 1")


def program(folder, m, base=ROOT):
	"""package.txt, for an app with a program of its own: its largest size"""
	path = os.path.join(base, folder, "package.txt")
	if not os.path.exists(path):
		return 0
	if m["api"] < 20:
		fail(folder, 'package.txt needs "api" 20 or higher')
	sizes = {}
	with open(path, encoding="utf-8") as fh:
		for line in fh.read().splitlines():
			p = PROGRAM.match(line)
			if not p:
				fail(folder, "package.txt: each line is \"toon1|toon2 <sha256> <bytes> <https address of a .tar.gz>\"")
			if p[1] in sizes:
				fail(folder, f"package.txt has two lines for {p[1]}")
			if not p[4].startswith(PROGRAM_FROM):
				fail(folder, f"package.txt: the program must be under {PROGRAM_FROM}")
			sizes[p[1]] = int(p[3])
	if not sizes:
		fail(folder, "package.txt is empty")
	if not all(0 < n <= MAX_PROGRAM for n in sizes.values()):
		fail(folder, f"package.txt: a program may be at most {MAX_PROGRAM} bytes")
	return max(sizes.values())


def pack(folder):
	"""The app's files as a tar.gz, the same bytes for the same files."""
	raw = io.BytesIO()
	with tarfile.open(fileobj=raw, mode="w", format=tarfile.USTAR_FORMAT) as tar:
		base = os.path.join(ROOT, folder)
		for d, dirs, files in sorted(os.walk(base)):
			dirs.sort()
			for f in sorted(files):
				path = os.path.join(d, f)
				name = os.path.relpath(path, base)
				ti = tarfile.TarInfo(name)
				ti.size = os.path.getsize(path)
				ti.mode = 0o644
				ti.mtime = 0
				with open(path, "rb") as fh:
					tar.addfile(ti, fh)
	out = io.BytesIO()
	with gzip.GzipFile(fileobj=out, mode="wb", mtime=0) as gz:
		gz.write(raw.getvalue())
	return out.getvalue()


def load(path, folder):
	try:
		with open(os.path.join(path, "manifest.json"), encoding="utf-8") as fh:
			return json.load(fh)
	except OSError:
		fail(folder, "has no manifest.json")
	except ValueError as e:
		fail(folder, f"manifest.json is not valid JSON: {e}")


def main():
	if len(sys.argv) == 3 and sys.argv[1] == "--check":
		path = os.path.abspath(sys.argv[2])
		folder = os.path.basename(path)
		m = load(path, folder)
		check(folder, m, os.path.dirname(path))
		program(folder, m, os.path.dirname(path))
		print(f"{folder}: ok")
		return
	if len(sys.argv) != 2:
		sys.exit(__doc__)
	out = sys.argv[1]
	os.makedirs(out, exist_ok=True)
	apps = []
	for folder in sorted(os.listdir(ROOT)):
		mf = os.path.join(ROOT, folder, "manifest.json")
		if folder.startswith(".") or not os.path.isfile(mf):
			continue
		m = load(os.path.join(ROOT, folder), folder)
		check(folder, m)
		prog = program(folder, m)
		data = pack(folder)
		if len(data) > MAX_SIZE:
			fail(folder, f"packed it is {len(data)} bytes, more than {MAX_SIZE}")
		file = f"{m['id']}-{m['version']}.tar.gz"
		with open(os.path.join(out, file), "wb") as fh:
			fh.write(data)
		apps.append({
			"id": m["id"], "name": m["name"], "version": m["version"],
			"api": m["api"], "description": m["description"],
			"author": m["author"], "services": m.get("services", []),
			"cameras": m.get("cameras", []),
			**({"program": prog} if prog else {}),	# bytes to download, told before installing
			"file": file, "size": len(data),
			"sha256": hashlib.sha256(data).hexdigest(),
		})
		print(f"{file}: {len(data)} bytes")
	with open(os.path.join(out, "index.json"), "w", encoding="utf-8") as fh:
		json.dump({"apps": apps}, fh, ensure_ascii=False, indent=1)
		fh.write("\n")
	with open(os.path.join(out, "index.txt"), "w", encoding="utf-8") as fh:
		for a in apps:
			fh.write(f"{a['id']} {a['version']} {a['api']} {a['sha256']} {a['file']}\n")


if __name__ == "__main__":
	main()
