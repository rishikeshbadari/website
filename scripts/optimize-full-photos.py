#!/usr/bin/env python3
"""Shrink full-size gallery photos in pictures/full in place.

Each JPEG is resized so its longest edge is at most MAX_EDGE pixels and
re-encoded at QUALITY. A file is only replaced when that makes it at least
MIN_SAVING smaller, so running this again on already optimized photos leaves
them alone. The sRGB colour profile is kept; other metadata is dropped.

Usage (needs Pillow: pip install Pillow):
    python3 scripts/optimize-full-photos.py            # every photo
    python3 scripts/optimize-full-photos.py a.jpg ...  # only these files
"""
import io
import os
import sys
from pathlib import Path

from PIL import Image, ImageOps

MAX_EDGE = 2560
QUALITY = 90
MIN_SAVING = 0.10

FULL_DIR = Path(__file__).resolve().parent.parent / 'pictures' / 'full'


def optimize(path):
    before = path.stat().st_size
    with Image.open(path) as image:
        icc = image.info.get('icc_profile')
        image = ImageOps.exif_transpose(image).convert('RGB')
        resized = max(image.size) > MAX_EDGE
        if resized:
            image.thumbnail((MAX_EDGE, MAX_EDGE), Image.LANCZOS)
        buffer = io.BytesIO()
        image.save(buffer, 'JPEG', quality=QUALITY, subsampling='4:2:0',
                   optimize=True, progressive=True, icc_profile=icc)
    after = buffer.tell()
    if not resized and after > before * (1 - MIN_SAVING):
        print('kept     %s (%.1f MB)' % (path.name, before / 1e6))
        return before, before
    temporary = path.with_suffix('.tmp')
    temporary.write_bytes(buffer.getvalue())
    os.replace(temporary, path)
    print('shrunk   %s %.1f MB -> %.1f MB' % (path.name, before / 1e6, after / 1e6))
    return before, after


def main(arguments):
    paths = [Path(a) for a in arguments] or sorted(
        p for p in FULL_DIR.iterdir() if p.suffix.lower() in ('.jpg', '.jpeg'))
    total_before = total_after = 0
    for path in paths:
        before, after = optimize(path)
        total_before += before
        total_after += after
    print('Total: %.1f MB -> %.1f MB' % (total_before / 1e6, total_after / 1e6))


if __name__ == '__main__':
    main(sys.argv[1:])
