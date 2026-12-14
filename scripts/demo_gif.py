"""Optional README demo animation; requires Pillow. Run from the project root."""
from pathlib import Path
from PIL import Image

capture = Path("docs/.capture")
images = []
for path in sorted(capture.glob("*.png")):
    with Image.open(path) as source:
        img = source.convert("RGB")
        img.thumbnail((960, 650), Image.Resampling.LANCZOS)
        images.append(img.quantize(colors=192))
if len(images) != 4:
    raise SystemExit("Run the E2E suite with RETRYDIFF_CAPTURE=1 first.")
images[0].save("docs/demo.gif", save_all=True, append_images=images[1:],
               duration=[2700, 4000, 2700, 2900], loop=0, optimize=True)
