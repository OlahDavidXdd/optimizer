#!/usr/bin/env python3
"""Generate app-icon.png (1024x1024) with only the Python standard library.

The repo intentionally commits no binary icons; CI (and `npm run icon`)
runs this, then `tauri icon app-icon.png` expands it into src-tauri/icons/.
"""
import struct
import zlib

SIZE = 1024


def inside_rounded_rect(x, y, size, radius):
    if x < radius and y < radius:
        return (x - radius) ** 2 + (y - radius) ** 2 <= radius**2
    if x > size - radius and y < radius:
        return (x - (size - radius)) ** 2 + (y - radius) ** 2 <= radius**2
    if x < radius and y > size - radius:
        return (x - radius) ** 2 + (y - (size - radius)) ** 2 <= radius**2
    if x > size - radius and y > size - radius:
        return (x - (size - radius)) ** 2 + (y - (size - radius)) ** 2 <= radius**2
    return True


# Lightning bolt polygon, normalised to 0..1 coordinates.
BOLT = [
    (0.56, 0.10),
    (0.30, 0.54),
    (0.46, 0.54),
    (0.40, 0.90),
    (0.72, 0.42),
    (0.54, 0.42),
]


def inside_polygon(x, y, poly):
    inside = False
    j = len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def pixel(x, y):
    if not inside_rounded_rect(x, y, SIZE, 200):
        return (0, 0, 0, 0)
    # Diagonal gradient: blue -> violet, matching the app accent colours.
    t = (x + y) / (2 * SIZE)
    r, g, b = lerp((108, 140, 255), (157, 108, 255), t)
    if inside_polygon(x / SIZE, y / SIZE, BOLT):
        return (255, 255, 255, 255)
    return (r, g, b, 255)


def chunk(tag, data):
    return (
        struct.pack(">I", len(data))
        + tag
        + data
        + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    )


def main():
    raw = bytearray()
    for y in range(SIZE):
        raw.append(0)  # filter: none
        for x in range(SIZE):
            raw.extend(pixel(x, y))
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", SIZE, SIZE, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + chunk(b"IEND", b"")
    )
    with open("app-icon.png", "wb") as f:
        f.write(png)
    print("wrote app-icon.png")


if __name__ == "__main__":
    main()
