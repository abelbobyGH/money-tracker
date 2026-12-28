"""Cuts the Coco stickers out of art/stickers.webp, makes the app icons from the first one,
cuts the other themes' mascots out of art/mascot-<theme>.webp and art/mascots.webp, and the pictures
for the theme screen out of art/places.webp. The pot for the corner of Home comes from art/logo.webp.

Run from the project folder: python tools/make_art.py
Needs OpenCV, NumPy and Pillow.
"""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).parent
WEB = HERE.parent / "web"
GREEN = (2, 53, 47)  # the flat background of the sheet
GLOW = [(480, 455, 648, 571), (480, 571, 642, 588), (480, 588, 613, 602)]  # where the light around the coin in "save" is
UP = 4  # work this much larger, so the edges come out smooth

# name: box on the sheet, height to save, whether green inside the outline belongs to the sticker
STICKERS = {
    "hug": ((40, 40, 410, 410), 480, False),
    "fetch": ((430, 40, 820, 385), 380, False),
    "sleep": ((860, 55, 1220, 385), 380, False),
    "chart": ((62, 470, 392, 800), 380, True),
    "save": ((450, 455, 835, 795), 380, False),
    "list": ((868, 445, 1230, 797), 380, True),
    "rich": ((40, 850, 405, 1170), 380, False),
    "tile": ((465, 845, 790, 1175), 320, True),
    "leap": ((850, 850, 1210, 1140), 380, False),
}


# name: the picture's box on the sheet, width to save
PLACES = {
    "coco": ((37, 198, 818, 454), 1100),
    "backwater": ((38, 625, 414, 824), 760),
    "varkala": ((446, 625, 818, 824), 760),
    "thrissur": ((38, 996, 414, 1177), 760),
    "wayanad": ((446, 996, 818, 1177), 760),
}
ROUND = 36  # the top corners are rounded on the sheet by a little less than this


# The other mascots come on one sheet each, nine poses in the same order, and once more all together.
POSES = ["hug", "fetch", "sleep", "chart", "save", "list", "rich", "worried", "leap"]
MASCOTS = {  # theme: its box on the sheet with all of them
    "backwater": (560, 616, 945, 952),
    "varkala": (75, 620, 470, 955),
    "thrissur": (85, 112, 465, 462),
    "wayanad": (580, 102, 940, 470),
}
LARGER = 1.6  # saved this much larger than drawn, for sharp screens


def peak(values, labels, count):
    """The highest value under each label."""
    top = np.zeros(count)
    np.maximum.at(top, labels.ravel(), values.ravel())
    return top


def cut(name: str) -> Image.Image:
    box, _, keep_green = STICKERS[name]
    rgb = Image.open(HERE / "art" / "stickers.webp").convert("RGB").crop(box)
    big = np.asarray(rgb.resize((rgb.width * UP, rgb.height * UP), Image.LANCZOS))
    big = cv2.bilateralFilter(big, 9, 18, 6)  # flattens compression noise, keeps edges
    r, g = big[..., 0].astype(float), big[..., 1].astype(float)

    # The background and its shadows have almost no red. Everything in the stickers does.
    red = r - 0.06 * g
    low, least = np.full(red.shape, 0.12), np.full(red.shape, 14)
    if name == "save":  # the coin glows on the sheet; leave the glow behind
        for area in GLOW:
            x0, y0, x1, y1 = (UP * (a - b) for a, b in zip(area, (*box[:2], *box[:2])))
            low[y0:y1, x0:x1], least[y0:y1, x0:x1] = 0.55, 110
    solid = (red > least).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(solid)
    drop = (stats[:, cv2.CC_STAT_AREA] < 15 * UP * UP) | (peak(red, labels, count) < 110)  # specks and grass
    solid[drop[labels]] = 0
    if keep_green:
        outlines, _ = cv2.findContours(solid, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        inside = np.zeros_like(solid)
        cv2.drawContours(inside, [max(outlines, key=cv2.contourArea)], -1, 1, cv2.FILLED)
        solid |= inside
    else:  # small enclosed gaps are dark details such as a nose, never background
        holes, spots, info, _ = cv2.connectedComponentsWithStats(1 - solid)
        detail = (info[:, cv2.CC_STAT_AREA] < 400 * UP * UP) & (peak(red, spots, holes) > 6)
        solid[detail[spots] & (solid == 0)] = 1

    # Edge pixels are part sticker, part background. Take their color from just inside
    # and work out how much of each there is.
    inner = cv2.erode(solid, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * UP + 1, 2 * UP + 1)))
    _, near = cv2.distanceTransformWithLabels(1 - inner, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(inner)
    table = np.zeros((near.max() + 1, 3), np.uint8)
    table[near[ys, xs]] = big[ys, xs]
    fill = table[near]
    full = np.maximum(fill[..., 0] - 0.06 * fill[..., 1], 30)
    alpha = np.clip(red / full, 0, 1)
    alpha[inner == 1] = 1
    alpha[cv2.dilate(solid, np.ones((UP + 1, UP + 1), np.uint8)) == 0] = 0
    alpha = np.clip((alpha - low) / (0.88 - low), 0, 1)
    color = np.where(inner[..., None] == 1, big, fill)
    art = Image.fromarray(np.dstack([color, (alpha * 255).astype(np.uint8)]).astype(np.uint8), "RGBA")

    # A soft shadow on the ground, wherever the sheet has one.
    dark = ((g < 43) & (r < 12) & (solid == 0)).astype(np.uint8)
    dark = cv2.morphologyEx(dark, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    count, _, stats, _ = cv2.connectedComponentsWithStats(dark)
    wide = [s for s in stats[1:count] if s[2] > art.width * 0.12 and s[1] > art.height * 0.6]
    if wide and name not in ("chart", "tile"):
        x0, x1 = min(s[0] for s in wide), max(s[0] + s[2] for s in wide)
        y1 = max(s[1] + s[3] for s in wide)
        tall = (x1 - x0) * 0.085
        shade = Image.new("L", art.size)
        ImageDraw.Draw(shade).ellipse((x0, y1 - tall, x1, y1), fill=92)
        under = Image.new("RGBA", art.size, (10, 6, 0, 0))
        under.putalpha(shade.filter(ImageFilter.GaussianBlur(UP)))
        art = Image.alpha_composite(under, art)
    return art.crop(art.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())


def lift(rgb: Image.Image, scenery: bool = False) -> tuple[np.ndarray, np.ndarray]:
    """The mascots on `rgb`, UP times larger, and how solid each pixel is."""
    big = np.asarray(rgb.resize((rgb.width * UP, rgb.height * UP), Image.LANCZOS))
    big = cv2.bilateralFilter(big, 9, 16, 5)
    ground = np.median(big[: 8 * UP].reshape(-1, 3), 0)
    red = big[..., 0].astype(np.float32)
    # Every sticker has a cream edge, which has far more red than the green around it. A sea or a pond
    # has no such edge, so with scenery go by how far the color is from the green.
    empty = np.abs(big.astype(np.int16) - ground).max(2) < 34 if scenery else red < (ground[0] + 242) / 2
    count, spots = cv2.connectedComponents(empty.astype(np.uint8), connectivity=4)
    around = np.unique(np.concatenate([spots[0], spots[-1], spots[:, 0], spots[:, -1]]))
    solid = 1 - np.isin(spots, around[around > 0]).astype(np.uint8)
    # Gaps between legs show the ground too.
    like = (np.abs(big.astype(np.int16) - ground).max(2) < 22).astype(np.uint8) & solid
    like = cv2.morphologyEx(like, cv2.MORPH_OPEN, np.ones((UP * 2 + 1, UP * 2 + 1), np.uint8))
    count, gaps, info, _ = cv2.connectedComponentsWithStats(like)
    for n in range(1, count):
        if info[n, cv2.CC_STAT_AREA] < 20 * UP * UP:
            continue
        # Out to the cream edge around the gap.
        gap = cv2.dilate((gaps == n).astype(np.uint8), np.ones((UP * 3 + 1, UP * 3 + 1), np.uint8))
        solid[(gap == 1) & empty] = 0
    count, pieces, info, _ = cv2.connectedComponentsWithStats(solid)
    small = info[:, cv2.CC_STAT_AREA] < 22 * UP * UP
    solid[small[pieces]] = 0

    # Edge pixels are part sticker, part ground. Take their color from just inside.
    inner = cv2.erode(solid, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (UP + 1, UP + 1)))
    _, near = cv2.distanceTransformWithLabels(1 - inner, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(inner)
    table = np.zeros((near.max() + 1, 3), np.uint8)
    table[near[ys, xs]] = big[ys, xs]
    alpha = cv2.GaussianBlur(solid.astype(np.float32), (0, 0), UP * 0.4)
    return np.dstack([np.where(inner[..., None] == 1, big, table[near]), (alpha * 255).astype(np.uint8)]).astype(np.uint8), solid


def mascot(theme: str) -> str:
    sheet, solid = lift(Image.open(HERE / "art" / f"mascot-{theme}.webp").convert("RGB"))
    side = sheet.shape[0]
    # Sort the pieces into the nine squares, by where their middle is. Marks beside a pose go with it.
    count, pieces, _, middles = cv2.connectedComponentsWithStats(solid)
    square = np.clip((middles * 3 // side).astype(int), 0, 2)
    square = square[:, 1] * 3 + square[:, 0]
    square[0] = -1
    # Pixels just outside a piece, where it fades out, belong to it as well.
    _, near = cv2.distanceTransformWithLabels(1 - solid, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(solid)
    owner = np.zeros(near.max() + 1, int)
    owner[near[ys, xs]] = square[pieces[ys, xs]]
    owner = owner[near]
    done = {}
    for n, pose in enumerate(POSES):
        one = sheet.copy()
        one[owner != n, 3] = 0
        done[pose] = Image.fromarray(one, "RGBA")
    done["tile"] = Image.fromarray(lift(Image.open(HERE / "art" / "mascots.webp").convert("RGB").crop(MASCOTS[theme]), scenery=True)[0], "RGBA")
    (WEB / "art" / theme).mkdir(exist_ok=True)
    sizes, total = [], 0
    for pose, art in done.items():
        art = art.crop(art.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
        scale = (1 if pose == "tile" else LARGER) / UP
        art = art.resize((round(art.width * scale), round(art.height * scale)), Image.LANCZOS)
        out = WEB / "art" / theme / f"{pose}.webp"
        art.save(out, quality=84, method=6)
        total += out.stat().st_size
        sizes.append(f"{pose}: [{art.width}, {art.height}]")
    return f"  {theme}: {{ {', '.join(sizes)} }}, // {total // 1024} KB"


def logo() -> str:
    """The pot from the logo. Its name is drawn in js/logo.js, so that it takes each theme's color."""
    art = Image.fromarray(lift(Image.open(HERE / "art" / "logo.webp").convert("RGB").crop((300, 90, 724, 756)))[0], "RGBA")
    art = art.crop(art.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
    art = art.resize((round(art.width * 208 / art.height), 208), Image.LANCZOS)
    out = WEB / "art" / "logo.webp"
    art.save(out, quality=88, method=6)
    return f"logo {art.width}x{art.height}, {out.stat().st_size // 1024} KB"


def icon(art: Image.Image, size: int, room: float) -> Image.Image:
    """The sticker on green, filling `room` of the square."""
    big = 2048
    scale = big * room / max(art.size)
    small = art.resize((round(art.width * scale), round(art.height * scale)), Image.LANCZOS)
    out = Image.new("RGBA", (big, big), (*GREEN, 255))
    out.alpha_composite(small, ((big - small.width) // 2, (big - small.height) // 2))
    return out.convert("RGB").resize((size, size), Image.LANCZOS)


def place(name: str) -> str:
    box, width = PLACES[name]
    rgb = np.asarray(Image.open(HERE / "art" / "places.webp").convert("RGB").crop(box)).copy()
    # Fill the rounded corners from the sky beside them, row by row.
    for y in range(ROUND):
        gap = int(np.ceil(ROUND - np.sqrt(ROUND**2 - (ROUND - y - 0.5) ** 2))) + 2
        rgb[y, :gap] = rgb[y, gap : gap + 4].mean(0)
        rgb[y, -gap:] = rgb[y, -gap - 4 : -gap].mean(0)
    big = Image.fromarray(rgb).resize((rgb.shape[1] * UP, rgb.shape[0] * UP), Image.LANCZOS)
    big = Image.fromarray(cv2.bilateralFilter(np.asarray(big), 9, 16, 6))
    art = big.resize((width, round(width * big.height / big.width)), Image.LANCZOS)
    out = WEB / "art" / f"place-{name}.webp"
    art.save(out, quality=86, method=6)
    return f"place-{name} {art.width}x{art.height}, {out.stat().st_size // 1024} KB"


def blurred(name: str) -> str:
    """The picture's colors as CSS gradients, which stand in for it while it loads."""
    small = Image.open(WEB / "art" / f"place-{name}.webp").convert("RGB").resize((3, 4), Image.BOX)
    color = lambda x, y: "#%02x%02x%02x" % small.getpixel((x, y))
    spots = [f"radial-gradient(75% 50% at {left}% {top}%, {color(x, y)}, {color(x, y)}00)"
             for x, left in ((0, 0), (2, 100)) for y, top in enumerate((5, 37, 65, 95))]
    middle = f"linear-gradient({', '.join(color(1, y) for y in range(4))})"
    return f"  --blur-{name}: {', '.join([*spots, middle])};"


def make(name: str) -> str:
    height = STICKERS[name][1]
    art = cut(name)
    if name == "hug":
        for label, size, room in [("180", 180, 0.86), ("192", 192, 0.86), ("512", 512, 0.86), ("maskable-512", 512, 0.68)]:
            icon(art, size, room).save(WEB / "icons" / f"kudukka-{label}.png", optimize=True)
    art = art.resize((round(art.width * height / art.height), height), Image.LANCZOS)
    out = WEB / "art" / f"{name}.webp"
    art.save(out, quality=88, method=6)
    return f"{name} {art.width}x{art.height}, {out.stat().st_size // 1024} KB"


if __name__ == "__main__":
    (WEB / "art").mkdir(exist_ok=True)
    print(logo())
    with ProcessPoolExecutor(4) as pool:
        print(*pool.map(make, STICKERS), *pool.map(place, PLACES), sep="\n")
        print("\nFor js/coco.js:", *pool.map(mascot, MASCOTS), sep="\n")
    print("\nFor css/themes.css:", *map(blurred, PLACES), sep="\n")
