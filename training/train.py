"""Train the handwritten-digit reader.

Trains on NIST's adult writers and holds out every high-school writer (hsf_4) for the
final test, so the reported accuracy includes a real change of population. Also trains on
30 tablet writers (UCI pen digits), because NIST has no crossed 7s or flagged 1s.

usage: python train.py CACHE_DIR OUT_DIR [epochs]
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

cache, out = Path(sys.argv[1]), Path(sys.argv[2])
epochs = int(sys.argv[3]) if len(sys.argv) > 3 else 14
torch.manual_seed(0)
rng = np.random.default_rng(0)
dev = "cuda" if torch.cuda.is_available() else "cpu"

x = torch.from_numpy(np.load(cache / "x.npy"))
meta = np.load(cache / "y.npy")
label, part, writer = meta[:, 0], meta[:, 1], meta[:, 2]

students = part == 4
adults = np.unique(writer[~students])
val_writers = rng.choice(adults, size=len(adults) // 10, replace=False)
is_val = ~students & np.isin(writer, val_writers)
is_train = ~students & ~is_val
assert not set(writer[is_train]) & set(writer[students])
assert not set(writer[is_train]) & set(writer[is_val])


def split(mask):
    i = torch.from_numpy(np.flatnonzero(mask))
    return x[i].to(dev), torch.from_numpy(label[mask].astype(np.int64)).to(dev)


xtr, ytr = split(is_train)
nist_train = len(ytr)
if (cache / "strokes-x.bin").exists():
    sx = np.fromfile(cache / "strokes-x.bin", np.uint8).reshape(-1, 28, 28)
    sy = np.fromfile(cache / "strokes-y.bin", np.uint8).astype(np.int64)
    xtr = torch.cat([xtr, torch.from_numpy(sx).to(dev).repeat(2, 1, 1)])
    ytr = torch.cat([ytr, torch.from_numpy(sy).to(dev).repeat(2)])
xva, yva = split(is_val)
xte, yte = split(students)
print(f"train {len(ytr)}  val {len(yva)}  high-school test {len(yte)}", flush=True)


class Reader(nn.Module):
    """Five small convolutions. Batch norm is folded into the weights on export."""

    CHANNELS = [(1, 16, 1), (16, 24, 2), (24, 32, 1), (32, 48, 2), (48, 64, 2)]

    def __init__(self):
        super().__init__()
        self.convs = nn.ModuleList(nn.Conv2d(a, b, 3, s, 1) for a, b, s in self.CHANNELS)
        self.norms = nn.ModuleList(nn.BatchNorm2d(b) for _, b, _ in self.CHANNELS)
        self.drop = nn.Dropout(0.3)
        self.fc = nn.Linear(64 * 4 * 4, 10)

    def forward(self, v):
        for conv, norm in zip(self.convs, self.norms):
            v = F.relu(norm(conv(v)))
        return self.fc(self.drop(v.flatten(1)))


def augment(v):
    """Tilt, stretch, thicken, thin, blur and add noise: pens, pencils, mice and phone photos."""
    n = len(v)
    r = lambda lo, hi: torch.empty(n, device=dev).uniform_(lo, hi)
    a, sh = r(-0.26, 0.26), r(-0.3, 0.3)
    sx, sy = r(0.85, 1.2), r(0.85, 1.2)
    theta = torch.stack([
        torch.stack([sx * torch.cos(a), sy * (-torch.sin(a) + sh), r(-0.14, 0.14)], 1),
        torch.stack([sx * torch.sin(a), sy * torch.cos(a), r(-0.14, 0.14)], 1),
    ], 1)
    v = F.grid_sample(v, F.affine_grid(theta, v.shape, align_corners=False), align_corners=False)
    u = torch.rand(n, device=dev)[:, None, None, None]
    thick = F.max_pool2d(v, 3, 1, 1)
    thin = -F.max_pool2d(-v, 2, 1, 0)
    thin = F.pad(thin, (0, 1, 0, 1))
    v = torch.where(u < 0.2, thick, torch.where(u > 0.85, thin, v))
    blurred = F.avg_pool2d(v, 3, 1, 1)
    v = torch.where(torch.rand(n, device=dev)[:, None, None, None] < 0.3, blurred, v)
    v = v * r(0.6, 1.3)[:, None, None, None] + torch.randn_like(v) * r(0, 0.1)[:, None, None, None]
    return v.clamp(0, 1)


def logits(model, v):
    model.eval()
    with torch.no_grad():
        return torch.cat([model(b.unsqueeze(1).float() / 255) for b in v.split(8192)])


model = Reader().to(dev)
batch = 1024
steps = epochs * (len(ytr) // batch)
opt = torch.optim.AdamW(model.parameters(), lr=3e-3, weight_decay=0.02)
sched = torch.optim.lr_scheduler.OneCycleLR(opt, 6e-3, total_steps=steps, pct_start=0.15)
start = time.time()
for epoch in range(epochs):
    model.train()
    order = torch.randperm(len(ytr), device=dev)
    for i in range(len(ytr) // batch):
        j = order[i * batch:(i + 1) * batch]
        loss = F.cross_entropy(model(augment(xtr[j].unsqueeze(1).float() / 255)), ytr[j], label_smoothing=0.02)
        opt.zero_grad(set_to_none=True)
        loss.backward()
        opt.step()
        sched.step()
    va = (logits(model, xva).argmax(1) == yva).float().mean().item()
    print(f"epoch {epoch + 1:2d}  adult val {va:.4%}  {time.time() - start:.0f}s", flush=True)

# One temperature, fitted on held-out adults, so the probabilities mean what they say.
lv = logits(model, xva)
grid = torch.linspace(0.3, 2.5, 111, device=dev)
temperature = grid[torch.stack([F.cross_entropy(lv / t, yva) for t in grid]).argmin()].item()


def report(l, y):
    p = F.softmax(l / temperature, 1)
    conf, pred = p.max(1)
    right = (pred == y).float()
    bins = torch.clamp((conf * 15).long(), max=14)
    ece = sum(((right[bins == b].mean() - conf[bins == b].mean()).abs() * (bins == b).float().mean()).item()
              for b in range(15) if (bins == b).any())
    return {"digits": len(y), "accuracy": right.mean().item(), "calibration_error": ece,
            "per_digit": [right[y == d].mean().item() for d in range(10)]}


lt = logits(model, xte)
result = {
    "parameters": sum(p.numel() for p in model.parameters()),
    "temperature": temperature,
    "train_digits": nist_train,
    "tablet_train_images": len(ytr) - nist_train,
    "train_writers": len(np.unique(writer[is_train])),
    "adult_validation": report(lv, yva),
    "high_school_test": {**report(lt, yte), "writers": len(np.unique(writer[students]))},
}
out.mkdir(parents=True, exist_ok=True)
(out / "reader-metrics.json").write_text(json.dumps(result, indent=2))
print(json.dumps(result, indent=2))
torch.save(model.state_dict(), cache / "reader.pt")

# Export: fold batch norm into each convolution, store as little-endian float16.
model.eval()
blobs, layers = [], []
for conv, norm, (a, b, s) in zip(model.convs, model.norms, model.CHANNELS):
    scale = norm.weight / torch.sqrt(norm.running_var + norm.eps)
    w = conv.weight * scale[:, None, None, None]
    bias = (conv.bias - norm.running_mean) * scale + norm.bias
    blobs += [w, bias]
    layers.append({"in": a, "out": b, "stride": s})
blobs += [model.fc.weight / temperature, model.fc.bias / temperature]
flat = torch.cat([t.detach().flatten() for t in blobs]).cpu().numpy().astype("<f2")
(out / "reader.bin").write_bytes(flat.tobytes())
(out / "reader.json").write_text(json.dumps({"layers": layers, "flat": 1024, "classes": 10}))

# A few digits with expected probabilities, so the browser version can be checked against this one.
pick = torch.from_numpy(rng.choice(len(yte), 60, replace=False)).to(dev)
fixture = {
    "images": [xte[i].flatten().tolist() for i in pick],
    "labels": yte[pick].tolist(),
    "probabilities": [[round(v, 5) for v in row] for row in F.softmax(lt[pick] / temperature, 1).tolist()],
}
(cache / "fixture.json").write_text(json.dumps(fixture))
print("weights", (out / "reader.bin").stat().st_size, "bytes")
