# -*- coding: utf-8 -*-
"""Build the 48 kHz stereo mix for the Serapi preview: TTS + soft synth bed + clicks."""
import math
import os
import wave
from pathlib import Path

import numpy as np

from timeline import DURS, STARTS, TOTAL, SCENES

V = Path(os.environ.get("SERAPI_VIDEO_WORK") or (Path(os.environ.get("TEMP", ".")) / "serapi-video"))
SR = 48000


def read_wav(path):
    with wave.open(str(path), "rb") as w:
        ch, sw, fr, nf = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
        raw = w.readframes(nf)
    assert sw == 2, sw
    x = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)
    return x, fr


def resample_linear(x, fr):
    if fr == SR:
        return x
    n = int(round(len(x) * SR / fr))
    src = np.linspace(0, len(x) - 1, n)
    return np.interp(src, np.arange(len(x)), x).astype(np.float32)


def add_at(dst, src, t, gain=1.0):
    i = int(round(t * SR))
    if i >= len(dst):
        return
    n = min(len(src), len(dst) - i)
    dst[i:i + n] += src[:n] * gain


def note(name):
    table = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}
    n = name[:-1]
    o = int(name[-1])
    midi = 12 * (o + 1) + table[n]
    return 440.0 * 2 ** ((midi - 69) / 12)


def hz(name):
    return note(name)


def main():
    N = int(round(TOTAL * SR)) + 1
    vox = np.zeros(N, dtype=np.float32)
    for i, t0 in enumerate(STARTS):
        x, fr = read_wav(V / "voice" / f"line{i + 1:02d}.wav")
        x = resample_linear(x, fr)
        # gentle fade at ends to avoid clicks
        f = int(0.015 * SR)
        if len(x) > 2 * f:
            x[:f] *= np.linspace(0, 1, f)
            x[-f:] *= np.linspace(1, 0, f)
        add_at(vox, x, t0, 0.92)

    # ----- soft synth bed ----------------------------------------------------
    n = N
    tt = np.arange(n, dtype=np.float32) / SR
    bg = np.zeros((n, 2), dtype=np.float32)

    bar = 2.4
    chords = [
        ["F3", "A3", "C4", "E4"],
        ["C3", "G3", "C4", "E4"],
        ["A2", "E3", "A3", "C4"],
        ["G2", "D3", "G3", "B4"],
    ]
    nbars = int(math.ceil(TOTAL / bar))
    for b in range(nbars):
        t0 = b * bar
        i0 = int(t0 * SR)
        i1 = min(n, int((t0 + bar) * SR))
        if i1 <= i0:
            break
        lt = (np.arange(i1 - i0, dtype=np.float32) / SR)
        chord = chords[b % 4]
        env = np.minimum(1.0, lt / 0.8) * np.minimum(1.0, (bar - lt) / 0.9)
        env = np.clip(env, 0, 1) ** 1.2
        pad = np.zeros(i1 - i0, dtype=np.float32)
        for k, name in enumerate(chord):
            f = hz(name)
            det = 1.0 + (0.0015 if k % 2 else -0.0015)
            pad += 0.5 * np.sin(2 * np.pi * f * det * lt + 0.7 * k) * (0.7 ** k)
            pad += 0.14 * np.sin(2 * np.pi * f * 2.0 * lt)
        pad *= env * 0.045
        # very mild stereo spread
        bg[i0:i1, 0] += pad
        bg[i0:i1, 1] += np.roll(pad, 37)  # tiny delay
        # sparse pluck on beats
        for beat in range(4):
            tb = t0 + beat * (bar / 4)
            ib = int(tb * SR)
            if ib >= n:
                break
            nm = chord[(beat + b) % len(chord)]
            f = hz(nm) * 2.0
            dur = int(0.6 * SR)
            j1 = min(n, ib + dur)
            l2 = np.arange(j1 - ib, dtype=np.float32) / SR
            e = np.exp(-l2 * 6.5) * (1 - np.exp(-l2 * 150))
            pl = 0.05 * np.sin(2 * np.pi * f * l2) * e
            bg[ib:j1, 0] += pl
            bg[ib:j1, 1] += pl * 0.85

    # fade the bed in/out
    fade_in = np.clip(tt / 1.2, 0, 1)
    fade_out = np.clip((TOTAL - tt) / 2.0, 0, 1)
    bg *= (fade_in * fade_out)[:, None].astype(np.float32)

    # ----- click / whoosh SFX ------------------------------------------------
    sfx = np.zeros((n, 2), dtype=np.float32)

    def click(t, gain=0.2):
        i = int(t * SR)
        dur = int(0.12 * SR)
        if i + dur >= n:
            return
        l = np.arange(dur, dtype=np.float32) / SR
        tone = np.sin(2 * np.pi * 1300 * l) * np.exp(-l * 55) * 0.6
        tone += np.sin(2 * np.pi * 640 * l) * np.exp(-l * 40) * 0.4
        nz = (np.random.default_rng(42).random(dur).astype(np.float32) - 0.5) * np.exp(-l * 80) * 0.3
        x = (tone + nz) * gain
        sfx[i:i + dur, 0] += x
        sfx[i:i + dur, 1] += x

    qa_scene = SCENES[4][0]
    click(qa_scene + 1.72, 0.22)
    click(qa_scene + 7.15, 0.18)
    for s, _e in SCENES[1:]:
        # soft airy transition
        i = int(max(0.0, s - 0.25) * SR)
        dur = int(0.6 * SR)
        if i + dur < n:
            l = np.arange(dur, dtype=np.float32) / SR
            env = np.sin(np.pi * np.clip(l / 0.6, 0, 1)) ** 2
            nz = (np.random.default_rng(int(s * 100)).random(dur).astype(np.float32) - 0.5) * env
            sfx[i:i + dur, 0] += nz * 0.012
            sfx[i:i + dur, 1] += nz[::-1] * 0.012

    # ----- mix ----------------------------------------------------------------
    mix = np.zeros((n, 2), dtype=np.float32)
    mix[:, 0] += vox
    mix[:, 1] += vox
    mix += bg
    mix += sfx
    peak = float(np.max(np.abs(mix)))
    if peak > 0.97:
        mix *= 0.97 / peak

    out = V / "mix.wav"
    with wave.open(str(out), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(mix, -1, 1) * 32767).astype("<i2").tobytes())
    print("wrote", out, "dur", round(N / SR, 2), "peak", round(peak, 3))


if __name__ == "__main__":
    main()
