# -*- coding: utf-8 -*-
"""Shared timeline constants for the Serapi preview video."""
DURS = [4.47, 11.42, 10.03, 10.02, 13.55, 11.21, 12.42, 5.63, 9.49]
LEAD = 0.62
GAP = 0.72
TAIL = 3.4
STARTS = []
t = LEAD
for _d in DURS:
    STARTS.append(t)
    t += _d + GAP
TOTAL = STARTS[-1] + DURS[-1] + TAIL
SCENES = []
for i in range(len(DURS)):
    start = 0.0 if i == 0 else STARTS[i]
    end = STARTS[i + 1] if i + 1 < len(STARTS) else TOTAL
    SCENES.append((start, end))
FPS = 30
W,H = 1920,1080
