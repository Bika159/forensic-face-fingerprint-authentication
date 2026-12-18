"""Download the two public datasets into ./data (about 25 MB).

* Olivetti / AT&T faces (via scikit-learn)
* FVC2002 fingerprint sets DB1_B..DB4_B (University of Bologna, free set B)
"""
import io
import os
import urllib.request
import zipfile

from sklearn.datasets import fetch_olivetti_faces

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")

if __name__ == "__main__":
    os.makedirs(DATA, exist_ok=True)
    fetch_olivetti_faces(data_home=DATA)
    for db in ["DB1_B", "DB2_B", "DB3_B", "DB4_B"]:
        out = os.path.join(DATA, "fvc2002", db)
        if os.path.isdir(out) and len(os.listdir(out)) >= 80:
            continue
        url = f"http://bias.csr.unibo.it/fvc2002/Downloads/{db}.zip"
        print("downloading", url)
        zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(url).read())).extractall(out)
    print("data ready in", DATA)
