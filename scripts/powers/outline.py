"""Draws the outline of a figure in a card scan from a few rough points: between each two it follows the strongest
edges of the painting. The same points always give the same outline. Needs Pillow and the scans (`pnpm assets:fetch`).

  python scripts/powers/outline.py --cards "<name>"                # every painting of someone, side by side
  python scripts/powers/outline.py <card id>                       # the scan under a grid, to read points from
  python scripts/powers/outline.py <card id> "x y x y …" [reach]   # the outline through them and a picture

Go round the figure once, a point wherever it turns. `reach` is how far from the straight line, in the scan's pixels, an
edge may lie (12). A point with `!` after it starts a straight line: where the card's frame crops the painting, or where
another figure's edge is stronger.
"""
import glob
import heapq
import os
import re
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

OUT = ".media/powers/outline"


def scans(pattern):
    found = sorted(glob.glob(f"assets/card-art/**/{pattern}.*", recursive=True))
    return [f for f in found if "cards-v2" not in f and f.lower().endswith(("webp", "jpg", "png"))]


def scan(card):
    for f in scans(card):
        return Image.open(f).convert("RGB")
    sys.exit(f"no scan of {card}: run `pnpm assets:fetch`")


def cards(name):
    """Every card with `name` in its name, as a hero or as who they are underneath, heroes, allies, villains and minions
    alike, and the whole set of a hero called that."""
    data = "packages/content/src/data"
    read = lambda file: "".join(open(f, encoding="utf8").read() for f in glob.glob(f"{data}/*/{file}"))
    named, heroes = set(), set()
    for block in read("cards.ts").split("\n    id: cardId(")[1:]:
        card, kind = re.match(r'"(\w+)"\),\s*type: "(\w+)"', block).groups()
        titles = re.findall(r'\n *(?:name|subtitle|faceName): "((?:[^"\\]|\\.)*)"', block)
        if any(name.lower() in title.replace("\\", "").lower() for title in titles):
            (heroes if kind == "hero_identity" else named).add(card)
    made = re.findall(
        r'cardId: cardId\("(\w+)"\),\s*cardSetCode: "([^"]*)",\s*marvelcdbCodes: \[([^\]]*)\]', read("provenance.ts")
    )
    sets = {code for card, code, _ in made if card in heroes}
    theirs = [codes for card, code, codes in made if card in named | heroes or code in sets]
    return sorted({card for codes in theirs for card in re.findall(r"\w+", codes)})


def side_by_side(name):
    files = {}
    for card in cards(name):
        for f in scans(card)[:1]:
            files[card] = f
    if not files:
        sys.exit(f"no scan of a card called {name}")
    W, H, across = 260, 364, 7
    sheet = Image.new("RGB", (W * across, (H + 22) * (-(-len(files) // across))), (20, 20, 24))
    d = ImageDraw.Draw(sheet)
    for i, (card, f) in enumerate(files.items()):
        x, y = i % across * W, i // across * (H + 22)
        a = Image.open(f).convert("RGB")
        a.thumbnail((W - 6, H))
        sheet.paste(a, (x, y + 22))
        d.text((x + 4, y + 4), card, fill="yellow", font_size=16)
    file = f"{OUT}/{re.sub(r'[^a-z0-9]+', '-', name.lower())}-cards.jpg"
    sheet.save(file, quality=88)
    print(file)


def grid(a, zoom=2):
    c = a.resize((a.width * zoom, a.height * zoom), Image.LANCZOS)
    d = ImageDraw.Draw(c, "RGBA")
    for x in range(0, a.width, 20):
        d.line([(x * zoom, 0), (x * zoom, c.height)], fill=(255, 255, 255, 120 if x % 100 == 0 else 45))
    for y in range(0, a.height, 20):
        d.line([(0, y * zoom), (c.width, y * zoom)], fill=(255, 255, 255, 120 if y % 100 == 0 else 45))
    ink = dict(fill="yellow", stroke_width=2, stroke_fill="black")
    for x in range(0, a.width, 40):
        for y in range(0, a.height, 200):
            d.text((x * zoom + 2, y * zoom + 1), str(x), **ink)
    for y in range(0, a.height, 40):
        for x in range(0, a.width, 200):
            d.text((x * zoom + 2, y * zoom - 6), str(y), **ink)
    return c


def edges(a):
    """How strong an edge is at each pixel, 0 to 255, in whichever color it shows most."""
    soft = a.filter(ImageFilter.GaussianBlur(1.2))
    wide = ImageChops.difference(soft.filter(ImageFilter.MaxFilter(3)), soft.filter(ImageFilter.MinFilter(3)))
    r, g, b = wide.split()
    return ImageChops.lighter(ImageChops.lighter(r, g), b)


def follow(strength, size, a, b, reach, used):
    """The cheapest way from `a` to `b` no further than `reach` from the line between them: an edge costs least, unless
    the outline has been along it: the two sides of a sword are two edges."""
    w, h = size
    dx, dy = b[0] - a[0], b[1] - a[1]
    long = max(1e-6, (dx * dx + dy * dy) ** 0.5)
    reach = min(reach, 3 + long / 4)
    best, back, queue = {a: 0}, {}, [(0, a)]
    while queue:
        cost, at = heapq.heappop(queue)
        if at == b:
            break
        if cost > best[at]:
            continue
        for sx, sy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            x, y = at[0] + sx, at[1] + sy
            if not (0 <= x < w and 0 <= y < h):
                continue
            off = abs((x - a[0]) * dy - (y - a[1]) * dx) / long
            along = ((x - a[0]) * dx + (y - a[1]) * dy) / long
            if off > reach or along < -reach or along > long + reach:
                continue
            step = (1 + 9 * (1 - min(strength[x, y], 120) / 120) ** 2) * (1.414 if sx and sy else 1)
            step += 12 * ((x, y) in used)
            if cost + step < best.get((x, y), 1e18):
                best[(x, y)], back[(x, y)] = cost + step, at
                heapq.heappush(queue, (cost + step, (x, y)))
    way = [b]
    while way[-1] != a:
        way.append(back[way[-1]])
    return way[::-1]


def simpler(way, within=0.9):
    """The same line with the points left out that lie on it."""
    if len(way) < 3:
        return way
    (ax, ay), (bx, by) = way[0], way[-1]
    long = max(1e-6, ((bx - ax) ** 2 + (by - ay) ** 2) ** 0.5)
    off = [abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / long for x, y in way]
    k = max(range(len(way)), key=off.__getitem__)
    if off[k] <= within:
        return [way[0], way[-1]]
    return simpler(way[: k + 1], within)[:-1] + simpler(way[k:], within)


def outline(a, points, straight, reach):
    strength = edges(a).load()
    found, used = [], set()
    for i, p in enumerate(points):
        q = points[(i + 1) % len(points)]
        way = [p, q] if i in straight else follow(strength, a.size, p, q, reach, used)
        # Not its last few points, which the next stretch leaves from.
        used.update((x + i, y + j) for x, y in way[:-4] for i in range(-2, 3) for j in range(-2, 3))
        found += simpler(way)[:-1]
    return found


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    os.makedirs(OUT, exist_ok=True)
    if sys.argv[1] == "--cards":
        if not "".join(sys.argv[2:]).strip():
            sys.exit("whose? outline.py --cards \"Thor\"")
        sys.exit(side_by_side(" ".join(sys.argv[2:])))
    card = sys.argv[1]
    a = scan(card)
    if len(sys.argv) < 3:
        grid(a).save(f"{OUT}/{card}-grid.jpg", quality=88)
        print(f"{OUT}/{card}-grid.jpg")
        sys.exit()
    words = sys.argv[2].replace(",", " ").split()
    straight = {i // 2 for i, v in enumerate(words) if v.endswith("!")}
    wrong = [w for w in words if not re.fullmatch(r"\d+!?", w)]
    if wrong:
        sys.exit(f"not a number (a `!` goes straight after the point's `y`): {' '.join(wrong)}")
    if len(words) % 2:
        sys.exit(f"{len(words)} numbers: one point has no `x` or no `y`")
    if len(words) < 6:
        sys.exit("an outline takes three points at least")
    v = [int(w.rstrip("!")) for w in words]
    points = [(min(x, a.width - 1), min(y, a.height - 1)) for x, y in zip(v[::2], v[1::2])]
    found = outline(a, points, straight, max(1, int(sys.argv[3])) if len(sys.argv) > 3 else 12)
    print(" ".join(f"{x} {y}" for x, y in found))
    # Left the line on the scan, right what it cuts out, on a color no painting has.
    Z = 3
    line = a.resize((a.width * Z, a.height * Z), Image.LANCZOS)
    mask = Image.new("L", line.size, 0)
    at = lambda outline: [(x * Z, y * Z) for x, y in outline]
    ImageDraw.Draw(mask).polygon(at(found), fill=255)
    cut = Image.composite(line, Image.new("RGB", line.size, (0, 190, 90)), mask)
    d = ImageDraw.Draw(line)
    d.line(at([*found, found[0]]), fill=(255, 40, 220), width=2)
    for x, y in at(points):
        d.ellipse((x - 5, y - 5, x + 5, y + 5), outline="yellow", width=2)
    box = (max(0, min(p[0] for p in found) - 20) * Z, max(0, min(p[1] for p in found) - 20) * Z,
           min(a.width, max(p[0] for p in found) + 20) * Z, min(a.height, max(p[1] for p in found) + 20) * Z)
    both = Image.new("RGB", ((box[2] - box[0]) * 2, box[3] - box[1]))
    both.paste(line.crop(box), (0, 0))
    both.paste(cut.crop(box), (box[2] - box[0], 0))
    both.save(f"{OUT}/{card}.jpg", quality=88)
    print(f"{OUT}/{card}.jpg", file=sys.stderr)
