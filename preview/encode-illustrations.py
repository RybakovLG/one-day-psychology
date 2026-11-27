import sys
from pathlib import Path

from PIL import Image


source_dir, output_dir, extension, quality = sys.argv[1:]
formats = {
    "avif": ("AVIF", {"subsampling": "4:4:4", "speed": 6}),
    "webp": ("WEBP", {"method": 6}),
    "jpg": ("JPEG", {"subsampling": 0, "optimize": True, "progressive": True}),
}
image_format, options = formats[extension]
for day in range(1, 8):
    with Image.open(Path(source_dir) / f"day-{day}.png") as original:
        original.convert("RGB").save(
            Path(output_dir) / f"day-{day}.{extension}",
            format=image_format,
            quality=int(quality),
            **options,
        )
