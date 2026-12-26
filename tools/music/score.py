"""Nothing Due Today — original cue sheet for Unsubscribe! All positions in sixteenths."""

import sys

from band import Q, Session


def fill(p, at, compact=False):
    # A flam, two strokes up top, two strokes across the floor.
    for t, name, g, pan in [
        (0, "s", -1, 0),
        (0.94, "ghost", -7, -0.1),
        (1.9, "rim", 0, 0),
        (2.55, "ghost", -4, 0.07),
        (3.1, "th", -1, -0.28),
        (4, "th", 0, -0.28),
        (5.02, "tl", 0.7, 0.32),
        (6, "tl", 1, 0.32),
        (7, "ghost", -8, 0),
    ]:
        p.hit(name, at + t, g, pan)
    p.hit("k", at + 4, -1)
    p.hit("k", at)
    if not compact:
        p.hit("crash", at + 8, -3, 0.45)
        p.hit("s", at + 8, -1)
        p.hit("k", at + 8, 1)


def transition():
    p = Session(1.44)
    fill(p, 0)
    p.finish("fill", [-18, -24, 0, 0, 0], -18.5)


def answer():
    p = Session(1.28)
    p.hit("k", 0)
    p.hit("s", 0, -2)
    p.hit("crash", 0, -1, -0.35)
    p.bass(0, 28, 3.5)
    p.horns(0, [76, 71, 56, 64], 3.55, 0, "scoop")
    p.keys(0, [52, 59, 66, 68], 4, -1, True)
    p.finish("hit", [-21, -26, -23, -27, -17])


def winner():
    p = Session(4.1)
    # The verse motif goes major, then a two-octave lift and an E6/9 button.
    for t, notes, duration, level, art in [
        (0, [76, 71, 56], 1.55, 0, "scoop"),
        (2, [76, 71, 56], 0.89, -2, "plain"),
        (3, [78, 73, 57], 0.85, -1, "plain"),
        (4, [80, 76, 59], 2.45, 0, "plain"),
        (7, [83, 78, 63], 1.35, -1, "plain"),
        (10, [85, 80, 64], 1.35, 0, "plain"),
        (12, [83, 78, 63], 2.6, -0.7, "plain"),
        (15, [78, 75, 59], 0.94, -2, "plain"),
        (16, [76, 68, 59, 64], 1.47, 0, "plain"),
        (18, [88, 80, 64, 71], 7.4, 1, "shake"),
    ]:
        p.horns(t, notes, duration, level, art)
    for t in [0, 3, 6, 7, 10, 12, 15, 16, 18]:
        p.hit("k", t)
    for t in [0, 3.1, 4, 7, 10, 12, 13, 14, 14.55, 15.05, 16, 18]:
        p.hit("s", t, -1 if t in [0, 4, 12, 16, 18] else -6)
    for t in [0, 7, 10, 18]:
        p.hit("crash", t, 0 if t == 18 else -4, -0.43 if t in (0, 10) else 0.43)
    for t in range(2, 18, 2):
        p.hit("tamb", t, -5, 0.25)
    for t, n in [
        (0, 28),
        (3, 35),
        (4, 40),
        (6, 39),
        (7, 35),
        (10, 33),
        (12, 35),
        (15, 39),
        (16, 40),
        (18, 28),
    ]:
        p.bass(t, n, 6.5 if t == 18 else 1.7)
    for t, n in enumerate([64, 68, 71, 73, 76, 80, 83, 85, 88]):
        p.keys(17 + t * 0.58, [n], 3.5, -0.3 * t)
    p.keys(18, [52, 59, 61, 66, 68], 8, -2, True)
    p.finish("win", [-21, -30, -22.5, -25, -17.8])


def loser():
    p = Session(3.7)
    # The fourth note goes flat and the slide keeps going.
    for t, n, d, v in [
        (0, 58, 3.25, 0),
        (3.8, 57, 3.2, -1),
        (7.7, 55, 3.1, -2),
        (12, 53, 12.3, -0.75),
    ]:
        p.horns(t, [n], d, v, "sad" if t == 12 else "plain")
        p.bass(t, n - 24, 1.8, -0.3)
        p.hit("k", t, -2)
    p.hit("rim", 11.77, -4)
    p.hit("o2", 12, -4, 0.3)
    p.finish("lose", [-30, -36, -27, -26, -18])


def groove():
    p = Session(Q * 32, True)
    # Eight bars, E Dorian. An uninvited C major seven leads to an altered dominant.
    changes = [
        (28, [55, 59, 62, 66]),
        (33, [55, 59, 61, 66]),
        (28, [55, 59, 62, 66]),
        (35, [57, 63, 66, 74]),
        (28, [55, 59, 62, 66]),
        (33, [55, 59, 61, 66]),
        (36, [55, 59, 62, 64]),
        (35, [57, 63, 66, 74]),
    ]
    bass = [
        [
            (0, 28, 2.45),
            (3, 40, 1),
            (5.05, 38, 0.86),
            (6, 35, 1.61),
            (8, 28, 1.4),
            (10, 40, 1.05),
            (11.1, 28, 0.75),
            (13, 31, 1.21),
            (14.93, 32, 0.83),
        ],
        [
            (0, 33, 2.16),
            (3.05, 45, 1.15),
            (5.05, 40, 0.98),
            (6, 43, 1.76),
            (8, 33, 1.3),
            (10, 42, 0.88),
            (11.03, 40, 0.88),
            (13.04, 37, 0.83),
            (14, 35, 1.48),
        ],
        [
            (0, 28, 1.65),
            (2, 35, 0.88),
            (3.03, 40, 1.28),
            (6, 38, 1.48),
            (7.9, 28, 1.72),
            (10, 40, 0.9),
            (12, 31, 0.82),
            (13.04, 33, 1.38),
            (15.06, 34, 0.78),
        ],
        [
            (0, 35, 2.14),
            (3.04, 47, 1.34),
            (5.05, 42, 0.7),
            (6, 45, 1.8),
            (8, 35, 1.5),
            (10, 38, 0.85),
            (11.03, 39, 0.9),
            (12, 42, 1.66),
            (15, 35, 0.76),
        ],
        [
            (0, 28, 2.37),
            (3, 40, 0.94),
            (5.05, 38, 0.83),
            (6, 35, 1.54),
            (8, 28, 1.3),
            (10, 40, 1.01),
            (11.1, 28, 0.72),
            (13, 31, 1.31),
            (14.93, 32, 0.83),
        ],
        [
            (0, 33, 1.56),
            (2, 40, 0.8),
            (3, 45, 1.11),
            (5.02, 40, 0.9),
            (6, 43, 1.58),
            (8, 33, 1.28),
            (10, 40, 1.08),
            (11.07, 37, 0.91),
            (13, 33, 0.85),
            (14.02, 35, 1.6),
        ],
        [
            (0, 36, 2.64),
            (3.07, 48, 1.15),
            (6, 43, 1.42),
            (8, 36, 1.54),
            (10, 47, 1.12),
            (11.07, 43, 0.9),
            (12, 40, 1.26),
            (14, 36, 1.58),
        ],
        [
            (0, 35, 1.58),
            (2, 42, 0.88),
            (3.03, 47, 1.15),
            (5.01, 42, 0.92),
            (6, 35, 1.49),
            (8, 35, 1.36),
            (11.95, 35, 0.88),
            (13.03, 33, 0.89),
            (14, 31, 0.83),
            (15, 30, 0.61),
        ],
    ]
    for b, (root, voicing) in enumerate(changes):
        o = b * 16
        for i in range(4):
            if b != 7 or i < 2:
                p.hit("k", o + i * 4, 1)
        for i in (
            [6.96, 14]
            if b in (0, 4)
            else [6, 10.98]
            if b in (1, 2, 5, 6)
            else [10]
            if b == 3
            else [6.98]
        ):
            p.hit("ks", o + i, -4.7)
        for i in [4, 12]:
            if b == 7 and i == 12:
                continue
            p.hit("s" if (b + i) % 3 else "rim", o + i, 0.5, -0.05)
            p.hit("clap", o + i - 0.08, -2, 0.2)
            p.hit("tamb", o + i, -5.5, 0.47)
        for i in [2.96, 7, 10.98, 15] if b in (1, 3, 5) else [5.95, 9.04, 14.96]:
            if b != 7 or i < 8:
                p.hit("ghost", o + i, -14 if i > 10 else -12, -0.18)
        for i in range(16 if b != 7 else 8):
            if i % 4 == 2:
                p.hit("o2" if (i + b) % 3 else "o", o + i, -3 if i != 14 else -1, -0.29)
            elif i % 2 == 0:
                p.hit("h2" if i % 4 == 0 else "h", o + i, -6.5, -0.26)
            elif (b + i) % 3 == 0:
                p.hit("h", o + i + 0.064, -10, -0.29)
            if b >= 2:
                p.hit("tick", o + i + (i % 2) * 0.052, -7 if i % 2 else -11, 0.44)
        if b in (0, 4):
            p.hit("crash", o, -5, 0.49)
        if b == 3:
            for i in range(3):
                p.hit(["s", "th", "tl"][i], o + 13 + i, -4 + i, (i - 1) * 0.29)
        if b == 7:
            fill(p, o + 8, True)
        for pos, n, dur in bass[b]:
            strength = 0.75 if pos == 0 else -0.32 if dur > 1 else -2.2
            p.bass(
                o + pos,
                n,
                dur,
                strength,
                "scoop" if n in (45, 47, 48) and pos < 5 else "plain",
            )
        # Left-hand clavinet chanks are answered by an FM electric piano on the right.
        p.keys(o, [v - 12 for v in voicing] + [voicing[-1]], 4.8, -6, True)
        p.keys(o + 6, [v - 12 for v in voicing], 2.2, -7, True)
        if b != 7:
            p.keys(o + 10, [v - 12 for v in voicing], 3.2, -7, True)
        rhythm = [
            (1.07, 0.7, -5),
            (2, 0.78, -2),
            (5.06, 0.92, -2),
            (6.93, 0.76, -6),
            (9.02, 0.92, -2),
            (11.1, 0.63, -5),
            (14, 1.4, -1),
        ]
        for i, (pos, dur, g) in enumerate(rhythm):
            if b == 7 and pos > 7:
                continue
            chord = voicing[1:] if i % 2 == 0 else voicing[:3]
            p.keys(o + pos, chord, dur, g)
        if b in (1, 5):
            p.keys(o + 15.02, [69, 73, 76], 0.71, -4)
    # Call and response between the trumpet pair and a low trombone.
    a = [
        (0, [76, 71, 55], 1.82, 0, "scoop"),
        (3, [76, 71, 55], 1.04, -1),
        (6, [79, 74, 59], 1.43, -0.5),
        (10, [81, 76, 62], 0.96, -1),
        (11.07, [82, 77, 63], 0.82, -2),
        (12, [83, 79, 64], 2.34, -1),
        (16, [81, 76, 61], 2.92, -1, "fall"),
        (22, [66, 61, 55], 1.05, -2),
        (25, [67, 61, 57], 1.12, -2),
        (28, [69, 64, 55], 1.85, -1, "scoop"),
    ]
    b = [
        (0, [76, 71, 55], 1.82, 0, "scoop"),
        (3, [76, 71, 55], 1.04, -1),
        (6, [79, 74, 59], 1.43, -0.5),
        (10, [78, 71, 59], 1.3, -1),
        (13.08, [76, 71, 55], 1.9, -1),
        (16, [75, 69, 54], 2.83, -1),
        (22, [78, 75, 57], 1.08, -2),
        (23.07, [79, 76, 59], 0.85, -2),
        (24, [78, 75, 57], 1.31, -1),
        (26, [75, 69, 54], 1.03, -2),
        (28, [71, 66, 51], 1.6, -1, "fall"),
    ]
    c = [
        (0, [76, 71, 55], 1.82, 0, "scoop"),
        (3, [76, 71, 55], 1.04, -1),
        (6, [79, 74, 59], 1.43, -0.5),
        (10, [81, 76, 62], 0.96, -1),
        (11.07, [82, 77, 63], 0.82, -2),
        (12, [83, 79, 64], 2.34, -1),
        (16, [85, 81, 67], 3, -1, "shake"),
        (21, [81, 76, 61], 1, -2),
        (24, [79, 73, 57], 1.54, -1),
        (27, [76, 73, 55], 2.3, -1, "fall"),
    ]
    d = [
        (0, [76, 71, 55], 3, -1),
        (5, [74, 67, 52], 1.2, -1),
        (8, [79, 76, 59], 2, -1),
        (11, [83, 76, 62], 1.25, -1),
        (14, [84, 79, 64], 1.1, -1),
        (16, [83, 78, 63], 2.6, -1),
        (20, [78, 75, 57], 1.3, -1),
        (22, [75, 69, 54], 1.7, -1, "fall"),
    ]
    for j, phrase in enumerate([a, b, c, d]):
        for t, *args in phrase:
            p.horns(j * 32 + t, *args)
    p.finish("loop", [-18.6, -25.8, -19.3, -24, -20.8])


if __name__ == "__main__":
    for name, f in [
        ("loop", groove),
        ("hit", answer),
        ("fill", transition),
        ("win", winner),
        ("lose", loser),
    ]:
        if not sys.argv[1:] or name in sys.argv:
            f()
