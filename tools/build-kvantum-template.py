#!/usr/bin/env python3
"""Writes site/blog/kvantum-template.json: the HaltMono theme with @token@ in place of each colour.

The theme maker on the site fills the tokens in the browser. Run it after changing build-kvantum.py
or HaltMono.colors.
"""
import importlib.util
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location("kv", os.path.join(ROOT, "tools", "build-kvantum.py"))
kv = importlib.util.module_from_spec(spec)
spec.loader.exec_module(kv)
original = dict(kv.T)

EXTRA = {"#111113": "alt", "#000000": "dark"}


def tokens(text):
    for colour, name in EXTRA.items():
        text = text.replace(colour, f"@{name}@")
    return text


def colour_scheme():
    """Maps the r,g,b values of HaltMono.colors to tokens. Red, amber and green stay as they are."""
    names = {}
    for name in ("bg", "muted", "accent", "strong", "hover", "subtle", "muted_fg", "ring", "fg", "primary_fg"):
        value = original[name].lstrip("#")
        names.setdefault(",".join(str(int(value[i:i + 2], 16)) for i in (0, 2, 4)), name)
    names["17,17,19"] = "alt"
    names["228,228,231"] = "primary"
    out, section = [], ""
    with open(os.path.join(ROOT, "plasma", "color-schemes", "HaltMono.colors")) as f:
        for line in f.read().splitlines():
            if line.startswith("["):
                section = line
            key, _, value = line.partition("=")
            if value in names:
                name = names[value]
                if section == "[Colors:Tooltip]" and not key.startswith("Decoration"):
                    name = "primary" if key.startswith("Background") else "primary_fg"
                line = f"{key}=@{name}.rgb@"
            elif key in ("ColorScheme", "Name"):
                line = f"{key}=@name@"
            elif re.fullmatch(r"\d+,\d+,\d+", value) and not re.match(r"Foreground(Negative|Neutral|Positive)", key):
                raise SystemExit(f"no token for {section} {line}")
            out.append(line)
    return "\n".join(out) + "\n"


def main():
    kv.T.update({name: f"@{name}@" for name in kv.T})
    data = {"svg": tokens(kv.build_svg()), "kvconfig": tokens(kv.build_kvconfig()), "colors": colour_scheme()}
    path = os.path.join(ROOT, "site", "blog", "kvantum-template.json")
    with open(path, "w") as f:
        json.dump(data, f, separators=(",", ":"))
        f.write("\n")
    print(path, os.path.getsize(path))


if __name__ == "__main__":
    main()
