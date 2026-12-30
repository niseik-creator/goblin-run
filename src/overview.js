// The camera steps back until all of a group of things is in the picture, and returns.
import * as THREE from 'three';
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), turn = new THREE.Quaternion(), tilt = new THREE.Euler(0, 0, 0, 'YXZ'), at = new THREE.Vector3();

/** How quickly it goes out and comes back: about .45 s and 1 s. */
const OUT = 10.5, BACK = 5.8;
export function overview() {
  let k = 0, v = 0;
  return {
    /** 0: the ordinary picture, 1: all of it. */ get k() { return k; },
    clear() { k = v = 0; },
    /** Glides towards `goal`, 0 or 1; it may change its mind at any time without a jerk. */
    step(dt, goal) { const w = goal ? OUT : BACK, d = k - goal, c = v + w * d, e = Math.exp(-w * dt); k = goal + (d + c * dt) * e; v = (v - w * c * dt) * e; if (!goal && k < .0004) k = v = 0; return k; },
    /** Moves `camera` (already placed as usual) by `k` towards the nearest place from which all `points` are in the picture, seen from `yaw` and `pitch` (radians downwards).
     *  `rim`: how much of the picture is left free at the sides, the top and the bottom, as a share of half its size. */
    place(camera, points, yaw, pitch, rim) {
      if (k <= 0) return; turn.setFromEuler(tilt.set(-pitch, yaw, 0)); X.set(1, 0, 0).applyQuaternion(turn); Y.set(0, 1, 0).applyQuaternion(turn); Z.set(0, 0, -1).applyQuaternion(turn);
      const t = Math.tan(camera.fov * Math.PI / 360), side = t * camera.aspect * (1 - rim[0]), up = t * (1 - rim[1]), down = t * (1 - rim[2]); let l = 1e9, r = -1e9, b = 1e9, a = -1e9;
      for (const p of points) { const x = p.dot(X), y = p.dot(Y), z = p.dot(Z); r = Math.max(r, x - side * z); l = Math.min(l, x + side * z); a = Math.max(a, y - up * z); b = Math.min(b, y + down * z); }
      const away = Math.max((r - l) / (2 * side), (a - b) / (up + down)); // so far back that both the width and the height fit
      at.set(0, 0, 0).addScaledVector(X, (r + l) / 2).addScaledVector(Y, (a - up * away + b + down * away) / 2).addScaledVector(Z, -away);
      camera.position.lerp(at, k); camera.quaternion.slerp(turn, k);
    },
  };
}
