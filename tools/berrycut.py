"""Cuts the eight berries out of the two reference videos and packs them into src/assets/berries.mp4: colours above, mattes below, one full turn that loops.
Usage: python tools/berrycut.py <frames of video 1> <frames of video 2> <workdir>   (folders with 001.png ...; needs numpy, opencv and ffmpeg)"""
import os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np
A, B, OUT = sys.argv[1:4]; HERE = os.path.dirname(os.path.abspath(__file__)); W, H, w, h, N = 320, 380, 256, 304, 120
# In the order of src/berries.json: video, left and top of its window
CELLS = [(A, 65, 130), (B, 61, 130), (B, 444, 130), (A, 451, 130), (A, 65, 538), (B, 56, 522), (A, 455, 538), (B, 444, 522)]
def cut(k):
    path, x0, y0 = CELLS[k]; last = None; out = []
    for n in range(1, N + 1):
        full = cv2.imread(f'{path}/{n:03d}.png'); im = full[y0:y0 + H, x0:x0 + W].copy(); assert im.shape == (H, W, 3)
        lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); m = np.full((H, W), cv2.GC_BGD, np.uint8)
        if last is None:
            cv2.ellipse(m, (160, 245), (134, 128), 0, 0, 360, cv2.GC_PR_FGD, -1); cv2.rectangle(m, (55, 8), (265, 150), cv2.GC_PR_BGD, -1)
            bright = cv2.GaussianBlur(im, (0, 0), 1.5).max(2); m[(m != cv2.GC_BGD) & (bright > 118)] = cv2.GC_PR_FGD; m[(m == cv2.GC_PR_FGD) & (bright < 62) & (np.arange(H)[:, None] < 118)] = cv2.GC_PR_BGD; cv2.ellipse(m, (160, 240), (84, 84), 0, 0, 360, cv2.GC_FGD, -1)
        else:
            near = cv2.dilate(last, np.ones((15, 15), np.uint8)); sure = cv2.erode(last, np.ones((13, 13), np.uint8)); m[near > 0] = cv2.GC_PR_BGD; m[last > 0] = cv2.GC_PR_FGD; m[sure > 0] = cv2.GC_FGD
        # Leaves, stems and crown: far brighter than the ground there, and larger than a spark
        glow = cv2.GaussianBlur(im, (0, 0), 1).max(2); top = np.arange(H)[:, None] < 135; q = cv2.GaussianBlur(im, (0, 0), 1).astype(int); green = (q[..., 1] - q[..., 0] > 17) & (q[..., 1] - q[..., 2] > 8) & (k == 2); c, L, st, _ = cv2.connectedComponentsWithStats((((glow > 88) | green) & top).astype(np.uint8)); big = np.isin(L, [i for i in range(1, c) if st[i, 4] > 260])
        m[top & (glow > 66) & (cv2.dilate(big.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0)] = cv2.GC_PR_FGD; m[big] = cv2.GC_FGD; m[top & (glow < 56) & (m != cv2.GC_FGD) & (np.arange(H)[:, None] < 105)] = cv2.GC_BGD
        cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 5 if last is None else 2, cv2.GC_INIT_WITH_MASK)
        f = ((m == 1) | (m == 3)).astype(np.uint8); f = cv2.morphologyEx(f, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); c, L, st, _ = cv2.connectedComponentsWithStats(f); f = (L == 1 + st[1:, 4].argmax()).astype(np.uint8)
        holes = cv2.connectedComponentsWithStats(1 - f); 
        for i in range(1, holes[0]):
            if holes[2][i, 4] < 60 or (holes[2][i, 1] > 125 and holes[2][i, 0] > 0 and holes[2][i, 0] + holes[2][i, 2] < W): f[holes[1] == i] = 1
        f[big] = 1
        # Ground seen between the leaves and through the crown: dark, and neither green, blue nor gold
        s = cv2.GaussianBlur(im, (0, 0), .8).astype(int); b_, g_, r_ = s[..., 0], s[..., 1], s[..., 2]; row = np.arange(H)[:, None]; lum = s.max(2)
        if k in (1, 2, 3): ground = (lum < 100) & (g_ - b_ < 16) & (b_ - g_ < 26) & ((r_ - b_ < 30) | (k != 2)) & (row < 150)
        elif k == 7: ground = (lum < 82) & (g_ - b_ < 36) & (r_ - g_ < 8) & (row < 150)
        else: ground = (lum < (94 if k == 5 else 104)) & (g_ - b_ < np.where(lum < 82, 32, 18)) & (b_ - g_ < 30) & (r_ - g_ < 52) & (row < 142)
        ground = ground.astype(np.uint8); c, L, st, _ = cv2.connectedComponentsWithStats(ground); f[np.isin(L, [i for i in range(1, c) if st[i, 4] > 45])] = 0
        f = cv2.morphologyEx(f, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))); c, L, st, _ = cv2.connectedComponentsWithStats(f); f = np.isin(L, [i for i in range(1, c) if st[i, 4] > 350]).astype(np.uint8)
        if k in (1, 2):  # the smooth ones are round below
            low = f.copy(); low[:146 if k == 1 else 170] = 0; p = cv2.findNonZero(low); cv2.fillConvexPoly(f, cv2.convexHull(p), 1)
        if k == 7: low = f.copy(); low[:130] = low[232:] = 0; cv2.fillConvexPoly(f, cv2.convexHull(cv2.findNonZero(low)), 1)  # dark chocolate on dark ground
        c, L, st, _ = cv2.connectedComponentsWithStats(1 - cv2.morphologyEx(f, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)))
        for i in range(1, c):
            if st[i, 1] > 88 and st[i, 4] < 700: f[L == i] = 1  # slits in the shadow under a leaf
        last = f
        # Soft edge: how far each pixel lies between the ground just outside and the berry just inside
        c3 = im.astype(np.float32); out_ = 1 - cv2.dilate(f, np.ones((9, 9), np.uint8)); in_ = cv2.erode(f, np.ones((5, 5), np.uint8))
        spread = lambda mask, s: cv2.GaussianBlur(c3 * mask[..., None], (0, 0), s) / np.maximum(cv2.GaussianBlur(mask.astype(np.float32), (0, 0), s), 1e-4)[..., None]
        bg, fg = spread(out_, 7), spread(in_, 4); d = fg - bg; a = ((c3 - bg) * d).sum(2) / np.maximum((d * d).sum(2), 60)
        light = np.clip(((c3 - bg).max(2)) / 70, 0, 1); a = np.clip(np.maximum(a, light), 0, 1); band = (out_ == 0) & (in_ == 0); al = np.where(in_ > 0, 1, np.where(band, a, 0)).astype(np.float32)
        if k in (1, 2, 7): a, b = {1: (146, H), 2: (170, H), 7: (130, 232)}[k]; al[a:b] = np.maximum(al, cv2.GaussianBlur(f.astype(np.float32), (0, 0), 1.2))[a:b]
        al *= np.clip(cv2.GaussianBlur(f.astype(np.float32), (0, 0), 2.2) * 2.2, 0, 1); al = np.clip((cv2.GaussianBlur(al, (0, 0), .6) - .06) / .88, 0, 1)
        col = np.where((al > .04)[..., None], (c3 - bg * (1 - al[..., None])) / np.maximum(al, .25)[..., None], c3); col = np.clip(col, 0, 255)
        # Colour runs on outside the berry, so that no dark line appears when the picture is made smaller
        sure = (al > .55).astype(np.uint8); far = spread(sure, 5); k2 = np.clip(al / .55, 0, 1)[..., None]; has = np.clip(cv2.GaussianBlur(sure.astype(np.float32), (0, 0), 5) * 50, 0, 1)[..., None]; col = col * k2 + (far * has + col.mean() * (1 - has)) * (1 - k2)
        out.append((cv2.resize(np.clip(col, 0, 255).astype(np.uint8), (w, h), interpolation=cv2.INTER_AREA), cv2.resize((al * 255).astype(np.uint8), (w, h), interpolation=cv2.INTER_AREA)))
    return out
if __name__ == '__main__':
    with ProcessPoolExecutor(5) as pool: cells = list(pool.map(cut, range(8)))
    os.makedirs(OUT, exist_ok=True)
    for n in range(N):
        page = np.zeros((h * 4, w * 4, 3), np.uint8)
        for k in range(8): x, y = k % 4 * w, k // 4 * h; page[y:y + h, x:x + w] = cells[k][n][0]; page[y + 2 * h:y + 3 * h, x:x + w] = cells[k][n][1][..., None]
        cv2.imwrite(f'{OUT}/{n:03d}.png', page)
    dst = f'{HERE}/../src/assets/berries.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '24', '-i', f'{OUT}/%03d.png', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '21', '-g', '24', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', '-an', dst], check=True); print(os.path.getsize(dst), 'bytes')
