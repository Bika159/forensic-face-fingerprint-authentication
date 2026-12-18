"""Build report/report.html from results/ and print it to report/Report.pdf with Edge."""
import json
import os
import shutil
import subprocess

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
R = os.path.join(HERE, "report")
NAMES = {"none": "None (clean)", "gaussian": "Gaussian", "salt_pepper": "Salt &amp; pepper", "speckle": "Speckle"}


def table(df, base):
    rows = []
    for _, r in df.iterrows():
        chg = r.error_pct - base.error_pct
        rows.append(
            f"<tr><td>{NAMES[r.noise]}</td><td>{r.level:g}</td><td>{'yes' if r.denoised else 'no'}</td>"
            f"<td>{r.face_MSE:.1f}</td><td>{r.face_PSNR_dB:.1f}</td><td>{r.face_error_pct:.2f}</td>"
            f"<td>{r.finger_error_pct:.2f}</td>"
            f"<td>{r.face_rank1_pct:.1f}</td><td>{r.finger_rank1_pct:.1f}</td>"
            f"<td><b>{r.accuracy_pct:.1f}</b></td><td><b>{r.error_pct:.1f}</b></td><td>{chg:+.1f}</td>"
            f"<td>{r.FAR_pct:.1f}</td><td>{r.FRR_pct:.1f}</td></tr>")
    return "\n".join(rows)


def main():
    os.makedirs(R, exist_ok=True)
    df = pd.read_csv(os.path.join(HERE, "results", "results.csv"))
    df.loc[df.noise == "none", ["face_PSNR_dB", "finger_PSNR_dB"]] = float("inf")
    cal = json.load(open(os.path.join(HERE, "results", "calibration.json")))
    base = df[df.noise == "none"].iloc[0]
    for f in ["accuracy_vs_noise.png", "error_vs_noise.png", "noise_examples.png"]:
        shutil.copy(os.path.join(HERE, "figures", f), R)
    worst = df[~df.denoised & (df.noise != "none")].sort_values("accuracy_pct").iloc[0]
    g50 = df[(df.noise == "gaussian") & (df.level == 50)]
    g50n, g50d = g50[~g50.denoised].iloc[0], g50[g50.denoised].iloc[0]
    html = f"""<!DOCTYPE html><html><head><meta charset="utf-8"><title>Report</title><style>
body{{font-family:Calibri,Arial,sans-serif;font-size:11pt;margin:28px 40px;color:#111}}
h1{{font-size:19pt;margin:0 0 4px}} h2{{font-size:13.5pt;margin:18px 0 6px;color:#1d3d6b}}
.sub{{color:#444;margin-bottom:14px}} table{{border-collapse:collapse;font-size:8.6pt;width:100%}}
th,td{{border:1px solid #bbb;padding:3px 4px;text-align:center}} th{{background:#e8eef7}}
img{{width:100%;margin:6px 0}} .box{{background:#f3f6fa;border:1px solid #cdd8e6;padding:8px 12px}}
code{{font-size:9.5pt}} .pb{{page-break-before:always}}
</style></head><body>
<h1>Forensic Biometric Authentication from Face and Fingerprint Images, and the Effect of Image Noise</h1>
<div class="sub">AI in Forensic Analysis &mdash; Course Project &nbsp;|&nbsp; Ahmed Ali &amp; Ibrahim Othman &nbsp;|&nbsp;
Faculty of Artificial Intelligence, Kafrelsheikh University &nbsp;|&nbsp; Instructors: Dr. Mahmoud Yassin, Dr. Alaa</div>

<h2>1. Goal</h2>
<p>Build a program that identifies a person from a <b>face image</b> and a <b>fingerprint image</b> and outputs
<b>Authenticated</b> (with the identity) or <b>Not Authenticated</b>; then add noise to the images, compute the
<b>error</b> and <b>error percentage</b>, and compare the results <b>before and after noise</b>.</p>

<h2>2. Data</h2>
<ul>
<li><b>Faces:</b> AT&amp;T / Olivetti database &mdash; 40 people &times; 10 grey images (64&times;64).</li>
<li><b>Fingerprints:</b> FVC2002 (Fingerprint Verification Competition) sets DB1_B&ndash;DB4_B &mdash; 40 fingers &times; 8 impressions, four different sensors.</li>
<li>Face person <i>i</i> is paired with finger <i>i</i>, giving <b>40 virtual people</b> (standard multimodal protocol when no paired database exists).</li>
<li><b>People 1&ndash;30 are enrolled</b> in the database. <b>People 31&ndash;40 are impostors</b> who are never enrolled and must be rejected.</li>
<li>Enrolment uses face images 1&ndash;5 and finger impressions 1&ndash;4; testing uses the other images (face 6&ndash;10, finger 5&ndash;8).
Every face probe is combined with every finger probe of the same person &rarr; <b>{int(base.attempts)} authentication attempts</b> per condition
(600 genuine, 200 impostor).</li>
</ul>

<h2>3. Method</h2>
<ul>
<li><b>Face matcher &ndash; Fisherfaces:</b> PCA followed by Linear Discriminant Analysis trained on the enrolment images; similarity = cosine similarity to each person&rsquo;s enrolment images (best one).</li>
<li><b>Fingerprint matcher:</b> ridge-area mask &rarr; contrast enhancement (CLAHE) &rarr; SIFT key points with RootSIFT descriptors &rarr;
Lowe ratio test &rarr; RANSAC similarity transform with a physical plausibility check (scale 0.8&ndash;1.25, rotation &lt; 45&deg;).
Score = number of geometrically consistent matching points.</li>
<li><b>Fusion and decision:</b> both scores are normalised to [0,1] and averaged (sum rule). The person with the highest fused score is the
identity; the result is <b>Authenticated</b> only if that score &ge; threshold <b>{cal['threshold']:.3f}</b>, otherwise <b>Not Authenticated</b>.
The threshold was chosen on clean data to minimise the total error and then <i>kept fixed</i> for all noisy tests.</li>
<li><b>Noise</b> (added to the test images only &mdash; the evidence sample is degraded, the database is clean):
Gaussian (&sigma; = 10, 20, 30, 50 grey levels), salt &amp; pepper (2, 5, 10, 20&nbsp;% of pixels), speckle (&sigma; = 0.1&ndash;0.5).
Each noise is also tested after a simple filter (median 3&times;3 for salt &amp; pepper, Gaussian 3&times;3 otherwise).</li>
</ul>

<h2>4. Error measures</h2>
<div class="box">
<b>Image error</b> (noisy image vs original): &nbsp; MSE = mean((I<sub>noisy</sub> &minus; I)<sup>2</sup>), &nbsp;
PSNR = 10&middot;log<sub>10</sub>(255<sup>2</sup>/MSE) dB, &nbsp;
<b>Image error % = mean|I<sub>noisy</sub> &minus; I| / 255 &times; 100</b>.<br>
<b>Recognition error</b>: accuracy = correct decisions / attempts (a genuine person is correct only if authenticated <i>as the right person</i>;
an impostor is correct only if rejected); <b>Error % = 100 &minus; accuracy</b>;
FAR = impostors accepted %; FRR = genuine people rejected %. &nbsp;<b>Change</b> = error % after noise &minus; error % before noise.
</div>

<h2>5. Results before noise (clean)</h2>
<p>System accuracy <b>{base.accuracy_pct:.1f}&nbsp;%</b> (error <b>{base.error_pct:.1f}&nbsp;%</b>), FAR <b>{base.FAR_pct:.1f}&nbsp;%</b>,
FRR {base.FRR_pct:.1f}&nbsp;%. Face alone identifies {base.face_rank1_pct:.1f}&nbsp;% of probes correctly, the fingerprint alone
{base.finger_rank1_pct:.1f}&nbsp;%, and the fused system {base.fused_rank1_pct:.1f}&nbsp;% &mdash; combining the two biometrics is better than either one.</p>

<img src="noise_examples.png">
<p style="font-size:9pt;color:#444;margin-top:0">Figure 1. The same face and fingerprint before noise and with each noise type (level 3), and after the median filter.</p>

<h2 class="pb">6. Results after noise &mdash; full comparison</h2>
<table><tr><th rowspan=2>Noise</th><th rowspan=2>Level</th><th rowspan=2>Filter</th><th colspan=4>Image error</th>
<th colspan=2>Rank-1 %</th><th colspan=5>Authentication system</th></tr>
<tr><th>Face MSE</th><th>Face PSNR dB</th><th>Face err %</th><th>Finger err %</th><th>Face</th><th>Finger</th>
<th>Accuracy %</th><th>Error %</th><th>Change</th><th>FAR %</th><th>FRR %</th></tr>
{table(df, base)}</table>
<img src="accuracy_vs_noise.png">
<img src="error_vs_noise.png">

<h2>7. Discussion</h2>
<ul>
<li><b>Noise increases the error.</b> The worst case is {NAMES[worst.noise]} level {worst.level:g}: accuracy falls from
{base.accuracy_pct:.1f}&nbsp;% to {worst.accuracy_pct:.1f}&nbsp;% (error {base.error_pct:.1f}&nbsp;% &rarr; {worst.error_pct:.1f}&nbsp;%,
a rise of {worst.error_pct - base.error_pct:.1f} percentage points).</li>
<li><b>The system fails safely.</b> Noise mostly raises FRR (genuine people rejected), while FAR stays near 0&nbsp;%: a noisy sample makes the
system say &ldquo;Not Authenticated&rdquo; instead of accepting the wrong person, which is the correct behaviour for forensic use.</li>
<li><b>Fingerprints are more sensitive than faces.</b> Noise creates false ridge details and destroys the small key points the matcher relies on,
while the face matcher uses the overall shape of the face and is more robust.</li>
<li><b>Filtering helps.</b> For Gaussian &sigma;=50, a 3&times;3 filter cuts the face image error from {g50n.face_error_pct:.1f}&nbsp;% to
{g50d.face_error_pct:.1f}&nbsp;% and raises accuracy from {g50n.accuracy_pct:.1f}&nbsp;% to {g50d.accuracy_pct:.1f}&nbsp;%.
The median filter is especially effective against salt &amp; pepper noise.</li>
<li><b>Fusion adds robustness:</b> when one biometric is badly degraded the other still carries the decision.</li>
</ul>

<h2>8. Limitations</h2>
<p>Small public databases; virtual (paired) identities; the threshold is tuned on the same clean test images (no separate validation set);
classical (non-deep) matchers chosen for transparency and to run on a laptop without a GPU.</p>

<h2>9. How to run</h2>
<p><code>pip install -r requirements.txt</code> &rarr; <code>python download_data.py</code> &rarr; <code>python experiments.py</code>
(all tables and figures) &rarr; <code>python app.py</code> (interactive program: choose a person, a noise type and level, press AUTHENTICATE).</p>
<p style="font-size:9pt;color:#555">AI usage: Claude (Anthropic) assisted with code and English writing; the team ran the experiments and is responsible for the content.</p>
</body></html>"""
    path = os.path.join(R, "report.html")
    open(path, "w", encoding="utf8").write(html)
    edge = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
    pdf = os.path.join(R, "Report.pdf")
    subprocess.run([edge, "--headless", "--disable-gpu", "--no-pdf-header-footer", "--user-data-dir=" + os.path.join(os.environ.get("TEMP", R), "edge_pdf_profile"),
                    f"--print-to-pdf={pdf}", "file:///" + path.replace("\\", "/")], check=True, timeout=120)
    print("wrote", pdf)


if __name__ == "__main__":
    main()
