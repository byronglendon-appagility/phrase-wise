#!/usr/bin/env python3
"""Builds a brand's images (wordmark, favicon, app icons) as pure outlines.

Run from the repo root, with Python's isolated mode:

    python3 -I scripts/brand/brand-assets.py <font-dir> <brand> [<out-dir>]

<font-dir> holds static instances GolosText-Bold.ttf (weight 700) and GolosText-SemiBold.ttf (600),
made from Google's GolosText[wght].ttf (SIL OFL 1.1) with:

    python3 -I -m fontTools.varLib.instancer GolosText[wght].ttf wght=700 --update-name-table -o GolosText-Bold.ttf

Needs: fontTools (Python), hb-shape (HarfBuzz) and rsvg-convert (librsvg) on the PATH. None of them is a project
dependency, and the font itself is not committed. The committed SVGs contain paths only, no text, so no
renderer ever has to find the font. Colours are read from the brand's tokens.css, so this script holds none.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

REPO = Path(__file__).resolve().parents[2]
BRAND = REPO / "src" / "brands"  # set to the chosen brand folder in main()


def role_colour(role: str) -> str:
    """The hex value of --brand-<role>, following var(--x) references."""
    css = (BRAND / "tokens.css").read_text(encoding="utf-8")
    name = f"--brand-{role}"
    for _ in range(5):
        found = re.search(re.escape(name) + r"\s*:\s*([^;]+);", css)
        if not found:
            raise SystemExit(f"tokens.css does not define {name}")
        value = found.group(1).strip()
        ref = re.fullmatch(r"var\((--[\w-]+)\)", value)
        if ref:
            name = ref.group(1)
            continue
        return value[:7].upper()
    raise SystemExit(f"--brand-{role} is nested too deeply")


class Face:
    """One static font: shapes text with HarfBuzz and draws the glyphs as outlines."""

    def __init__(self, path: Path):
        self.path = path
        self.font = TTFont(path)
        self.glyphs = self.font.getGlyphSet()
        self.upem = self.font["head"].unitsPerEm

    def shape(self, text: str):
        unicodes = ",".join(f"U+{ord(c):04X}" for c in text)
        # --script=latn on purpose: in Golos Text the Cyrillic section of the GPOS table lists only kerning, so shaping as
        # Cyrillic leaves the accent mark unpositioned (beside the vowel). The Latin section carries the mark rules and
        # positions it over the vowel. (This is also why an app font must be checked with the real text on real devices.)
        out = subprocess.run(
            ["hb-shape", "--output-format=json", "--script=latn", "--unicodes", unicodes, str(self.path)],
            capture_output=True, text=True, check=True,
        ).stdout
        return json.loads(out)

    def layout(self, text: str, size: float, stress_clusters=()):
        """Returns (ink_path, stress_path, width) with the origin at the left of the baseline, y pointing down."""
        scale = size / self.upem
        x = 0.0
        ink, stress = [], []
        bounds = [None]
        for g in self.shape(text):
            pen = SVGPathPen(self.glyphs)
            tpen = TransformPen(pen, (scale, 0, 0, -scale, (x + g["dx"]) * scale, -g["dy"] * scale))
            self.glyphs[g["g"]].draw(tpen)
            d = pen.getCommands()
            (stress if g["cl"] in stress_clusters else ink).append(d)
            bp = BoundsPen(self.glyphs)
            self.glyphs[g["g"]].draw(TransformPen(bp, (scale, 0, 0, -scale, (x + g["dx"]) * scale, -g["dy"] * scale)))
            if bp.bounds:
                b = bp.bounds
                bounds[0] = b if bounds[0] is None else (
                    min(bounds[0][0], b[0]), min(bounds[0][1], b[1]), max(bounds[0][2], b[2]), max(bounds[0][3], b[3]))
            x += g["ax"]
        return " ".join(ink), " ".join(stress), x * scale, bounds[0]


def write(path: Path, text: str) -> None:
    path.write_text(text, encoding="utf-8")
    print("wrote", path)


def main() -> None:
    global BRAND
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    fonts = Path(sys.argv[1])
    BRAND = REPO / "src" / "brands" / sys.argv[2]
    if not (BRAND / "tokens.css").exists():
        raise SystemExit(f"{BRAND} has no tokens.css")
    out = Path(sys.argv[3]) if len(sys.argv) > 3 else BRAND
    bold = Face(fonts / "GolosText-Bold.ttf")
    semi = Face(fonts / "GolosText-SemiBold.ttf")
    ink, muted, stress = role_colour("ink"), role_colour("muted"), role_colour("stress")
    blue, on_blue = role_colour("primary"), role_colour("on-primary")

    acute = "́"
    # "Да, говорит": the stressed и (cluster 9) and its accent mark share one cluster, so they share one colour.
    top = "Да, говори" + acute + "т"
    stress_cluster = top.index("и" + acute)
    top_ink, top_stress, top_w, top_b = bold.layout(top, 150, stress_clusters=(stress_cluster,))
    sub_ink, _, sub_w, sub_b = semi.layout("Da Govorit", 68)

    # --- Wordmark: two centred lines. Comma kept in the Cyrillic, none in the Latin (branding plan §3).
    gap = 40  # space between the lowest point of the Cyrillic line and the top of "Da Govorit"
    top_dx = -top_b[0] - (top_b[2] - top_b[0]) / 2  # centre on x = 0
    sub_dx = -sub_b[0] - (sub_b[2] - sub_b[0]) / 2
    top_base = -top_b[1]  # baseline so the highest point (the accent) sits at y = 0
    sub_base = top_base + top_b[3] + gap - sub_b[1]
    left = min(-(top_b[2] - top_b[0]) / 2, -(sub_b[2] - sub_b[0]) / 2)
    width = max(top_b[2] - top_b[0], sub_b[2] - sub_b[0])
    height = sub_base + sub_b[3]
    pad = 8
    vb = f"{left - pad:.1f} {-pad:.1f} {width + 2 * pad:.1f} {height + 2 * pad:.1f}"
    write(
        out / "wordmark.svg",
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img" aria-label="Да, говорит. Da Govorit">\n'
        f'  <g transform="translate({top_dx:.2f} {top_base:.2f})">\n'
        f'    <path fill="{ink}" d="{top_ink}"/>\n'
        f'    <path fill="{stress}" d="{top_stress}"/>\n'
        f'  </g>\n'
        f'  <g transform="translate({sub_dx:.2f} {sub_base:.2f})">\n'
        f'    <path fill="{muted}" d="{sub_ink}"/>\n'
        f'  </g>\n'
        f'</svg>\n',
    )

    # --- Icon: full-bleed blue, white "Да" (no accent, no red), inside the central 60% so any mask keeps it whole.
    def da_icon(size: int, rounded: bool) -> str:
        text_ink, _, _, b = bold.layout("Да", 100)
        target = size * 0.56  # glyph width as a share of the icon
        k = target / (b[2] - b[0])
        # scale the 100-unit layout by k, then centre the glyph box
        cx = size / 2 - k * (b[0] + b[2]) / 2
        cy = size / 2 - k * (b[1] + b[3]) / 2
        bg = f'<rect width="{size}" height="{size}"' + (f' rx="{size * 0.22:.1f}"' if rounded else "") + f' fill="{blue}"/>'
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" role="img" aria-label="Да">\n'
            f"  {bg}\n"
            f'  <path fill="{on_blue}" transform="translate({cx:.2f} {cy:.2f}) scale({k:.4f})" d="{text_ink}"/>\n'
            f"</svg>\n"
        )

    write(out / "favicon.svg", da_icon(32, rounded=True))
    icon = out / "icon-source.svg"
    icon.write_text(da_icon(512, rounded=False), encoding="utf-8")
    for name, px in (("icon-512.png", 512), ("icon-maskable-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180)):
        subprocess.run(["rsvg-convert", "-w", str(px), "-h", str(px), "-o", str(out / name), str(icon)], check=True)
        print("wrote", out / name)
    icon.unlink()


if __name__ == "__main__":
    main()
