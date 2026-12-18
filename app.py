"""Desktop demo: identify a person from a face + fingerprint and say
"Authenticated" or "Not Authenticated", before and after adding noise.

Run:  python app.py      (run experiments.py once first so results/calibration.json exists)
"""
from __future__ import annotations

import json
import os
import tkinter as tk
from tkinter import filedialog, messagebox, ttk

import cv2
import numpy as np
from PIL import Image, ImageTk

import biometrics as B

try:  # sharp text on Windows high-DPI screens
    import ctypes
    ctypes.windll.shcore.SetProcessDpiAwareness(1)
except Exception:
    pass

HERE = os.path.dirname(os.path.abspath(__file__))
GREEN, RED, GREY = "#1b7f3b", "#b3261e", "#555555"
LEVELS = {"none": [0], "gaussian": [10, 20, 30, 50], "salt_pepper": [0.02, 0.05, 0.1, 0.2],
          "speckle": [0.1, 0.2, 0.3, 0.5]}


def to_photo(img: np.ndarray, size: int) -> ImageTk.PhotoImage:
    h, w = img.shape
    s = size / max(h, w)
    return ImageTk.PhotoImage(Image.fromarray(img).resize((int(w * s), int(h * s)), Image.NEAREST))


class App(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("Forensic Biometric Authentication - Face + Fingerprint")
        self.status = tk.StringVar(value="Loading databases and enrolling 30 people ...")
        ttk.Label(self, textvariable=self.status).pack(anchor="w", padx=10, pady=4)
        self.update()
        self.sys = B.BiometricSystem()
        cal = os.path.join(HERE, "results", "calibration.json")
        if os.path.exists(cal):
            c = json.load(open(cal))
            self.sys.fn, self.sys.pn = B.Norm(*c["face_norm"]), B.Norm(*c["finger_norm"])
            self.sys.threshold = c["threshold"]
        else:
            messagebox.showwarning("Calibration", "Run experiments.py first for the calibrated threshold.")
        self.face = self.sys.faces[1, 5]
        self.finger = self.sys.fingers[1][4]
        self.true_id = 1
        self._build()
        self.status.set(f"Ready. People 01-{B.N_ENROLLED} are enrolled; people "
                        f"{B.N_ENROLLED + 1}-{B.N_PEOPLE} are impostors (not in the database).")
        self.refresh()

    # --------------------------------------------------------------- layout
    def _build(self):
        top = ttk.Frame(self); top.pack(fill="x", padx=10)
        ttk.Label(top, text="Test person:").pack(side="left")
        self.person = ttk.Combobox(top, width=26, state="readonly", values=[
            f"{B.person_name(i)} ({'enrolled' if i < B.N_ENROLLED else 'IMPOSTOR'})" for i in range(B.N_PEOPLE)])
        self.person.current(1); self.person.pack(side="left", padx=4)
        ttk.Label(top, text="sample:").pack(side="left")
        self.sample = ttk.Spinbox(top, from_=1, to=4, width=3, command=self.pick); self.sample.set(1)
        self.sample.pack(side="left", padx=4)
        self.person.bind("<<ComboboxSelected>>", lambda e: self.pick())
        ttk.Button(top, text="Load face image...", command=lambda: self.load("face")).pack(side="left", padx=4)
        ttk.Button(top, text="Load fingerprint image...", command=lambda: self.load("finger")).pack(side="left")

        nz = ttk.Frame(self); nz.pack(fill="x", padx=10, pady=6)
        ttk.Label(nz, text="Noise:").pack(side="left")
        self.kind = ttk.Combobox(nz, width=12, state="readonly", values=list(LEVELS)); self.kind.set("gaussian")
        self.kind.pack(side="left", padx=4)
        self.level = ttk.Combobox(nz, width=6, state="readonly"); self.level.pack(side="left")
        self.kind.bind("<<ComboboxSelected>>", lambda e: self._levels())
        self.level.bind("<<ComboboxSelected>>", lambda e: self.refresh())
        self.filt = tk.BooleanVar(value=False)
        ttk.Checkbutton(nz, text="apply noise filter", variable=self.filt, command=self.refresh).pack(side="left", padx=8)
        ttk.Button(nz, text="AUTHENTICATE", command=self.run).pack(side="left", padx=16)
        self._levels()

        body = ttk.Frame(self); body.pack(fill="both", expand=True, padx=10)
        self.panels = {}
        for c, (key, title) in enumerate([("before", "BEFORE noise (original)"), ("after", "AFTER noise")]):
            fr = ttk.LabelFrame(body, text=title); fr.grid(row=0, column=c, sticky="nsew", padx=6)
            body.columnconfigure(c, weight=1)
            imgs = ttk.Frame(fr); imgs.pack()
            lf, lp = ttk.Label(imgs), ttk.Label(imgs)
            lf.pack(side="left", padx=6, pady=6); lp.pack(side="left", padx=6, pady=6)
            res = tk.Label(fr, text="-", font=("Segoe UI", 15, "bold"), fg=GREY); res.pack()
            det = tk.Label(fr, text="", font=("Consolas", 9), justify="left"); det.pack(anchor="w", padx=8)
            self.panels[key] = (lf, lp, res, det)
        self.err = tk.Label(self, text="", font=("Consolas", 11), justify="left")
        self.err.pack(anchor="w", padx=16, pady=8)

    def _levels(self):
        v = LEVELS[self.kind.get()]
        self.level.configure(values=v); self.level.current(min(2, len(v) - 1))
        self.refresh()

    # --------------------------------------------------------------- actions
    def pick(self):
        self.true_id = self.person.current()
        k = int(self.sample.get()) - 1
        self.face = self.sys.faces[self.true_id, 5 + k]
        self.finger = self.sys.fingers[self.true_id][4 + k]
        self.refresh()

    def load(self, what):
        p = filedialog.askopenfilename(filetypes=[("Images", "*.png *.jpg *.jpeg *.bmp *.tif *.tiff")])
        if not p:
            return
        img = cv2.imdecode(np.fromfile(p, np.uint8), cv2.IMREAD_GRAYSCALE)
        if what == "face":
            self.face = cv2.resize(img, (64, 64), interpolation=cv2.INTER_AREA)
        else:
            self.finger = img
        self.true_id = None
        self.refresh()

    def noisy(self):
        kind, lvl = self.kind.get(), float(self.level.get() or 0)
        rng = np.random.default_rng(7)
        f, p = B.add_noise(self.face, kind, lvl, rng), B.add_noise(self.finger, kind, lvl, rng)
        if self.filt.get():
            f, p = B.denoise(f, kind), B.denoise(p, kind)
        return f, p

    def refresh(self):
        if not hasattr(self, "panels"):
            return
        nf, np_ = self.noisy()
        for key, (f, p) in {"before": (self.face, self.finger), "after": (nf, np_)}.items():
            lf, lp, res, det = self.panels[key]
            lf.img, lp.img = to_photo(f, 165), to_photo(p, 165)
            lf.configure(image=lf.img); lp.configure(image=lp.img)
            res.configure(text="-", fg=GREY); det.configure(text="")
        ef, ep = B.image_error(self.face, nf), B.image_error(self.finger, np_)
        self.err.configure(text=(
            "Image error caused by the noise (noisy vs original):\n"
            f"  face       : MSE = {ef['MSE']:8.1f}   PSNR = {ef['PSNR_dB']:5.1f} dB   error = {ef['error_pct']:5.2f} %\n"
            f"  fingerprint: MSE = {ep['MSE']:8.1f}   PSNR = {ep['PSNR_dB']:5.1f} dB   error = {ep['error_pct']:5.2f} %"))

    def run(self):
        nf, np_ = self.noisy()
        out = {}
        for key, (f, p) in {"before": (self.face, self.finger), "after": (nf, np_)}.items():
            r = self.sys.decide(f, p)
            out[key] = r
            _, _, res, det = self.panels[key]
            res.configure(text=r["result"] + (f"\n{r['identity']}" if r["authenticated"] else ""),
                          fg=GREEN if r["authenticated"] else RED)
            truth = "unknown (loaded file)" if self.true_id is None else (
                B.person_name(self.true_id) + ("" if self.true_id < B.N_ENROLLED else " - IMPOSTOR"))
            det.configure(text=(
                f"true person     : {truth}\n"
                f"face match      : {r['face_identity']}  score {r['face_score']:.3f}\n"
                f"finger match    : {r['finger_identity']}  score {r['finger_score']:.3f}\n"
                f"fused score     : {r['fused_score']:.3f}  (threshold {r['threshold']:.3f})"))
        d = out["before"]["fused_score"] - out["after"]["fused_score"]
        pct = 100 * d / out["before"]["fused_score"] if out["before"]["fused_score"] else 0
        word = "lowered" if d >= 0 else "raised"
        self.status.set(f"Noise {word} the fused match score by {abs(d):.3f} "
                        f"({abs(pct):.1f} % of the clean score).")


if __name__ == "__main__":
    App().mainloop()
