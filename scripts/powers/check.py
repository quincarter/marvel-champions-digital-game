"""Looks a power's sheets over for what has gone wrong before, and makes a picture of its frames for your own eyes.
Needs Pillow and the sheets (`node scripts/powers/render.mjs`).

  python scripts/powers/check.py <names, thor,storm>

Each line is a place to look at, not always a mistake: rocks that fall are in two places too, and cracks in the
table stop round the card. The picture, in
`.media/powers/check/`, has each frame mixed half and half with the next, as the table shows them: a figure seen twice
there is seen twice in the game.
"""
import json
import os
import sys
from PIL import Image, ImageChops, ImageFilter

FROM, OUT = ".media/powers", ".media/powers/check"
if not os.path.exists(f"{FROM}/layout.json"):
    sys.exit("no sheets yet: node scripts/powers/render.mjs <names>")
LAYOUT = json.load(open(f"{FROM}/layout.json"))
if "fades" not in LAYOUT:
    sys.exit("older sheets: node scripts/powers/render.mjs <names>")
FRAMES, COLUMNS = LAYOUT["frames"], LAYOUT["columns"]
# The middle of what is hit and half a card, as shares of a frame
HIT, HALF = LAYOUT["hit"], (LAYOUT["card"]["width"] / 2, LAYOUT["card"]["height"] / 2)
TABLE = (59, 67, 86)


def frames(name):
    sheet = Image.open(f"{FROM}/{name}.webp").convert("RGBA")
    w, h = sheet.width // COLUMNS, sheet.height // (FRAMES // COLUMNS)
    places = [(i % COLUMNS * w, i // COLUMNS * h) for i in range(FRAMES)]
    return [sheet.crop((x, y, x + w, y + h)) for x, y in places]


def count(mask):
    return mask.histogram()[255]


def twice(a, b):
    """How much is solid in one of two frames and, for a few pixels round, missing from the other, both ways. Not sparks
    and dust, which are only a few pixels thick."""
    solid = lambda s: s.point(lambda v: 255 if v > 150 else 0).filter(ImageFilter.MinFilter(5))
    gone = lambda s: s.filter(ImageFilter.MaxFilter(9)).point(lambda v: 255 if v < 60 else 0)
    return min(count(ImageChops.multiply(solid(a), gone(b))), count(ImageChops.multiply(solid(b), gone(a))))


def runs(found):
    """`[3, 4, 5, 9]` as `3-5, 9`."""
    out = []
    for i in found:
        if out and out[-1][1] == i - 1:
            out[-1][1] = i
        else:
            out.append([i, i])
    return ", ".join(f"{a}-{b}" if a != b else str(a) for a, b in out)


def card_edge(alpha):
    """How much fainter it gets across a card's upright edges: a straight cut, if it is there all along one."""
    w, h = alpha.size
    px = alpha.load()
    top, low = round((HIT[1] - HALF[1]) * h) + 3, round((HIT[1] + HALF[1]) * h) - 3
    worst = 0
    for side in (-1, 1):
        x = (HIT[0] + side * HALF[0]) * w
        inside, outside = round(x - side * 3), round(x + side * 3)
        rows = [abs(px[inside, y] - px[outside, y]) for y in range(top, low)]
        # The middle one: a crack or a claw's mark that reaches the edge is only part of it
        worst = max(worst, sorted(rows)[len(rows) // 2])
    return worst


def card_place(alpha):
    w, h = alpha.size
    (x, y), (across, down) = HIT, HALF
    return alpha.crop([round(v) for v in ((x - across) * w, (y - down) * h, (x + across) * w, (y + down) * h)])


def on_card(alpha):
    """How much of a card's place is covered."""
    place = card_place(alpha)
    return count(place.point(lambda v: 255 if v > 150 else 0)) / (place.width * place.height)


def shown(mark, over):
    """How much of a card the marks cover, a faint one counting for less, where the figure and its light leave them to
    be seen."""
    place = card_place(ImageChops.multiply(mark, ImageChops.invert(over.resize(mark.size, Image.BOX))))
    return sum(v * many for v, many in enumerate(place.histogram())) / 255 / (place.width * place.height)


def check(name):
    """One sheet: a power's own, or its weather (`<name>-sky`)."""
    figure = frames(name)
    small = [f.resize((330, 219), Image.BOX) for f in figure]
    alpha = [f.split()[3] for f in small]
    said = []
    if alpha[0].getextrema()[1] > 40:
        said.append("is already there in the first frame: it pops up (let it start at -560)")
    if alpha[-1].getextrema()[1] > 60:
        said.append("is still there in the last frame: it blinks out")
    doubled = [i for i in range(FRAMES - 1) if twice(alpha[i], alpha[i + 1]) > 20]
    if doubled:
        said.append(f"may show twice after frames {runs(doubled)}: blur it over the time between two, or move it less")
    gone = LAYOUT["gone"].get(name, -1)  # weather may stay
    after = {i: on_card(alpha[i]) for i in range(gone, FRAMES)} if gone > 0 else {}
    late = [i for i, share in after.items() if share > 0.1]
    if late:
        most = round(100 * max(after.values()))
        said.append(f"still covers up to {most}% of the card in frames {runs(late)}, when a beaten one has left: unless")
        said.append("  that is smoke, fire or someone on their way out, give it `holds` and render again")
    if os.path.exists(f"{FROM}/{name}-marks.webp"):
        marks = [f.split()[3] for f in frames(f"{name}-marks")]
        seen = [shown(a, over) for a, over in zip(marks, alpha)]
        fades = LAYOUT["fades"][name]
        before, most = max(seen[:fades] if fades > 0 else seen), max(seen)
        if most > 0.05 and before < 0.6 * most:
            said.append(f"shows {before / most:.0%} of its marks before they fade from a beaten card: give it `holds`")
        cut = [i for i, a in enumerate(marks) if card_edge(a) > 14]
        if cut:
            said.append(f"has marks that end in a straight line at the card's edge in frames {runs(cut)}")
    os.makedirs(OUT, exist_ok=True)
    w, h = small[0].size
    sheet = Image.new("RGB", (w * 9, h * 6), TABLE)
    for i in range(FRAMES):
        both = Image.blend(small[i].convert("RGBa"), small[min(i + 1, FRAMES - 1)].convert("RGBa"), 0.5).convert("RGBA")
        sheet.paste(both, (i % 9 * w, i // 9 * h), both)
    sheet.save(f"{OUT}/{name}.jpg", quality=88)
    print(f"{name}: {OUT}/{name}.jpg")
    for line in said:
        print(f"  {line}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    for name in sys.argv[1].split(","):
        check(name)
        if os.path.exists(f"{FROM}/{name}-sky.webp"):
            check(f"{name}-sky")
