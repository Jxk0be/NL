"""
Builds every logo file the site uses from the Rift League artwork.

  python scripts/render-brand.py [path/to/source-art]

The artwork is a purple, black and silver "R" emblem, supplied 2000x2000 on solid black
(import/rift-logo-2000.webp). With a path the black is taken out first (the emblem's silhouette stays
opaque; the glow around it is unblended from the black so it fades out) and the result is saved as the
transparent master logo.png. Without a path the
existing master is reused. Needs Pillow; the OG card's text uses the Big Shoulders Display font from
apps/web/node_modules (run `pnpm install` first).

Writes:
  apps/web/src/assets/brand/logo.png          master: the art on transparent, trimmed, lossless
  apps/web/src/assets/brand/logo-1440.webp    the art, 1440px tall (landing hero on high-density screens)
  apps/web/src/assets/brand/logo-960.webp     the art, 960px tall (BrandLogo full, big sizes)
  apps/web/src/assets/brand/logo-480.webp     the art, 480px tall (BrandLogo full, small sizes)
  apps/web/src/assets/brand/emblem.png        square crop of the art (icons, large emblem)
  apps/web/src/assets/brand/emblem-192.webp   192px square (header lockup, menus, emblem)
  netlify/og/emblem.png + apps/web/public/og-assets/emblem.png   256px square (link preview cards)
  apps/web/public/favicon-32.png, apple-touch-icon.png, icon-192.png, icon-512.png (art on ink)
  apps/web/public/og.png                      1200x630: emblem left, league name right, accent rule
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
BRAND = ROOT / 'apps/web/src/assets/brand'
PUBLIC = ROOT / 'apps/web/public'
FONTS = ROOT / 'apps/web/node_modules/@fontsource/big-shoulders-display/files'

INK = (10, 10, 11, 255)  # --color-bg
BONE = (236, 231, 222)  # --color-text
ASH = (162, 157, 149)  # --color-muted
ACCENT = (178, 107, 255)  # --color-accent (violet)
NAME = ('RIFT', 'LEAGUE')


def from_source(path: str) -> Image.Image:
    """Art painted on black -> the art in color on transparent, trimmed.

    The silhouette (anything brighter than near-black, with its enclosed holes filled) stays opaque, so
    the dark metal and shadows inside the emblem keep their black. Outside it, the black is unblended
    (alpha = the brightest channel, color divided back up), so the violet glow fades out instead of
    sitting on a black square.
    """
    from PIL import ImageChops, ImageDraw, ImageFilter, ImageMath
    im = Image.open(path).convert('RGB')
    W, H = im.size
    r, g, b = im.split()
    bright = ImageChops.lighter(ImageChops.lighter(r, g), b)
    # Silhouette: brighter than near-black, then fill every hole the outside can't reach.
    # Worked out at a quarter size: the art's gaps are closed (grow, fill, shrink back) so the dark swirls
    # inside the bowl of the R count as inside even where a thin gap reaches the edge.
    q = 4
    sil = bright.resize((W // q, H // q), Image.BILINEAR).point(lambda v: 255 if v > 40 else 0)
    sil = sil.filter(ImageFilter.MaxFilter(11))
    w, h = sil.size
    for corner in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if sil.getpixel(corner) == 0:
            ImageDraw.floodfill(sil, corner, 128)
    sil = sil.point(lambda v: 0 if v == 128 else 255).filter(ImageFilter.MinFilter(11))
    inside = sil.resize((W, H), Image.BILINEAR).filter(ImageFilter.GaussianBlur(3))
    alpha = ImageChops.lighter(inside, bright)
    def unblend(c):
        return ImageMath.unsafe_eval('convert(min(c * 255 / max(a, 1), 255), "L")', c=c, a=alpha)
    art = Image.merge('RGBA', (unblend(r), unblend(g), unblend(b), alpha))
    return trim(art)


def trim(img: Image.Image, pad: float = 0.02) -> Image.Image:
    box = img.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    if not box:
        return img
    p = round(max(img.size) * pad)
    l, t, r, b = box
    return img.crop((max(0, l - p), max(0, t - p), min(img.width, r + p), min(img.height, b + p)))


def fit_height(img: Image.Image, height: int) -> Image.Image:
    return img.resize((round(img.width * height / img.height), height), Image.LANCZOS)


def square(img: Image.Image) -> Image.Image:
    side = max(img.size)
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.alpha_composite(img, ((side - img.width) // 2, (side - img.height) // 2))
    return sq


def on_ink(img: Image.Image, size: int, inset: float) -> Image.Image:
    """The art centered on ink with `inset` padding (fraction of the side)."""
    canvas = Image.new('RGBA', (size, size), INK)
    inner = round(size * (1 - 2 * inset))
    art = img.copy()
    art.thumbnail((inner, inner), Image.LANCZOS)
    canvas.alpha_composite(art, ((size - art.width) // 2, (size - art.height) // 2))
    return canvas.convert('RGB')


def og_card(emblem: Image.Image) -> Image.Image:
    W, H = 1200, 630
    card = Image.new('RGBA', (W, H), INK)
    draw = ImageDraw.Draw(card)
    # Bone hairline frame with one cut corner (top right), like the site's cards.
    m, cut = 36, 40
    frame = [(m, m), (W - m - cut, m), (W - m, m + cut), (W - m, H - m), (m, H - m), (m, m)]
    draw.line(frame, fill=(58, 58, 64, 255), width=2)

    art = emblem.copy()
    art.thumbnail((430, 430), Image.LANCZOS)
    card.alpha_composite(art, (120, (H - art.height) // 2))

    x = 610
    big = ImageFont.truetype(str(FONTS / 'big-shoulders-display-latin-800-normal.woff'), 132)
    small = ImageFont.truetype(str(FONTS / 'big-shoulders-display-latin-700-normal.woff'), 46)
    y = 196
    draw.text((x, y), NAME[0], font=big, fill=BONE + (255,))
    # Accent rule under the name.
    rule_y = y + 150
    draw.rectangle((x, rule_y, x + 96, rule_y + 5), fill=ACCENT + (255,))
    # Tracked second line.
    tx, ty = x, rule_y + 26
    for ch in NAME[1]:
        draw.text((tx, ty), ch, font=small, fill=ASH + (255,))
        tx += draw.textlength(ch, font=small) + 14
    return card.convert('RGB')


def main():
    master_path = BRAND / 'logo.png'
    if len(sys.argv) > 1:
        art = from_source(sys.argv[1])
        art.save(master_path, optimize=True)
    art = trim(Image.open(master_path).convert('RGBA'))

    fit_height(art, 1440).save(BRAND / 'logo-1440.webp', quality=88, method=6)
    fit_height(art, 960).save(BRAND / 'logo-960.webp', quality=90, method=6)
    fit_height(art, 480).save(BRAND / 'logo-480.webp', quality=90, method=6)

    emblem = square(art)
    emblem.save(BRAND / 'emblem.png', optimize=True)
    emblem.resize((192, 192), Image.LANCZOS).save(BRAND / 'emblem-192.webp', quality=92, method=6)
    small = emblem.resize((256, 256), Image.LANCZOS)
    for path in (ROOT / 'netlify/og/emblem.png', PUBLIC / 'og-assets/emblem.png'):
        small.save(path, optimize=True)

    # Icons: the art on ink. Tiny sizes run nearly edge to edge so the R still reads.
    for name, size, inset in (
        ('favicon-32.png', 32, 0.02),
        ('apple-touch-icon.png', 180, 0.1),
        ('icon-192.png', 192, 0.1),
        ('icon-512.png', 512, 0.1),
    ):
        on_ink(emblem, size, inset).save(PUBLIC / name, optimize=True)

    og_card(emblem).save(PUBLIC / 'og.png', optimize=True)
    print(f'brand files written (art {art.width}x{art.height})')


if __name__ == '__main__':
    main()
