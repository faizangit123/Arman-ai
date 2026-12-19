"""Measure B01 from one standard private frame or a verify_voice_matrix directory."""
import base64
import io
import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

from PIL import Image, ImageChops, ImageDraw


def measure(frame):
    width, height = frame.size
    scale = width / 412
    assert height == 892 * scale, "Use a full-screen 412 x 892 dp capture including system bars"
    return tuple(value / scale for value in body_pixels(frame))


def body_pixels(frame):
    width, height = frame.size
    red, green, blue = frame.convert("RGB").split()
    warm = ImageChops.subtract(red, green).point(lambda x: 255 if x > 42 else 0)
    coral = ImageChops.subtract(red, blue).point(lambda x: 255 if x > 40 else 0)
    mask = ImageChops.darker(warm, coral)
    # Start below the eyes and follow only connected pixels, excluding the
    # floating spheres, logo and microphone even when their colors match.
    seed = (width // 2, round(height * .54))
    assert mask.getpixel(seed) == 255, "Expected a coral body below the eyes"
    ImageDraw.floodfill(mask, seed, 128)
    left, top, right, bottom = mask.point(lambda x: 255 if x == 128 else 0).getbbox()
    return ((left + right) / 2, (top + bottom) / 2, right - left, bottom - top)


def atlas_body(svg):
    # Read the local reference only. Never resolve external image URLs.
    for node in ET.parse(svg).iter():
        href = node.get("{http://www.w3.org/1999/xlink}href", "")
        prefix = "data:image/webp;base64,"
        if not href.startswith(prefix):
            continue
        with Image.open(io.BytesIO(base64.b64decode(href[len(prefix):]))) as art:
            scale = float(node.attrib["width"]) / art.width
            offsets = (float(node.attrib["x"]), float(node.attrib["y"]), 0, 0)
            return tuple(v * scale + d for v, d in zip(body_pixels(art), offsets))
    raise AssertionError(f"No B01 character in {svg}")


def compare_matrix(folder):
    atlas = Path(__file__).resolve().parents[2] / "design/v6/Arman V6 Atlas"
    profiles = json.loads((atlas / "viewport.json").read_text(encoding="utf8"))
    failures = []
    for name, (width, height, _) in profiles.items():
        expected = atlas_body(atlas / name / "B01.svg")
        with Image.open(folder / (name + ".png")) as frame:
            assert frame.size == (2 * width, 2 * height)
            actual = tuple(v / 2 for v in body_pixels(frame))
        print(name, "body center and size", actual, "reference", tuple(round(v, 2) for v in expected))
        # The approved Android still and embedded Atlas WebP have slightly
        # different silhouettes. Check Standard again against the tighter brief.
        if any(abs(a - b) > tol for a, b, tol in zip(actual, expected, (2, 6, 3, 5))):
            failures.append(name)
    assert not failures, f"Check B01 body geometry on {failures}"


if __name__ == "__main__":
    path = Path(sys.argv[1])
    if path.is_dir():
        compare_matrix(path)
        path = path / "Standard.png"
    with Image.open(path) as image:
        actual = measure(image)
    print("Body center and size (dp)", actual)
    target = (206, 437, 210, 234)
    assert all(abs(a - b) <= 2 for a, b in zip(actual, target)), (actual, target)
