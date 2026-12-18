"""Core of the face + fingerprint authentication system.

Data
----
* Faces: AT&T / Olivetti face database (40 people x 10 images, 64x64 grey).
* Fingerprints: FVC2002 DB1_B..DB4_B (4 sensors x 10 fingers x 8 impressions = 40 fingers).
  Face person i is paired with finger i to form 40 "virtual" people that each own
  one face and one finger (the usual protocol for multimodal biometrics when no
  real paired dataset exists).

Protocol
--------
* Persons 0..29 are ENROLLED (they are in the database); persons 30..39 are
  IMPOSTORS who were never enrolled and must be rejected.
* Face: images 0-4 of each enrolled person are the gallery, images 5-9 are probes.
* Finger: impressions 1-4 are the gallery, impressions 5-8 are probes.

Matchers
--------
* Face  : Fisherfaces (PCA -> LDA) trained on the gallery only, cosine similarity.
* Finger: ridge-area mask + contrast enhancement (CLAHE) -> SIFT/RootSIFT key points
          -> Lowe ratio test -> RANSAC similarity transform with a plausibility check;
          score = number of RANSAC inliers.
* Fusion: each score is min-max normalised with statistics from the clean data,
          then averaged (sum rule). Decision: the best enrolled identity is
          "Authenticated" only if its fused score passes the threshold.
"""
from __future__ import annotations

import glob
import os
from dataclasses import dataclass

import cv2
import numpy as np
from sklearn.datasets import fetch_olivetti_faces
from sklearn.decomposition import PCA
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "data")
N_PEOPLE, N_ENROLLED = 40, 30
FACE_GAL, FACE_PRB = range(0, 5), range(5, 10)
FING_GAL, FING_PRB = range(0, 4), range(4, 8)


# ----------------------------------------------------------------------------- data
def person_name(pid: int) -> str:
    return f"Person {pid + 1:02d}"


def load_faces() -> np.ndarray:
    """(40, 10, 64, 64) uint8."""
    d = fetch_olivetti_faces(data_home=DATA, download_if_missing=True)
    return (d.images.reshape(40, 10, 64, 64) * 255).round().astype(np.uint8)


def finger_files() -> list[list[str]]:
    """40 lists of 8 file paths, ordered DB1 fingers 101..110, then DB2, ..."""
    out = []
    for db in ["DB1_B", "DB2_B", "DB3_B", "DB4_B"]:
        for f in range(101, 111):
            out.append([os.path.join(DATA, "fvc2002", db, f"{f}_{k}.tif") for k in range(1, 9)])
    return out


def load_fingers() -> list[list[np.ndarray]]:
    return [[cv2.imread(p, cv2.IMREAD_GRAYSCALE) for p in ps] for ps in finger_files()]


# ----------------------------------------------------------------------------- noise
def add_noise(img: np.ndarray, kind: str, level: float, rng: np.random.Generator) -> np.ndarray:
    """kind: 'none' | 'gaussian' (level = sigma in grey levels) |
    'salt_pepper' (level = fraction of corrupted pixels) | 'speckle' (level = sigma of
    multiplicative noise)."""
    x = img.astype(np.float64)
    if kind == "none" or level == 0:
        return img.copy()
    if kind == "gaussian":
        x = x + rng.normal(0, level, x.shape)
    elif kind == "salt_pepper":
        u = rng.random(x.shape)
        x = x.copy()
        x[u < level / 2] = 0
        x[(u >= level / 2) & (u < level)] = 255
    elif kind == "speckle":
        x = x * (1 + rng.normal(0, level, x.shape))
    else:
        raise ValueError(kind)
    return np.clip(x, 0, 255).round().astype(np.uint8)


def denoise(img: np.ndarray, kind: str) -> np.ndarray:
    """Simple matching filter: median for impulse noise, Gaussian smoothing otherwise."""
    if kind == "salt_pepper":
        return cv2.medianBlur(img, 3)
    return cv2.GaussianBlur(img, (3, 3), 0) if kind != "none" else img


def image_error(clean: np.ndarray, noisy: np.ndarray) -> dict:
    """Pixel-level error between clean and noisy image."""
    d = clean.astype(np.float64) - noisy.astype(np.float64)
    mse = float(np.mean(d ** 2))
    mae = float(np.mean(np.abs(d)))
    psnr = float("inf") if mse == 0 else 10 * np.log10(255 ** 2 / mse)
    return {"MSE": mse, "MAE": mae, "error_pct": 100 * mae / 255, "PSNR_dB": psnr}


# ----------------------------------------------------------------------------- face
class FaceMatcher:
    def __init__(self, gallery: np.ndarray, labels: np.ndarray):
        X = gallery.reshape(len(gallery), -1).astype(np.float64) / 255
        n_comp = min(len(X) - len(np.unique(labels)), 100)
        self.pca = PCA(n_components=n_comp, whiten=False, random_state=0).fit(X)
        self.lda = LinearDiscriminantAnalysis().fit(self.pca.transform(X), labels)
        self.G = self._embed_raw(X)
        self.labels = labels

    def _embed_raw(self, X):
        z = self.lda.transform(self.pca.transform(X))
        return z / np.linalg.norm(z, axis=1, keepdims=True)

    def embed(self, imgs: np.ndarray) -> np.ndarray:
        return self._embed_raw(imgs.reshape(len(imgs), -1).astype(np.float64) / 255)

    def scores(self, imgs: np.ndarray) -> np.ndarray:
        """(n_probe, n_enrolled) best cosine similarity to each enrolled person."""
        sim = self.embed(imgs) @ self.G.T
        ids = np.unique(self.labels)
        return np.stack([sim[:, self.labels == i].max(1) for i in ids], 1)


# ----------------------------------------------------------------------------- finger
_SIFT = None
_CLAHE = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
N_FEATURES = 800


def finger_mask(img: np.ndarray) -> np.ndarray:
    """Foreground (ridge area) mask: local standard deviation > 12 grey levels,
    closed and eroded so that key points on the print border are ignored."""
    x = img.astype(np.float32)
    m = cv2.blur(x, (15, 15))
    sd = np.sqrt(np.maximum(cv2.blur(x * x, (15, 15)) - m * m, 0))
    mk = (sd > 12).astype(np.uint8) * 255
    mk = cv2.morphologyEx(mk, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    return cv2.erode(mk, np.ones((21, 21), np.uint8))


def finger_features(img: np.ndarray):
    """CLAHE + light smoothing -> SIFT inside the ridge mask -> RootSIFT descriptors."""
    global _SIFT
    if _SIFT is None:
        _SIFT = cv2.SIFT_create(nfeatures=N_FEATURES, contrastThreshold=0.02)
    e = cv2.GaussianBlur(_CLAHE.apply(img), (3, 3), 0)
    kp, des = _SIFT.detectAndCompute(e, finger_mask(img))
    if des is None or len(kp) == 0:
        return np.zeros((0, 2), np.float32), None
    des = np.sqrt(des / (des.sum(1, keepdims=True) + 1e-7)).astype(np.float32)
    return np.float32([k.pt for k in kp]), des


_BF = cv2.BFMatcher(cv2.NORM_L2)


def finger_match(f1, f2) -> int:
    """Number of geometrically consistent matches (RANSAC inliers) between two prints.
    A match is only accepted if the fitted similarity transform is physically
    plausible for a finger placed on the same sensor (scale 0.8-1.25, rotation < 45 deg)."""
    (p1, d1), (p2, d2) = f1, f2
    if d1 is None or d2 is None or len(d1) < 3 or len(d2) < 3:
        return 0
    m = _BF.knnMatch(d1, d2, k=2)
    good = [a for a, b in (x for x in m if len(x) == 2) if a.distance < 0.85 * b.distance]
    if len(good) < 4:
        return 0
    M, inl = cv2.estimateAffinePartial2D(p1[[g.queryIdx for g in good]], p2[[g.trainIdx for g in good]],
                                         method=cv2.RANSAC, ransacReprojThreshold=6.0, maxIters=1000)
    if inl is None:
        return 0
    scale = np.sqrt(abs(np.linalg.det(M[:2, :2])))
    angle = abs(np.degrees(np.arctan2(M[1, 0], M[0, 0])))
    if not (0.8 < scale < 1.25) or angle > 45:
        return 0
    return int(inl.sum())


class FingerMatcher:
    def __init__(self, gallery_imgs: list[np.ndarray], labels: np.ndarray):
        self.feats = [finger_features(g) for g in gallery_imgs]
        self.labels = labels

    def scores(self, imgs: list[np.ndarray]) -> np.ndarray:
        ids = np.unique(self.labels)
        out = np.zeros((len(imgs), len(ids)))
        for i, im in enumerate(imgs):
            f = finger_features(im)
            s = np.array([finger_match(f, g) for g in self.feats])
            out[i] = [s[self.labels == j].max() for j in ids]
        return out


# ----------------------------------------------------------------------------- system
@dataclass
class Norm:
    lo: float
    hi: float

    def __call__(self, s):
        return np.clip((s - self.lo) / (self.hi - self.lo), 0, 1)


class BiometricSystem:
    """Enrol persons 0..29 and decide Authenticated / Not Authenticated."""

    def __init__(self, faces=None, fingers=None):
        self.faces = load_faces() if faces is None else faces
        self.fingers = load_fingers() if fingers is None else fingers
        enrolled = range(N_ENROLLED)
        fg = np.stack([self.faces[p, k] for p in enrolled for k in FACE_GAL])
        fl = np.repeat(np.arange(N_ENROLLED), len(FACE_GAL))
        self.face = FaceMatcher(fg, fl)
        pg = [self.fingers[p][k] for p in enrolled for k in FING_GAL]
        pl = np.repeat(np.arange(N_ENROLLED), len(FING_GAL))
        self.finger = FingerMatcher(pg, pl)
        # score normalisation (set by calibrate)
        self.fn = Norm(-1, 1)
        self.pn = Norm(0, 60)
        self.threshold = 0.5
        self.face_thr = 0.5
        self.finger_thr = 0.5

    def fused(self, sf: np.ndarray, sp: np.ndarray) -> np.ndarray:
        return 0.5 * self.fn(sf) + 0.5 * self.pn(sp)

    def decide(self, face_img: np.ndarray, finger_img: np.ndarray) -> dict:
        sf = self.face.scores(face_img[None])[0]
        sp = self.finger.scores([finger_img])[0]
        s = self.fused(sf, sp)
        best = int(np.argmax(s))
        ok = bool(s[best] >= self.threshold)
        return {
            "identity": person_name(best),
            "identity_index": best,
            "authenticated": ok,
            "result": "Authenticated" if ok else "Not Authenticated",
            "fused_score": float(s[best]),
            "threshold": float(self.threshold),
            "face_identity": person_name(int(np.argmax(sf))),
            "face_score": float(self.fn(sf).max()),
            "finger_identity": person_name(int(np.argmax(sp))),
            "finger_score": float(self.pn(sp).max()),
        }
