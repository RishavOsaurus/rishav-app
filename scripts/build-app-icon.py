"""Builds the coin app icon set from the owner's portrait.

Usage: python scripts/build-app-icon.py docs/logo.jpeg assets/images
(needs Pillow: pip install pillow)
"""
import sys
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]
TEAL = (15, 58, 52)          # tokens: accent / bar #0F3A34
FACE_BG = (17, 58, 52)       # the portrait's own background
RIM_OUT, RIM_HI, RIM_IN = (194, 211, 204), (218, 226, 222), (150, 172, 164)
portrait = Image.open(SRC).convert('RGB')

def coin_rgba(size=1024):
    """The coin alone on a transparent square, drawn at 1024 then scaled."""
    c = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    shadow = Image.new('L', (1024, 1024), 0)
    ImageDraw.Draw(shadow).ellipse((112, 132, 912, 932), fill=110)
    shadow = shadow.filter(ImageFilter.GaussianBlur(24))
    c.paste((6, 24, 21, 255), (0, 0), shadow)
    d = ImageDraw.Draw(c)
    d.ellipse((112, 112, 912, 912), fill=RIM_OUT + (255,))
    d.ellipse((124, 124, 900, 900), fill=RIM_HI + (255,))
    d.ellipse((140, 140, 884, 884), fill=RIM_IN + (255,))
    d.ellipse((146, 146, 878, 878), fill=FACE_BG + (255,))
    face = portrait.crop((132, 160, 892, 920)).resize((760, 760), Image.LANCZOS)
    m = Image.new('L', (760, 760), 0); ImageDraw.Draw(m).ellipse((0, 0, 759, 759), fill=255)
    c.paste(face, (132, 132), m)
    ImageDraw.Draw(c).ellipse((132, 132, 891, 891), outline=RIM_OUT + (255,), width=10)
    return c if size == 1024 else c.resize((size, size), Image.LANCZOS)

coin = coin_rgba()

# iOS / default icon: 1024 square, opaque (iOS rounds the corners itself).
icon = Image.new('RGB', (1024, 1024), TEAL); icon.paste(coin, (0, 0), coin)
icon.save(f'{OUT}/icon.png')

# Android adaptive foreground: coin shrunk into the safe zone, transparent around it.
fg = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
s = int(1024 * 0.74); small = coin.resize((s, s), Image.LANCZOS)
fg.paste(small, ((1024 - s) // 2, (1024 - s) // 2), small)
fg.save(f'{OUT}/android-icon-foreground.png')

# Android themed (monochrome) icon: the rim plus the face's light areas, as a single-colour mask.
mono = Image.new('L', (1024, 1024), 0); md = ImageDraw.Draw(mono)
md.ellipse((112, 112, 912, 912), fill=255); md.ellipse((146, 146, 878, 878), fill=0)
face = portrait.crop((132, 160, 892, 920)).resize((760, 760), Image.LANCZOS).convert('L')
face = face.point(lambda v: 255 if v > 150 else 0)
fm = Image.new('L', (760, 760), 0); ImageDraw.Draw(fm).ellipse((0, 0, 759, 759), fill=255)
mono.paste(face, (132, 132), fm)
mono = mono.resize((s, s), Image.LANCZOS)
mono_out = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
mono_out.paste((255, 255, 255, 255), ((1024 - s) // 2, (1024 - s) // 2), mono)
mono_out.save(f'{OUT}/android-icon-monochrome.png')

# Web favicon.
icon.resize((48, 48), Image.LANCZOS).save(f'{OUT}/favicon.png')
print('built')
