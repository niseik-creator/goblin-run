"""Draws the figures for the loading screen (eight pictures of each, balancing) again from the models and puts them in src/assets.
   python tools/pictures.py         only the figures
   python tools/pictures.py all     also the island, ring, house and the other things of the loading screen
Needs Pillow. Starts and stops its own dev server on port 5203; no other may be running for the project."""
import glob, os, subprocess, sys, tempfile, time, urllib.request
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
ALL = 'all' in sys.argv[1:]; out = tempfile.mkdtemp(); LOAD, WHO = 'src/assets/load', 'src/assets/who'; os.makedirs(WHO, exist_ok=True)
server = subprocess.Popen(['node', 'node_modules/vite/bin/vite.js', '--port', '5203', '--strictPort'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(60): # wait until it answers
        try: urllib.request.urlopen('http://localhost:5203/tools/sprites.html', timeout=1); break
        except OSError: time.sleep(.2)
    subprocess.run(['node', 'tools/sprites.mjs', out, 'http://localhost:5203/tools/sprites.html', '' if ALL else '_'], check=True)
finally:
    server.terminate()

def save(im, path, q=80):
    im.save(path, quality=q, method=6); print(path, im.size, os.path.getsize(path))

ids = [os.path.basename(p)[:-len('_sway_0.png')] for p in sorted(glob.glob(f'{out}/*_sway_0.png'))]
for i in ids:
    F = [Image.open(f'{out}/{i}_sway_{k}.png') for k in range(8)]; W, H = F[0].size; w, h = W * 500 // H, 500
    strip = Image.new('RGBA', (w * 8, h))
    for k, f in enumerate(F):
        b = f.getbbox()
        if b[0] < 2 or b[1] < 2 or b[2] > W - 2 or b[3] > H - 1: print('WARNING: cut off', i, k, b, (W, H))
        strip.paste(f.resize((w, h), 3), (w * k, 0))
    save(strip, f'{WHO}/{i}_sway.webp', 78)
    if i == 'gnist': b = F[0].getbbox(); print('gnist height in units', (b[3] - b[1]) / 200)
if ALL: # longest side in pixels
    for n, k in dict(island=900, pink=360, mint=360, blue=300, orange=260, pop=260, pop2=260, fluff=300, house=460, gem=120, ring=860, swirl=480).items():
        im = Image.open(f'{out}/{n}.png'); im = im.crop(im.getbbox()); q = k / max(im.size); save(im.resize((round(im.width * q), round(im.height * q)), 3), f'{LOAD}/{n}.webp', 82)
