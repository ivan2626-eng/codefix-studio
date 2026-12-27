"""Genera el icono de CodeFix Studio (icon.ico y icon.png)."""
from pathlib import Path
from PIL import Image, ImageDraw

BASE = Path(__file__).resolve().parent
SIZE = 256
img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

# Fondo redondeado con degradado azul -> violeta
radius = 56
grad = Image.new("RGBA", (SIZE, SIZE))
gp = grad.load()
for y in range(SIZE):
    for x in range(SIZE):
        t = (x + y) / (2 * (SIZE - 1))
        r = int(79 + (124 - 79) * t)
        g = int(139 + (92 - 139) * t)
        b = int(255 + (255 - 255) * t)
        gp[x, y] = (r, g, b, 255)
mask = Image.new("L", (SIZE, SIZE), 0)
ImageDraw.Draw(mask).rounded_rectangle((8, 8, SIZE - 8, SIZE - 8), radius=radius, fill=255)
img.paste(grad, (0, 0), mask)

# Símbolo </> estilo editor
white = (255, 255, 255, 255)
d.line([(92, 92), (58, 128), (92, 164)], fill=white, width=14, joint="curve")
d.line([(164, 92), (198, 128), (164, 164)], fill=white, width=14, joint="curve")
d.line([(142, 78), (114, 178)], fill=white, width=13)

img.save(BASE / "icon.png")
img.save(BASE / "icon.ico", format="ICO", sizes=[(256, 256), (64, 64), (48, 48), (32, 32), (16, 16)])
print("Icono creado:", BASE / "icon.ico")
