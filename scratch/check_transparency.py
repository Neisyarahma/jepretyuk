import sys
import os

try:
    from PIL import Image
    print("PIL is installed")
except ImportError:
    print("PIL is NOT installed")
    sys.exit(1)

image_path = r"c:\xampp\htdocs\JepretYuk\src\main\resources\static\frames\JepretYuk.png"
if not os.path.exists(image_path):
    print(f"File not found: {image_path}")
    sys.exit(1)

with Image.open(image_path) as img:
    print(f"Format: {img.format}, Size: {img.size}, Mode: {img.mode}")
    # Let's inspect some pixels in the photo slot areas
    # Custom slot 5 coordinates:
    # slot 1: x: 58, y: 273, w: 883, h: 494
    # Let's check a pixel in the center of slot 1: x: 500, y: 520
    if img.mode in ('RGBA', 'LA') or (img.mode == 'P' and 'transparency' in img.info):
        rgba_img = img.convert('RGBA')
        
        # Test coordinates
        coords = [
            (500, 520),  # Center of Slot 1
            (500, 1086), # Center of Slot 2
            (500, 1652), # Center of Slot 3
            (10, 10)     # Frame border (should be pink/cow print/non-transparent)
        ]
        
        for x, y in coords:
            r, g, b, a = rgba_img.getpixel((x, y))
            print(f"Pixel at ({x}, {y}): R={r}, G={g}, B={b}, Alpha={a} (Transparent? {a == 0})")
    else:
        print(f"Image does not support transparency (Mode: {img.mode})")
