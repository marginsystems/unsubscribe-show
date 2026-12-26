"""The studio band for Unsubscribe! Instruments, effects and the stereo mix."""

import os
from functools import lru_cache
from pathlib import Path
from subprocess import run

import numpy as np
import pyloudnorm as pyln
import scipy.signal as sig
import soundfile as sf
from scipy.ndimage import maximum_filter1d, uniform_filter1d

SR = 44100
BPM = 118
Q = 60 / BPM
S = Q / 4
OUT = Path(os.environ.get("SCORE_OUT", "../../public/music"))
OUT.mkdir(exist_ok=True, parents=True)
meter = pyln.Meter(SR)


def frames(sec):
    return round(sec * SR)


def gain(db):
    return 10 ** (db / 20.0)


def noise(seed, n):
    return np.random.default_rng(seed).normal(size=n)


def freq(key):
    return 440 * 2 ** ((key - 69) / 12.0)


def timeline(seconds):
    return np.arange(frames(seconds)) / SR


def band(x, lo, hi, order=2):
    return sig.sosfilt(
        sig.butter(order, (lo, hi), fs=SR, btype="band", output="sos"), x, axis=0
    )


def norm(x):
    return x / (1.0e-9 + abs(x).max())


def edge(x, attack, release):
    a, b = min(len(x), frames(attack)), min(len(x), frames(release))
    x[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x


@lru_cache(None)
def source(name):
    f = next(Path("samples").glob(name + ".*"))
    x, sr = sf.read(f, always_2d=True)
    x = x.mean(axis=1)
    if sr != SR:
        x = sig.resample_poly(x, SR // np.gcd(sr, SR), sr // np.gcd(sr, SR))
    # The overheads are delayed on the snare mic. Align their first attack before layering.
    pk = abs(x[:SR]).max()
    start = int(np.argmax(abs(x) > pk * (0.105 if "_" not in name else 0.04)))
    x = x[max(0, start - frames(0.001)) : frames(3.5)]
    return norm(x)


keys = {
    "bass": {"E0": 28, "G0": 31, "C1": 36, "E1": 40},
    "tr": {"G3": 67.06, "As3": 70, "D4": 74.05, "F4": 77.08, "A4": 81.09},
    "trlong": {"As3": 69.95, "D4": 74.03, "F4": 76.99, "A4": 81.06},
    "tb": {"F2": 53, "As2": 58, "D3": 62, "F3": 65},
    "tblong": {"F2": 53, "C3": 60, "F3": 65},
    "clav": {"C2": 60, "C3": 72, "C4": 84},
    "ep": {"C2": 36, "C3": 48, "C4": 60},
}


def resample(x, position):
    return np.interp(position, np.arange(len(x)), x, left=0.0, right=0.0)


@lru_cache(None)
def play(instrument, note, length, articulation="plain"):
    roots = keys[instrument]
    take = min(roots, key=lambda x: abs(roots[x] - note))
    src = source(instrument + "_" + take)
    t = timeline(length)
    semis = note - roots[take]
    if articulation == "sad":
        semis += -4.75 * np.clip(
            (t - 0.12) / (length - 0.12), 0, 1
        ) ** 1.3 + 0.32 * np.sin(2 * np.pi * t * 5.25) * np.minimum(1, t * 2)
    if articulation == "fall":
        semis += -3.35 * (t / length) ** 3
    if articulation == "scoop":
        semis += -2.15 * np.exp(-t / 0.022)
    if articulation == "shake":
        semis += 0.33 * np.sin(2 * np.pi * t * 6.6) * np.minimum(1, t * 2)
    speed = 2 ** (semis / 12.0)
    idx = np.cumsum(speed) - speed if np.ndim(speed) else speed * t * SR
    x = resample(src, idx)
    if instrument == "bass":
        # Upright string bite on a warm octave bass. The attack pops up a few cents.
        phase = 2 * np.pi * freq(note) * (t - 0.00076 * np.exp(-t / 0.009))
        synth = (
            np.sin(phase)
            + 0.43 * np.sin(2 * phase + 0.3)
            + 0.23 * np.sin(3 * phase + 0.6)
            + 0.09 * np.sin(5 * phase)
        )
        synth = np.tanh(synth * 1.35) * np.exp(-t * 1.9)
        slap = band(noise(note, len(t)), 900, 7400) * np.exp(-85 * t)
        x = 0.74 * norm(band(x, 87, 5600)) + 0.65 * synth + 0.14 * slap
        return norm(edge(x, 0.0014, min(0.031, length * 0.25)))
    if instrument == "ep":
        return norm(edge(band(x, 120, 9600), 0.004, min(0.13, length * 0.35)))
    if instrument == "clav":
        return norm(
            edge(
                band(x, 250, 8100) * np.exp(-6.0 * t), 0.001, min(0.044, length * 0.28)
            )
        )
    if articulation == "sad":
        # A trombone with a loosely cupped plunger. Two resonances open and close independently.
        amount = 0.5 + 0.5 * np.sin(
            t * 2 * np.pi * (4.1 if length > 1 else 1.76) - 0.58
        )
        x = band(x, 140, 1100) * (0.73 - 0.18 * amount) + band(x, 1050, 2900) * (
            0.05 + 0.76 * amount
        )
    else:
        x = band(x, 130, 10700)
    return norm(edge(x, 0.0015, min(0.088, length * 0.28)))


@lru_cache(None)
def drum(which):
    lengths = {
        "k": 0.345,
        "ks": 0.19,
        "s": 0.34,
        "ghost": 0.19,
        "rim": 0.34,
        "h": 0.116,
        "h2": 0.154,
        "o": 0.269,
        "o2": 0.196,
        "tamb": 0.208,
        "crash": 2.2,
        "th": 0.45,
        "tl": 0.57,
        "clap": 0.255,
        "tick": 0.087,
    }
    t = timeline(lengths[which])

    def hit(n, r=1.0):
        return resample(source(n), t * SR * r)

    if which in ("k", "ks"):
        tone = np.sin(2 * np.pi * (51 * t + 1.82 * (1 - np.exp(-t / 0.016)))) * np.exp(
            -t * 12
        )
        atk = band(hit("kick0" if which == "k" else "kick1", 1.06), 39, 7300) * np.exp(
            -5 * t
        )
        x = 0.91 * atk + 0.72 * tone + 0.055 * noise(232, len(t)) * np.exp(-360 * t)
        x = np.tanh(1.25 * x)
    elif which in ("s", "ghost", "rim"):
        h = "1" if which == "ghost" else "0"
        atk = hit("rim0" if which == "rim" else "sn" + h, 1.04)
        head = hit("snOH" + h, 1.04)
        x = band(0.9 * atk + 0.55 * head, 112, 15200) * np.exp(-3.4 * t)
        x += (
            0.15
            * np.sin(2 * np.pi * (180 * t + 0.45 * (1 - np.exp(-t / 0.008))))
            * np.exp(-19 * t)
        )
        x = np.tanh(1.8 * x)
    elif which == "clap":
        env = sum(
            np.exp(-np.maximum(t - z, 0) / tau) * (t > z)
            for z, tau in [(0, 0.005), (0.009, 0.006), (0.018, 0.004), (0.028, 0.05)]
        )
        x = band(noise(276, len(t)), 670, 7500) * env
    elif which == "tick":
        x = band(noise(64, len(t)), 5200, 15100) * np.exp(-44 * t)
    elif which.startswith("t") and which != "tamb":
        x = band(hit(which + "0", 0.97), 58, 12600) * np.exp(-2.9 * t)
    elif which == "crash":
        x = band(hit("crash0", 1.07), 650, 15900) * np.exp(-1.40 * t)
    elif which == "tamb":
        x = band(hit("tamb", 1.08), 2500, 14700) * np.exp(-9 * t)
    else:
        x = band(
            hit(
                ("hh" if which[0] == "h" else "open") + str(int(which.endswith("2"))),
                1.06,
            ),
            940,
            16300,
        )
        x *= np.exp((-17 if which[0] == "h" else -4.3) * t)
    return norm(edge(x, 0.00046, min(0.055, len(t) / SR * 0.27)))


def room(x, seconds, wet, loop):
    x = x.copy()
    t = timeline(seconds)
    for side in (0, 1):
        r = band(noise(881 + side, len(t)), 250, 6800) * np.exp(-t * 6.9 / seconds)
        r[: frames(0.016)] = 0
        k = r / np.linalg.norm(r)
        y = sig.fftconvolve(x[:, side], k)
        x[:, side] += wet * y[: len(x)]
        if loop:
            tail = y[len(x) :]
            x[: len(tail), side] += wet * tail
    return x


def master(x, target, loop):
    # Always include both sides of the seam in the limiter's lookahead.
    x = x * gain(target - meter.integrated_loudness(x))
    mode = "wrap" if loop else "nearest"
    peak = maximum_filter1d(np.max(abs(x), axis=1), size=frames(0.013), mode=mode)
    limit = uniform_filter1d(
        np.minimum(1, gain(-2.1) / (1.0e-6 + peak)), frames(0.009), mode=mode
    )
    return x * limit[:, None]


class Session:
    def __init__(self, seconds, loop=False):
        self.length = frames(seconds)
        self.loop = loop
        self.stems = {
            name: np.zeros((self.length, 2))
            for name in ["kit", "cym", "bass", "keys", "horns"]
        }
        self.rng = np.random.default_rng(812)

    def add(self, stem, at, x, level, pan=0, offset=0):
        starts = frames(at * S + offset)
        i = np.arange(len(x)) + starts
        lr = (1 + pan) * np.pi / 4
        snd = x[:, None] * np.array([np.cos(lr), np.sin(lr)])[None, :] * gain(level)
        if self.loop:
            self.stems[stem][i % self.length] += snd
        else:
            valid = (i >= 0) & (i < self.length)
            self.stems[stem][i[valid]] += snd[valid]

    def hit(self, name, at, level=0, pan=0):
        stem = (
            "cym" if name in ["o", "o2", "h", "h2", "tamb", "tick", "crash"] else "kit"
        )
        delay = 0.007 if name in ["s", "ghost", "rim"] else 0
        if name not in ("k", "crash"):
            delay += self.rng.uniform(-0.003, 0.003)
        self.add(stem, at, drum(name), level, pan, delay)

    def bass(self, at, n, len16, db=0, art="plain"):
        self.add("bass", at, play("bass", n, len16 * S, art), db, 0, 0.008)

    def keys(self, at, pitches, len16, db, ep=False):
        for i, n in enumerate(pitches):
            pan = 0.4 if ep else -0.41
            self.add(
                "keys",
                at,
                play("ep" if ep else "clav", n, len16 * S),
                db,
                pan + 0.08 * i,
                0.0025 * i + 0.005,
            )

    def horns(self, at, pitches, len16, db=0, art="plain"):
        for i, n in enumerate(pitches):
            istr = "tr" if n >= 67 else "tb"
            if len16 >= 2.5:
                istr += "long"
            atk = 0.026 if istr.endswith("long") else 0.014
            offset = max(0, at * S - atk) - at * S if not self.loop else -atk
            self.add(
                "horns",
                at,
                play(istr, n, len16 * S + atk, art),
                db + [0, -3, -1.5, -3][i],
                [0.19, -0.24, -0.18, 0.32][i],
                offset + 0.004 * i,
            )

    def finish(self, name, levels, target=-18):
        out = np.zeros((self.length, 2))
        for (k, x), level in zip(self.stems.items(), levels):
            if not x.any():
                continue
            if k == "horns":
                x = room(x, 0.94, 0.175, self.loop)
            if k == "kit":
                x = room(x, 0.44, 0.071, self.loop)
            if k == "keys":
                x = room(x, 0.64, 0.123, self.loop)
            x *= gain(level - meter.integrated_loudness(x))
            out += x
        out = master(out, target, self.loop)
        if not self.loop:
            out[: frames(0.003)] *= np.linspace(0, 1, frames(0.003))[:, None]
            out[-frames(0.185) :] *= np.linspace(1, 0, frames(0.185))[:, None]
        if self.loop:
            p = OUT / (name + ".wav")
            sf.write(p, out, SR, subtype="PCM_16")
        else:
            p = OUT / (name + ".mp3")
            run(
                [
                    "ffmpeg",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-y",
                    "-f",
                    "f32le",
                    "-ar",
                    str(SR),
                    "-ac",
                    "2",
                    "-i",
                    "pipe:0",
                    "-c:a",
                    "libmp3lame",
                    "-b:a",
                    "256k",
                    "-map_metadata",
                    "-1",
                    str(p),
                ],
                input=out.astype("<f4").tobytes(),
                check=True,
            )
        x, sr = sf.read(p)
        print(
            name,
            f"{len(x) / sr:.5f}s | {meter.integrated_loudness(x):.2f} LUFS | {20 * np.log10(abs(sig.resample_poly(x, 4, 1, axis=0)).max()):.2f} dBTP | seam {abs(x[-1] - x[0]).max():.6f}, RMS delta {np.mean(np.diff(x, axis=0) ** 2) ** 0.5:.6f}",
            flush=True,
        )
