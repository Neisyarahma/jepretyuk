import sys
import os
from PIL import Image

image_path = r"c:\xampp\htdocs\JepretYuk\src\main\resources\static\uploads\photos\jepret_20260625_161505_b30ebe64.png"
if not os.path.exists(image_path):
    print(f"File not found: {image_path}")
    sys.exit(1)

with Image.open(image_path) as img:
    print(f"Format: {img.format}, Size: {img.size}, Mode: {img.mode}")
    rgba_img = img.convert('RGBA')
    coords = [
        (500, 520),   # Center of Slot 1
        (500, 1086),  # Center of Slot 2
        (500, 1652),  # Center of Slot 3
        (10, 10)      # Frame border
    ]
    for x, y in coords:
        r, g, b, a = rgba_img.getpixel((x, y))
        print(f"Pixel at ({x}, {y}): R={r}, G={g}, B={b}, Alpha={a}")
