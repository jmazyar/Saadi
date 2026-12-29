"""The panel with two lines of Saadi on a painting: paper flecked with gold inside thin rules.

It was first drawn for the app Shahnameh (https://github.com/jmazyar/Shahnameh).
"""
import json
import random
import re
from pathlib import Path

INDEX = Path(__file__).resolve().parents[3] / "web/data/index.json"
HEIGHT = 112
INK, GOLD, RED = "#3b2016", "#d8ad3c", "#b8412f"
RULES = ((0, INK, .8), (3, GOLD, 4), (5.6, INK, .6), (8, RED, 1))  # how far inside the edge of the paper, colour, width


def lines(story):
    """The first couplet that the app shows for this story, without vowel marks and quotation marks."""
    stories = json.loads(INDEX.read_text())["stories"]
    verse = next(s["verse"] for s in stories if s["id"] == story)
    couplet = next((v for v in verse if isinstance(v, list) and len(v) > 1), None)
    return couplet and [re.sub("[\u064b-\u0652\u0670«»]", "", half) for half in couplet[:2]]


def panel_svg(story, place, frame):
    """The panel as an SVG of the whole page. "place" is a corner ("tl", "tr", "bl", "br"), [x, y] as parts of the frame, or None for no panel."""
    verse = place and lines(story)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1400" width="1000" height="1400"><defs>'
            '<filter id="pigment" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">'  # mineral colours, a little faded
            '<feColorMatrix values=".86 .10 .04 0 .012  .05 .88 .05 0 .004  .06 .13 .74 0 0  0 0 0 1 0"/></filter></defs>'
            f'<g filter="url(#pigment)">{panel(verse, place, frame) if verse else ""}</g></svg>')


def panel(verse, place, frame):
    left, top, frame_width, frame_height = frame
    longest = max(map(len, verse))
    width = max(200, min(330, 60 + longest * 8.6))
    if isinstance(place, str):
        x = left + (frame_width - width if place[1] == "r" else 0)
        y = top + (frame_height - HEIGHT if place[0] == "b" else 0)
    else:
        x, y = left + place[0] * frame_width - width / 2, top + place[1] * frame_height
    chance = random.Random(len(verse[0]))  # the same flecks each time
    paper = f'<rect x="{x:.1f}" y="{y:.1f}" width="{width:.1f}" height="{HEIGHT}" fill="#efe0bd"/>'
    flecks = "".join(
        f'<circle cx="{chance.uniform(x + 4, x + width - 4):.1f}" cy="{chance.uniform(y + 4, y + HEIGHT - 4):.1f}" r="{chance.uniform(.5, 1.6):.1f}" fill="{GOLD}"/>'
        for _ in range(90))
    rules = "".join(
        f'<rect x="{x + inset:.1f}" y="{y + inset:.1f}" width="{width - 2 * inset:.1f}" height="{HEIGHT - 2 * inset:.1f}" fill="none" stroke="{colour}" stroke-width="{thick}"/>'
        for inset, colour, thick in RULES)
    size = min(21, (width - 34) / longest / .42)
    text = "".join(
        f'<text x="{x + width / 2:.1f}" y="{y + down:.1f}" font-family="Panel" font-size="{size:.1f}" word-spacing="5" text-anchor="middle" direction="rtl" fill="#1c1410">{half}</text>'
        for down, half in zip((42, 86), verse))
    return paper + flecks + rules + text
