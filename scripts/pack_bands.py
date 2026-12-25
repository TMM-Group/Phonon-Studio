"""Lossless Phonix dispersion transport. See src/packedBands.js for the decoder.

PSB1 stores the untouched JSON metadata, then one distance column and the
frequency columns in branch order. Each column is independently predictive.
Gzip wraps the entire record. Every value is checked before fixed-point use.
"""
import gzip
import json
import math
import struct


_SCALES = tuple(10**i for i in range(16))


def _column(out, values, distance=False):
    last_scale = -1
    previous = slope = 0
    for value in values:
        if not math.isfinite(value):
            raise ValueError("Non-finite path coordinate or frequency")
        # ALAMODE emits path distances with six decimals and frequencies
        # with seven significant digits. Loss of any precision, an unusually
        # large magnitude, or signed zero triggers a literal binary64 escape.
        places = 6 if distance else last_scale
        if value and not distance:
            places = min(15, max(0, 6 - math.floor(math.log10(abs(value)))))
        if places < 0:
            places = 0
        scale = _SCALES[places]
        n = round(value * scale) if abs(value) < 1e8 else None
        if (n is None or abs(n) >= 100_000_000 or n / scale != value
                or (value == 0 and math.copysign(1, value) < 0)):
            out.extend(b"\x00\xff")
            out.extend(struct.pack("<d", value))
            last_scale = -1
            continue
        if places != last_scale:
            out.extend((0, places))
            last_scale = places
            previous = slope = 0
        delta = n - previous
        residual = delta - slope
        previous, slope = n, delta
        # Positive tokens are zigzag residuals + 1. Zero introduces a scale
        # reset (0..15) or an exact little-endian float64 (255).
        code = ((residual << 1) ^ (residual >> 31)) + 1
        while code >= 128:
            out.append((code & 127) | 128)
            code >>= 7
        out.append(code)


def pack(record: dict) -> bytes:
    """Return deterministic gzip bytes without mutating the input record."""
    bands = record["archiveBands"].copy()
    x = bands.pop("x")
    rows = bands.pop("frequencies")
    if not x or len(x) != len(rows) or not rows[0]:
        raise ValueError("Inconsistent dispersion dimensions")
    nb = len(rows[0])
    if any(len(row) != nb for row in rows):
        raise ValueError("Inconsistent branch count")
    head = json.dumps(
        [len(x), nb, {**record, "archiveBands": bands}],
        allow_nan=False,
        separators=(",", ":"),
        ensure_ascii=False,
    ).encode("utf-8")
    out = bytearray(b"PSB1")
    out.extend(struct.pack("<I", len(head)))
    out.extend(head)
    _column(out, x, distance=True)
    for column in zip(*rows):
        _column(out, column)
    return gzip.compress(out, compresslevel=6, mtime=0)
