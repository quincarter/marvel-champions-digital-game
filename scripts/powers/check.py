"""Looks a power's sheets over for what has gone wrong before, and makes a picture of its frames for your own eyes.
Needs Pillow and the sheets (`node scripts/powers/render.mjs`).

  python scripts/powers/check.py <names, thor,storm>

Each line is a place to look at, not always a mistake: rocks that fall are in two places too, and cracks in the
table stop round the card. The picture, in
`.media/powers/check/`, has each frame mixed half and half with the next, as the table shows them: a figure seen twice
there is seen twice in the game.
"""
import os
import subprocess
import sys
from PIL import Image, ImageChops, ImageFilter

FROM, OUT = ".media/powers", ".media/powers/check"
FRAMES, COLUMNS = 54, 6
# The middle of what is hit and half a card, as shares of a frame (`G` in `effects.js`, over 1100 x 730)
HIT, HALF = (761 / 1100, 218 / 730), (104 / 1100, 145 / 730)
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


def check(name):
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
    if os.path.exists(f"{FROM}/{name}-marks.webp"):
        marks = [f.split()[3] for f in frames(f"{name}-marks")]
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


def too_wide():
    """Lines over 120 columns in files this branch changes: the formatter leaves comments and shaders as they are."""
    run = lambda *how: subprocess.run(how, capture_output=True, text=True).stdout.split()
    git = lambda *how: run("git", *how, "--", "scripts/powers")
    base = run("git", "merge-base", "HEAD", "origin/main") or ["HEAD"]
    changed = git("diff", base[0], "--name-only", "--diff-filter=d") + git("ls-files", "--others", "--exclude-standard")
    for file in sorted(f for f in changed if f.endswith("js")):
        for i, line in enumerate(open(file, encoding="utf8"), 1):
            if len(line.rstrip("\n")) > 120:
                print(f"{file}:{i} is over 120 columns")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    too_wide()
    for name in sys.argv[1].split(","):
        check(name)
