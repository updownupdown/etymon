"""Render the PWA icons (PNG) from a simple glyph. Run: npm run icons."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
INK, PAPER, ACCENT = "#161A22", "#F6F7F9", "#3D4DB7"
FONT_CANDIDATES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    "/System/Library/Fonts/Supplemental/Georgia Bold.ttf",
]


def font(size):
    for path in FONT_CANDIDATES:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default(size)


def icon(size, safe=1.0, radius=0.22):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if radius:
        d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * radius), fill=INK)
    else:
        d.rectangle([0, 0, size, size], fill=INK)
    f = font(int(size * 0.62 * safe))
    d.text((size / 2, size * 0.47), "e", font=f, fill=PAPER, anchor="mm")
    bar_w, bar_h = size * 0.34 * safe, size * 0.05 * safe
    y = size / 2 + size * 0.26 * safe
    d.rounded_rectangle([size / 2 - bar_w / 2, y, size / 2 + bar_w / 2, y + bar_h], radius=int(bar_h / 2), fill=ACCENT)
    return img


OUT.mkdir(parents=True, exist_ok=True)
icon(192).save(OUT / "icon-192.png")
icon(512).save(OUT / "icon-512.png")
icon(512, safe=0.75, radius=0).save(OUT / "icon-maskable-512.png")
icon(180, radius=0).save(OUT / "apple-touch-icon.png")
print("icons written to", OUT)
