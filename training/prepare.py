"""Unpack the NIST digits (QMNIST's xnist files) to .npy.

usage: python prepare.py CACHE_DIR   (needs xnist-images.xz and xnist-labels.xz there)
Download both from https://github.com/facebookresearch/qmnist
"""
import lzma
import sys
from pathlib import Path

import numpy as np

cache = Path(sys.argv[1])
raw = lzma.open(cache / "xnist-images.xz").read()
n = int.from_bytes(raw[4:8], "big")
images = np.frombuffer(raw, np.uint8, offset=16).reshape(n, 28, 28)
labels = np.frombuffer(lzma.open(cache / "xnist-labels.xz").read(), ">i4", offset=12).reshape(n, -1).astype(np.int32)
np.save(cache / "x.npy", images)
np.save(cache / "y.npy", labels)
for part in np.unique(labels[:, 1]):
    m = labels[:, 1] == part
    print(f"hsf_{part}: {m.sum():6d} digits from {len(np.unique(labels[m, 2])):4d} writers")
