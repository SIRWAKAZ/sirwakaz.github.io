"""Crop the seven showcase slides (16:10) from committed screenshots. Proof points are fractions of the slide."""
import json, sys
from pathlib import Path
from PIL import Image
W = Path('assets/work'); SHOTS = Path('../portfolio/assets/shots/review')
SLIDES = [
 # name, source, top offset after scaling to 1440 wide, proof (x, y), label
 ('ledgerlift', W/'ledgerlift-lab-1440.webp', 0, (.80, .86), 'Second payment refused'),
 ('lantern', Path('assets/lantern.jpg'), 0, (.45, .66), 'Read-then-write at line 47'),
 ('tollgate', W/'tollgate-inspector.webp', 0, (.88, .38), 'Signature verified'),
 ('procura', SHOTS/'procura-1440-dark.webp', 40, (.70, .89), 'Related-party supplier flagged'),
 ('tenancy', W/'tenancy-ledger-1440.webp', 0, (.88, .31), 'Balance after payment'),
 ('taskline', W/'taskline-board-1440.webp', 0, (.67, .26), 'Column at its limit, 3 of 3'),
 ('signalroom', W/'signalroom-alert-1440.webp', 60, (.64, .82), 'Outlier with cited evidence'),
]
out = Path('assets/slides'); out.mkdir(exist_ok=True)
meta = []
for name, src, top, proof, label in SLIDES:
    im = Image.open(src).convert('RGB')
    im = im.resize((1440, round(im.height * 1440 / im.width)), Image.LANCZOS)
    im = im.crop((0, top, 1440, top + 900))
    for w in (1440, 720):
        im.resize((w, w * 900 // 1440), Image.LANCZOS).save(out / f'{name}-{w}.webp', quality=74, method=6)
    meta.append(dict(name=name, x=proof[0], y=proof[1], label=label))
if '--check' in sys.argv:
    from PIL import ImageDraw
    sheet = Image.new('RGB', (1460, 4 * 460), 'white')
    for k, m in enumerate(meta):
        im = Image.open(out / f"{m['name']}-720.webp"); d = ImageDraw.Draw(im)
        x, y = m['x'] * 720, m['y'] * 450; d.ellipse((x-9, y-9, x+9, y+9), outline='red', width=4)
        sheet.paste(im, ((k % 2) * 740, (k // 2) * 460))
    sheet.save(sys.argv[-1])
Path('tools/slides.json').write_text(json.dumps(meta, indent=1))
print(len(meta), 'slides')
