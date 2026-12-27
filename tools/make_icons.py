"""Draws the app icons. Run from the project folder: python tools/make_icons.py"""
from pathlib import Path

from PIL import Image, ImageDraw

BAND, MARK, WHITE = "#0E3D3A", "#F5B52E", "#FFFFFF"
S = 2048  # drawn large, then scaled down for smooth edges
OUT = Path(__file__).parent.parent / "web" / "icons"


def draw(scale: float) -> Image.Image:
    """The home screen's budget bar, stacked over two shorter ones."""
    image = Image.new("RGB", (S, S), BAND)
    d = ImageDraw.Draw(image)
    bar, gap = 250 * scale, 130 * scale
    left = S / 2 - 640 * scale
    top = S / 2 - (3 * bar + 2 * gap) / 2
    for i, (width, colour) in enumerate([(1280, MARK), (860, WHITE), (480, WHITE)]):
        y = top + i * (bar + gap)
        d.rounded_rectangle((left, y, left + width * scale, y + bar), radius=bar / 2, fill=colour)
    return image


OUT.mkdir(parents=True, exist_ok=True)
for name, size, scale in [
    ("icon-180", 180, 1), ("icon-192", 192, 1), ("icon-512", 512, 1), ("icon-maskable-512", 512, 0.82),
]:
    draw(scale).resize((size, size), Image.LANCZOS).save(OUT / f"{name}.png", optimize=True)
