import os
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

out = Path(os.environ.get("SCORE_OUT", "../../public/music"))
for filename in ["loop.wav", "win.mp3", "lose.mp3", "hit.mp3", "fill.mp3"]:
    f = out / filename
    x, sr = sf.read(f)
    y = x.mean(axis=1)
    assert x.ndim == 2 and x.shape[1] == 2 and sr == 44100 and np.isfinite(x).all()
    assert abs(x).max() < 0.99
    freqs, p = signal.welch(y, sr, nperseg=8192)
    edges = [0, 35, 110, 260, 850, 1800, 4200, 8700, 16000, 22050]
    shares = np.histogram(freqs, bins=edges, weights=p / p.sum())[0]
    print(
        f.stem,
        "corr",
        round(np.corrcoef(x.T)[0, 1], 2),
        "power fractions",
        shares.round(3),
    )
    if f.stem == "loop":
        bars = np.array_split(y, 8)
        print(
            "Loop bars [dB RMS]",
            [round(float(10 * np.log10(np.mean(b * b))), 2) for b in bars],
        )
        assert len(x) == round(sr * 60 / 118 * 32)
        assert np.max(abs(x[0] - x[-1])) < np.std(np.diff(x, axis=0))
        lo = signal.sosfilt(
            signal.butter(4, [38, 108], fs=sr, btype="band", output="sos"), y
        )
        db = [20 * np.log10(1e-12 + np.max(abs(b))) for b in np.array_split(lo, 32)]
        print("LF dynamics", round(min(db), 1), round(max(db), 1))
