# The fronts of the totem pole, cut out of the picture it is made after. Usage: totem-picture.py <picture, 1440 px wide> ->
# src/assets/totem.webp, one sheet with a piece for every link, and its table PAINT, written into src/totem.js.
import sys, re, cv2, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt
IDS = dict(gorilla=2395, grandfather=2117, cat=1876, mushroom=1672, bear=1420, fox=1180, dino=1030, rabbit=1180, ape=895, sheep=785, cookie=590, cloud=555, star=375)
X0, Y0, U, W, K = 440, 60, 275, 1024, .80
pic = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float)[Y0:Y0 + 2380, X0:X0 + 620]

# The visible outline of every link in the picture, drawn by hand in its pixels
OUT = dict(
  gorilla=[[(549,2150),(560,2128),(590,2120),(640,2128),(727,2138),(810,2130),(870,2120),(893,2126),(901,2145),(905,2180),(925,2168),(945,2185),(948,2220),(935,2255),(915,2265),(918,2300),(926,2340),(920,2362),(890,2378),(727,2386),(560,2376),(534,2358),(527,2320),(533,2285),(538,2264),(520,2255),(506,2225),(507,2190),(525,2169),(545,2178)]],
  grandfather=[[(568,1886),(590,1876),(660,1880),(727,1882),(800,1880),(860,1874),(880,1888),(889,1930),(903,1926),(916,1945),(917,1980),(905,2008),(893,2012),(897,2060),(898,2095),(885,2110),(830,2122),(727,2130),(640,2124),(570,2108),(557,2090),(560,2010),(546,2000),(537,1970),(541,1935),(555,1927),(563,1930)]],
  cat=[[(568,1745),(562,1700),(560,1660),(568,1632),(580,1628),(610,1645),(668,1685),(727,1676),(795,1684),(840,1652),(875,1632),(890,1638),(897,1670),(896,1710),(890,1745),(901,1790),(903,1830),(890,1868),(870,1876),(800,1866),(727,1868),(650,1868),(590,1880),(567,1860),(556,1820),(558,1780)]],
  mushroom=[[(740,1365),(690,1370),(640,1388),(590,1422),(550,1465),(527,1510),(523,1540),(535,1565),(575,1580),(612,1582),(606,1630),(600,1645),(640,1658),(680,1678),(727,1670),(790,1678),(830,1650),(850,1635),(846,1580),(890,1578),(920,1560),(930,1535),(925,1500),(900,1455),(855,1410),(800,1378)]],
  bear=[[(573,1235),(575,1200),(595,1174),(625,1168),(650,1180),(727,1186),(815,1182),(845,1168),(880,1180),(892,1210),(890,1240),(895,1300),(890,1350),(880,1390),(885,1415),(870,1425),(850,1405),(800,1374),(740,1361),(690,1366),(640,1384),(600,1415),(580,1425),(569,1405),(580,1375),(572,1330)]],
  fox=[[(582,1140),(584,1110),(597,1075),(588,1035),(588,1005),(597,992),(640,1015),(680,1040),(727,1030),(790,1036),(830,1015),(880,992),(892,1010),(890,1055),(886,1080),(904,1130),(905,1145),(880,1170),(845,1165),(820,1178),(727,1182),(650,1174),(625,1165),(600,1172),(585,1155)],[(880,1420),(884,1370),(905,1330),(950,1295),(980,1262),(1000,1260),(1018,1275),(1036,1320),(1038,1360),(1028,1405),(1000,1448),(945,1472),(905,1455)]],
  dino=[[(650,935),(655,905),(672,885),(690,872),(706,864),(722,873),(740,872),(752,856),(762,850),(776,870),(800,866),(815,876),(830,890),(845,896),(858,905),(852,925),(880,945),(880,962),(893,974),(905,965),(912,973),(928,960),(938,963),(935,985),(918,1012),(900,1022),(893,1000),(880,992),(830,1014),(780,1031),(727,1026),(690,1034),(668,1028),(670,1000),(655,970)]],
  rabbit=[[(466,960),(480,942),(505,950),(560,1015),(545,1030),(510,1030),(480,1000),(465,975)],[(524,935),(535,916),(555,918),(585,960),(590,1010),(575,1030),(540,980)],[(459,1100),(465,1065),(490,1035),(530,1024),(580,1035),(590,1060),(582,1110),(575,1165),(545,1180),(510,1180),(475,1155)],[(548,1182),(578,1180),(574,1230),(570,1255),(560,1258)],[(524,1310),(530,1285),(552,1262),(572,1258),(571,1330),(560,1342),(535,1336)],[(568,900),(572,892),(620,898),(648,882),(660,885),(650,905),(645,930),(580,930)],[(850,897),(882,892),(882,920),(866,928)],[(597,932),(652,932),(650,960),(668,990),(668,1025),(640,1012),(602,992),(596,965)]],
  ape=[[(625,725),(640,712),(680,704),(738,705),(795,705),(830,725),(842,752),(858,760),(858,790),(846,800),(880,835),(888,870),(885,893),(850,894),(818,878),(800,864),(776,866),(762,848),(750,853),(735,870),(700,862),(672,878),(648,896),(600,896),(575,885),(572,850),(585,810),(612,790),(608,765),(622,755)]],
  sheep=[[(602,600),(612,580),(640,576),(727,568),(830,578),(855,582),(862,602),(890,604),(910,625),(912,660),(895,680),(875,682),(885,720),(882,760),(870,782),(855,775),(848,755),(830,722),(795,700),(738,700),(680,700),(640,706),(622,730),(610,755),(596,780),(578,765),(570,725),(580,680),(558,680),(540,655),(542,625),(565,604),(590,606)]],
  cookie=[[(620,560),(625,530),(645,502),(727,502),(815,502),(838,530),(842,570),(820,574),(727,564),(640,572)]],
  cloud=[[(597,405),(610,380),(650,368),(690,350),(735,338),(780,350),(820,372),(855,392),(867,430),(895,465),(901,500),(890,535),(850,547),(838,530),(815,501),(727,496),(650,498),(625,525),(610,540),(575,530),(558,495),(563,455),(590,430)]],
  star=[[(728,103),(746,114),(768,152),(784,180),(796,187),(830,188),(866,193),(884,206),(886,222),(874,244),(845,272),(834,288),(840,312),(851,345),(848,364),(820,368),(780,346),(735,334),(690,346),(650,364),(622,374),(612,360),(610,348),(616,318),(622,296),(617,286),(585,254),(568,226),(569,208),(582,196),(625,190),(660,186),(672,174),(690,142),(710,114)]])
def outline(name):
    k = 4; im = Image.new('L', (620 * k, 2380 * k)); d = ImageDraw.Draw(im)
    for q in OUT[name]: d.polygon([((x - X0) * k, (y - Y0) * k) for x, y in q], fill=255)
    return np.asarray(im.resize((620, 2380), Image.BOX)) > 128

def shrink(m, n):
    for _ in range(n): m = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)
    return m
def lin(c): return (c / 255.) ** 2.2
def soft(c, m, d):
    """The colour of the visible part without its detail, carried on into what is hidden: the further away, the softer."""
    out = None; m = m.astype(np.float32)
    for g in (2, 5, 10, 20, 40, 80):
        w = cv2.GaussianBlur(m, (0, 0), g); q = cv2.GaussianBlur((c * m[..., None]).astype(np.float32), (0, 0), g) / np.maximum(w, 1e-6)[..., None]
        if out is None: out = q; continue
        k = np.clip((d - g * .8) / (g * .8), 0, 1)[..., None]; out = out * (1 - k) + q * k
    return out
# Plain material without anything on it, for sides, backs and what is hidden: where to take it, and how large a piece to sew together of it
FROM = dict(
  choc=(192, 128, [(640, 2354, 806, 2384)]), knit=(160, 128, [(650, 1690, 804, 1724)]), wood=(224, 128, [(706, 1886, 750, 1955), (610, 2086, 768, 2116), (800, 2090, 858, 2116)]),
  fur=(192, 160, [(912, 1372, 985, 1445)], 44, 16), wool=None,
  crumb=(128, 128, [(706, 1210, 766, 1248), (640, 1266, 664, 1335), (804, 1270, 828, 1335)]), cap=(192, 128, [(655, 1388, 822, 1424), (655, 1424, 830, 1470)]))
USES = dict(gorilla='choc', grandfather='wood', cat='knit', mushroom='cap', bear='crumb', fox='fur', sheep='wool', cookie='crumb')
full = lin(pic); GAIN = .36
def flat(q): q = q.astype(np.float32); g = cv2.GaussianBlur(q, (0, 0), 14, borderType=cv2.BORDER_REFLECT); q = q / np.maximum(g, .002); return np.clip(q / q.mean(), .35, 2.6)
def sew(w, h, places, B=28, L=10):
    """Image quilting: small squares, each chosen so that it fits those already lying there; it goes on over all four edges."""
    src = [flat((full[b - Y0:d - Y0, a - X0:c - X0] * (.3, .5, .2)).sum(2)) for a, b, c, d in places]; out, got = np.zeros((h, w), 'f4'), np.zeros((h, w), 'f4'); rnd = np.random.default_rng(3); step = B - L
    nx, ny = -(-w // step), -(-h // step)
    for y in [round(k * h / ny) for k in range(ny)]:
        for x in [round(k * w / nx) for k in range(nx)]:
            iy, ix = np.ix_((np.arange(B) + y) % h, (np.arange(B) + x) % w); have, gm = out[iy, ix], got[iy, ix]; best = []
            for q in src:
                b = min(B, *q.shape)
                if q.shape[0] < B or q.shape[1] < B: q = cv2.copyMakeBorder(q, 0, max(0, B - q.shape[0]), 0, max(0, B - q.shape[1]), cv2.BORDER_REFLECT)
                e = cv2.matchTemplate(q, have, cv2.TM_SQDIFF, mask=gm) if gm.any() else rnd.random((q.shape[0] - B + 1, q.shape[1] - B + 1)).astype('f4')
                for k in np.argsort(e.ravel())[:4]: v, u = divmod(k, e.shape[1]); best.append((e[v, u], rnd.random(), q[v:v + B, u:u + B]))
            best.sort(key=lambda t: t[0]); best = [t for t in best if t[0] <= best[0][0] * 1.08 + 1e-6]; new = best[rnd.integers(len(best))][2]
            r = np.minimum(np.arange(B) + 1, B - np.arange(B)) / (L * .6); k = np.clip(np.minimum.outer(r, r), 0, 1); k = np.where(gm > 0, k, 1); out[iy, ix] = have * (1 - k) + new * k; got[iy, ix] = 1
    return np.repeat((out / out.mean())[..., None], 3, 2)
TILES = {n: sew(*q) for n, q in FROM.items() if q}; TILES['fur'] = TILES['fur'] ** .7
TILES = {n: TILES.get(n) for n in FROM}
def curls(w, h):
    """Wool: little round knots close together, lit from above on the right. (There is too little plain wool in the picture to sew with.)"""
    r = np.random.default_rng(5); P = []
    for _ in range(40000):
        p = r.random(2) * (w, h)
        if all(np.hypot((p[0] - q[0] + w / 2) % w - w / 2, (p[1] - q[1] + h / 2) % h - h / 2) > 13.5 for q in P): P.append(p)
    yy, xx = np.mgrid[:h, :w].astype('f4'); H = np.full((h, w), 0, 'f4')
    for x, y in P: s = r.uniform(11, 14); d = ((xx - x + w / 2) % w - w / 2) ** 2 + ((yy - y + h / 2) % h - h / 2) ** 2; H = np.maximum(H, np.sqrt(np.maximum(0, s * s - d)))
    soft = lambda a, g: cv2.GaussianBlur(np.tile(a, (3, 3)), (0, 0), g)[h:2 * h, w:2 * w]; H = soft(H, 1.5); gx, gy = np.roll(H, -1, 1) - np.roll(H, 1, 1), np.roll(H, -1, 0) - np.roll(H, 1, 0)
    L = 1 + .16 * np.clip(-gx * .6 + gy * .9, -1.4, 1.4) + .26 * np.clip((H - 9) / 5, -1.6, .8) + .05 * soft(r.standard_normal((h, w)).astype('f4'), 1.1); return np.repeat((L / L.mean())[..., None], 3, 2)
TILES['wool'] = curls(192, 160)
def wrap(t, x, y): h, w = t.shape[:2]; return t[np.round(y).astype(int) % h, np.round(x).astype(int) % w]
to8 = lambda c: np.clip(np.clip(c, 0, 1) ** (1 / 2.2) * 255, 0, 255).astype('uint8')
FUZZY = dict(fox=8, rabbit=8, cloud=9, sheep=8, star=7, cat=7, dino=7)
parts = []
for name, foot in IDS.items():
    m = shrink(outline(name), FUZZY.get(name, 5)); ys, xs = np.nonzero(m); E = 60; a, b, c, d = max(xs.min() - E, 0), max(ys.min() - E, 0), min(xs.max() + E, 620), min(ys.max() + E, 2380)
    mm, col = m[b:d, a:c], full[b:d, a:c]; src = mm.copy(); yy, xx = np.mgrid[b:d, a:c]
    if name in ('bear', 'cookie', 'grandfather', 'cat'): hi, lo = pic[b:d, a:c].max(2), pic[b:d, a:c].min(2); src &= shrink((hi - lo) / np.maximum(hi, 1) > (.42 if name != 'cat' else .30), 3) | (name == 'cat') & (yy + Y0 > 1720) & mm # not the icing
    far = distance_transform_edt(~src); low = soft(col, src, far)
    if name in USES: low = low * wrap(TILES[USES[name]], xx, yy)
    if name == 'mushroom': # below, the stem goes on, not the cap
        stem = mm & (np.abs(xx + X0 - 727) < 105) & (yy + Y0 > 1600); low = np.where((yy + Y0 > 1600)[..., None], soft(col, stem, distance_transform_edt(~stem)), low)
    dist = distance_transform_edt(~mm); rgb = np.where(mm[..., None], col, low)
    al = np.clip((52 - dist) / 30, 0, 1); size = (round((c - a) * K), round((d - b) * K)); q = Image.fromarray(to8(rgb)).resize(size, Image.LANCZOS); q.putalpha(Image.fromarray((al * 255).astype('uint8')).resize(size, Image.LANCZOS)); parts.append((name, foot, a, b, c, d, q))
for name in TILES: # with its own other side round the edge, so that nothing foreign comes in from afar
    t = TILES[name]; h, w = t.shape[:2]; yy, xx = np.mgrid[-10:h + 10, -10:w + 10]; q = Image.fromarray(to8(wrap(t, xx, yy) * GAIN)).resize((round((w + 20) * K), round((h + 20) * K)), Image.LANCZOS); q.putalpha(255); parts.append((name, None, 0, 0, w + 20, h + 20, q))
x = y = row = 0; at = {}
for p in sorted(parts, key=lambda p: -p[6].height):
    w, h = p[6].size
    if x + w > W: x, y, row = 0, y + row + 4, 0
    at[p[0]] = (x, y); x += w + 4; row = max(row, h)
H = -(-(y + row) // 4) * 4; sheet = np.zeros((H, W, 4), 'uint8'); table, tiles = [], []
for name, foot, a, b, c, d, q in parts:
    x, y = at[name]; w, h = q.size; sheet[y:y + h, x:x + w] = np.asarray(q); kx, ky = w / (c - a), h / (d - b)
    if foot: table.append(f"  {name}: new THREE.Vector4({U * kx / W:.6f}, {U * ky / H:.6f}, {(x + (727 - X0 - a) * kx) / W:.6f}, {1 - (y + (foot - Y0 - b) * ky) / H:.6f}),")
    else: tiles.append(f"  [{(x + 10 * kx) / W:.6f}, {1 - (y + h - 10 * ky) / H:.6f}, {(c - 20) * kx / W:.6f}, {(d - 20) * ky / H:.6f}, {(c - 20) / U:.4f}, {(d - 20) / U:.4f}], // {name}")
Image.fromarray(sheet).save('src/assets/totem.webp', quality=86, alpha_quality=80, method=6, exact=True)
s = open('src/totem.js').read(); s = re.sub(r'const PAINT = \{\n.*?\};', lambda _: 'const PAINT = {\n' + '\n'.join(table) + '\n};', s, flags=re.S); s = re.sub(r'const STUFF = \[\n.*?^\];', lambda _: 'const STUFF = [\n' + '\n'.join(tiles) + '\n];', s, flags=re.S | re.M); open('src/totem.js', 'w').write(s); print(W, H) 
