"""Run every experiment: clean baseline, noise attacks, and noise + denoising.

Outputs
  results/results.csv        one row per condition (recognition + image error)
  results/summary.txt        human-readable report
  figures/*.png              charts and example images
Run:  python experiments.py      (about 5 minutes on a 12-core laptop)
"""
from __future__ import annotations

import json
import os
import time
from multiprocessing import Pool

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

import biometrics as B

HERE = os.path.dirname(os.path.abspath(__file__))
RES, FIG = os.path.join(HERE, "results"), os.path.join(HERE, "figures")
SEED = 2026

NOISE = {
    "gaussian": [10, 20, 30, 50],          # sigma, grey levels
    "salt_pepper": [0.02, 0.05, 0.10, 0.20],  # fraction of pixels
    "speckle": [0.1, 0.2, 0.3, 0.5],        # sigma of multiplicative noise
}
LABEL = {"gaussian": "Gaussian (sigma)", "salt_pepper": "Salt & pepper (fraction)",
         "speckle": "Speckle (sigma)"}

# ------------------------------------------------------------------ parallel finger scoring
_FM = None


def _init(gallery):
    global _FM
    import cv2
    cv2.setNumThreads(1)
    _FM = B.FingerMatcher(gallery, np.repeat(np.arange(B.N_ENROLLED), len(B.FING_GAL)))


def _score_one(img):
    return _FM.scores([img])[0]


def probe_sets(sys_):
    """Clean probe images and their true person ids."""
    fp = np.stack([sys_.faces[p, k] for p in range(B.N_PEOPLE) for k in B.FACE_PRB])
    fl = np.repeat(np.arange(B.N_PEOPLE), len(B.FACE_PRB))
    pp = [sys_.fingers[p][k] for p in range(B.N_PEOPLE) for k in B.FING_PRB]
    pl = np.repeat(np.arange(B.N_PEOPLE), len(B.FING_PRB))
    return fp, fl, pp, pl


def corrupt(imgs, kind, level, rng, clean_up=False):
    out = [B.add_noise(i, kind, level, rng) for i in imgs]
    if clean_up:
        out = [B.denoise(i, kind) for i in out]
    return out


def mean_err(clean, noisy):
    e = [B.image_error(c, n) for c, n in zip(clean, noisy)]
    return {k: float(np.mean([x[k] for x in e if np.isfinite(x[k])] or [np.inf])) for k in e[0]}


# ------------------------------------------------------------------ evaluation of one condition
def attempts(sf, fl, sp, pl):
    """Every face probe x every finger probe of the same person = one attempt.
    Returns per-attempt face score rows, finger score rows and true ids."""
    F, P, T = [], [], []
    for p in range(B.N_PEOPLE):
        fi, pi = np.where(fl == p)[0], np.where(pl == p)[0]
        for a in fi:
            for b in pi:
                F.append(a), P.append(b), T.append(p)
    return sf[F], sp[P], np.array(T)


def evaluate(sys_, sf, fl, sp, pl, thr=None):
    SF, SP, T = attempts(sf, fl, sp, pl)
    S = sys_.fused(SF, SP)
    thr = sys_.threshold if thr is None else thr
    best, top = S.argmax(1), S.max(1)
    acc = top >= thr
    gen = T < B.N_ENROLLED
    correct = np.where(gen, acc & (best == T), ~acc)
    gf, gp = fl < B.N_ENROLLED, pl < B.N_ENROLLED
    return {
        "attempts": int(len(T)),
        "accuracy_pct": 100 * correct.mean(),
        "error_pct": 100 * (1 - correct.mean()),
        "FRR_pct": 100 * np.mean(~acc[gen]),                     # genuine person rejected
        "misID_pct": 100 * np.mean(acc[gen] & (best[gen] != T[gen])),  # accepted as wrong person
        "FAR_pct": 100 * np.mean(acc[~gen]),                     # impostor accepted
        "face_rank1_pct": 100 * np.mean(sf[gf].argmax(1) == fl[gf]),
        "finger_rank1_pct": 100 * np.mean(sp[gp].argmax(1) == pl[gp]),
        "fused_rank1_pct": 100 * np.mean(best[gen] == T[gen]),
    }


def calibrate(sys_, sf, fl, sp, pl):
    """Set score normalisation and the decision threshold on the CLEAN data.
    The threshold minimises the half total error rate (FAR + FRR) / 2."""
    sys_.fn = B.Norm(float(np.percentile(sf, 1)), float(np.percentile(sf, 99.9)))
    g = pl < B.N_ENROLLED
    sys_.pn = B.Norm(0.0, float(np.percentile(sp[g][np.arange(g.sum()), pl[g]], 90)))
    best = None
    for t in np.linspace(0.05, 0.95, 181):
        r = evaluate(sys_, sf, fl, sp, pl, thr=t)
        h = (r["FAR_pct"] + r["FRR_pct"] + r["misID_pct"]) / 2
        if best is None or h < best[0]:
            best = (h, t)
    sys_.threshold = float(best[1])


# ------------------------------------------------------------------ main
def main():
    os.makedirs(RES, exist_ok=True), os.makedirs(FIG, exist_ok=True)
    t0 = time.time()
    S = B.BiometricSystem()
    fp, fl, pp, pl = probe_sets(S)
    gallery = [S.fingers[p][k] for p in range(B.N_ENROLLED) for k in B.FING_GAL]
    pool = Pool(max(1, os.cpu_count() - 1), initializer=_init, initargs=(gallery,))

    def finger_scores(imgs):
        return np.array(pool.map(_score_one, imgs, chunksize=4))

    conds = [("none", 0, False)]
    for k, lv in NOISE.items():
        for l in lv:
            conds += [(k, l, False), (k, l, True)]

    rows, examples = [], {}
    for i, (kind, level, dn) in enumerate(conds):
        rng = np.random.default_rng([SEED, i])
        nf = np.stack(corrupt(fp, kind, level, rng, dn)) if kind != "none" else fp
        npp = corrupt(pp, kind, level, rng, dn) if kind != "none" else pp
        sf, sp = S.face.scores(nf), finger_scores(npp)
        if kind == "none":
            calibrate(S, sf, fl, sp, pl)
            np.savez(os.path.join(RES, "clean_scores.npz"), sf=sf, sp=sp, fl=fl, pl=pl)
        r = {"noise": kind, "level": level, "denoised": dn, **evaluate(S, sf, fl, sp, pl)}
        fe, pe = mean_err(fp, nf), mean_err(pp, npp)
        r.update({f"face_{k}": v for k, v in fe.items()})
        r.update({f"finger_{k}": v for k, v in pe.items()})
        rows.append(r)
        examples[(kind, level, dn)] = (nf[0], npp[0])
        print(f"[{time.time()-t0:5.0f}s] {kind:11s} {level:<5} denoise={dn!s:5}  "
              f"acc={r['accuracy_pct']:5.1f}%  FAR={r['FAR_pct']:4.1f}%  FRR={r['FRR_pct']:5.1f}%  "
              f"face img err={r['face_error_pct']:5.2f}%  PSNR={r['face_PSNR_dB']:5.1f} dB", flush=True)
    pool.close()

    df = pd.DataFrame(rows)
    df.to_csv(os.path.join(RES, "results.csv"), index=False, float_format="%.3f")
    cal = {"face_norm": [S.fn.lo, S.fn.hi], "finger_norm": [S.pn.lo, S.pn.hi], "threshold": S.threshold}
    json.dump(cal, open(os.path.join(RES, "calibration.json"), "w"), indent=2)
    make_figures(df, examples)
    write_summary(df, cal)
    print(f"done in {time.time()-t0:.0f}s")


def make_figures(df, ex):
    base = df[df.noise == "none"].iloc[0]
    fig, axs = plt.subplots(1, 3, figsize=(15, 4.2), sharey=True)
    for ax, (k, lv) in zip(axs, NOISE.items()):
        for dn, st, lab in [(False, "-o", "with noise"), (True, "--s", "noise + filter")]:
            d = df[(df.noise == k) & (df.denoised == dn)]
            x = [0] + list(d.level)
            ax.plot(x, [base.accuracy_pct] + list(d.accuracy_pct), st, label=f"Fused system, {lab}")
        d = df[(df.noise == k) & (~df.denoised)]
        x = [0] + list(d.level)
        ax.plot(x, [base.face_rank1_pct] + list(d.face_rank1_pct), ":^", label="Face only (rank-1)")
        ax.plot(x, [base.finger_rank1_pct] + list(d.finger_rank1_pct), ":v", label="Fingerprint only (rank-1)")
        ax.set_title(LABEL[k]), ax.set_xlabel("noise level"), ax.grid(alpha=.3)
    axs[0].set_ylabel("accuracy (%)"), axs[0].legend(fontsize=8, loc="lower left")
    fig.suptitle("Recognition accuracy before and after noise")
    fig.tight_layout(), fig.savefig(os.path.join(FIG, "accuracy_vs_noise.png"), dpi=150), plt.close(fig)

    fig, axs = plt.subplots(1, 3, figsize=(15, 4.2))
    for ax, (k, lv) in zip(axs, NOISE.items()):
        d = df[(df.noise == k) & (~df.denoised)]
        x = np.arange(len(d)); w = .2
        ax.bar(x - 1.5 * w, d.error_pct, w, label="System error %")
        ax.bar(x - .5 * w, d.FAR_pct, w, label="FAR %")
        ax.bar(x + .5 * w, d.FRR_pct, w, label="FRR %")
        ax.bar(x + 1.5 * w, d.face_error_pct, w, label="Face pixel error %")
        ax.axhline(base.error_pct, color="k", lw=1, ls="--", label="System error % (clean)")
        ax.set_xticks(x, [str(v) for v in d.level]), ax.set_title(LABEL[k]), ax.grid(alpha=.3, axis="y")
    axs[0].set_ylabel("percent"), axs[0].legend(fontsize=8)
    fig.suptitle("Error and error percentage after noise")
    fig.tight_layout(), fig.savefig(os.path.join(FIG, "error_vs_noise.png"), dpi=150), plt.close(fig)

    keys = [("none", 0, False)] + [(k, lv[2], False) for k, lv in NOISE.items()] + [("salt_pepper", NOISE["salt_pepper"][2], True)]
    titles = ["Clean"] + [f"{LABEL[k].split(' (')[0]} {lv[2]}" for k, lv in NOISE.items()] + ["S&P 0.1 + median"]
    fig, axs = plt.subplots(2, len(keys), figsize=(2.6 * len(keys), 5.6))
    for j, (key, t) in enumerate(zip(keys, titles)):
        f, p = ex[key]
        axs[0, j].imshow(f, cmap="gray", vmin=0, vmax=255), axs[0, j].set_title(t, fontsize=9)
        axs[1, j].imshow(p, cmap="gray", vmin=0, vmax=255)
        for a in axs[:, j]:
            a.axis("off")
    fig.tight_layout(), fig.savefig(os.path.join(FIG, "noise_examples.png"), dpi=150), plt.close(fig)


def write_summary(df, cal):
    base = df[df.noise == "none"].iloc[0]
    L = ["FACE + FINGERPRINT AUTHENTICATION - RESULTS", "=" * 60,
         f"Enrolled people: {B.N_ENROLLED}; impostors: {B.N_PEOPLE - B.N_ENROLLED}; attempts per condition: {int(base.attempts)}",
         f"Decision threshold on fused score: {cal['threshold']:.3f}", "",
         "CLEAN (no noise):",
         f"  system accuracy {base.accuracy_pct:.2f}%  -> error {base.error_pct:.2f}%",
         f"  FAR {base.FAR_pct:.2f}%   FRR {base.FRR_pct:.2f}%   wrong identity {base.misID_pct:.2f}%",
         f"  face-only rank-1 {base.face_rank1_pct:.2f}%   fingerprint-only rank-1 {base.finger_rank1_pct:.2f}%", "",
         f"{'noise':12s}{'level':>7s}{'filter':>8s}{'acc%':>8s}{'err%':>8s}{'chg':>8s}{'FAR%':>7s}{'FRR%':>7s}"
         f"{'face%':>7s}{'fing%':>7s}{'pixErr%':>9s}{'PSNR':>7s}"]
    for _, r in df.iterrows():
        L.append(f"{r.noise:12s}{r.level:>7}{('yes' if r.denoised else 'no'):>8s}{r.accuracy_pct:8.2f}{r.error_pct:8.2f}"
                 f"{r.error_pct - base.error_pct:+8.2f}{r.FAR_pct:7.2f}{r.FRR_pct:7.2f}{r.face_rank1_pct:7.1f}"
                 f"{r.finger_rank1_pct:7.1f}{r.face_error_pct:9.2f}{r.face_PSNR_dB:7.1f}")
    L += ["", "err% = 100 - accuracy; chg = change in error vs clean (percentage points)",
          "pixErr% = mean |noisy - clean| / 255 x 100 on the face probes; PSNR in dB"]
    open(os.path.join(RES, "summary.txt"), "w", encoding="utf8").write("\n".join(L))
    print("\n".join(L))


if __name__ == "__main__":
    main()
