# Forensic Biometric Authentication: Face + Fingerprint, and the Effect of Noise

Course: **AI in Forensic Analysis** (Dr. Mahmoud Yassin, Dr. Alaa), Faculty of Artificial Intelligence, Kafrelsheikh University
Team: **Ahmed Ali, Ibrahim Othman**

The program identifies a person from a **face image** and a **fingerprint image** and answers
**Authenticated (Person XX)** or **Not Authenticated**. It then adds noise to the images and computes the
**error** and the **error percentage** before and after the noise.

| Genuine person: authenticated before and after 20 % salt-and-pepper noise | Impostor: rejected |
|---|---|
| ![](figures/app_genuine.png) | ![](figures/app_impostor.png) |

## Results (800 authentication attempts per condition)

| Condition | Accuracy | Error % | FAR % | FRR % | Face pixel error % |
|---|---|---|---|---|---|
| Clean (before noise) | 92.4 | 7.6 | 0.0 | 10.2 | 0.00 |
| Gaussian σ=50 | 71.4 | 28.6 | 0.0 | 38.2 | 15.09 |
| Gaussian σ=50 + filter | 78.0 | 22.0 | 0.0 | 29.3 | 5.99 |
| Salt & pepper 20 % | 58.9 | 41.1 | 0.0 | 54.7 | 10.01 |
| Salt & pepper 20 % + median filter | 89.6 | 10.4 | 0.5 | 13.7 | 1.91 |
| Speckle σ=0.5 | 57.2 | 42.8 | 0.0 | 57.0 | 19.71 |

On clean data, rank-1 identification is 92.7 % with the face alone, 85.8 % with the fingerprint alone, and **98.8 % with both fused**.
The full table for all 25 conditions is in [results/summary.txt](results/summary.txt), and the full write-up is in [report/Report.pdf](report/Report.pdf).

![](figures/accuracy_vs_noise.png)

## Method
* **Data:** AT&T/Olivetti faces (40 people × 10 images) and FVC2002 DB1–DB4 set B fingerprints (40 fingers × 8 impressions). Face *i* and finger *i* form one virtual person.
  People 1–30 are enrolled; people 31–40 are impostors who must be rejected.
* **Face:** Fisherfaces (PCA → LDA), with cosine similarity.
* **Fingerprint:** ridge mask → CLAHE → SIFT/RootSIFT → ratio test → RANSAC similarity transform with a plausibility check. The score is the number of inliers.
* **Fusion:** min-max normalisation and the sum rule, with one threshold that is tuned on clean data and then kept fixed.
* **Noise:** Gaussian, salt & pepper and speckle, at 4 levels each, with and without a 3×3 filter.
* **Error measures:** image MSE, PSNR and error % (= mean |noisy − clean| / 255 × 100). System accuracy, error % (= 100 − accuracy), FAR and FRR.

## Run
```
pip install -r requirements.txt
python download_data.py     # about 25 MB of public data into ./data
python experiments.py       # all results and figures (about 30 min, uses every CPU core)
python make_report.py       # report/Report.pdf
python app.py               # interactive program
```

## Files
`biometrics.py` holds the matchers, the noise, the error measures and the decision. `experiments.py` runs all the tests. `app.py` is the GUI. `make_report.py` builds the PDF report.

AI usage: Claude (Anthropic) assisted with the code and the English text.
