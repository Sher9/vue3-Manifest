import zlib
import struct
import math
import os

# Pure-python PNG icon generator (no external deps).
# Produces a polished calculator-style icon at 16 / 48 / 128 px.
#
# Rendering improvements over the previous version:
#   * Supersampling (SSx) for smooth, anti-aliased edges at every size.
#   * Vertical blue gradient + soft top-left highlight on the background.
#   * A drop shadow under the calculator body for depth.
#   * A dark "display" with a glowing cyan result bar and digit hints.
#   * A 3x4 keypad where the bottom-right key is an accent (equals) key.

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, '..', 'public', 'icons')
SS = 6  # supersampling factor (render at SS x resolution, then downsample)


def hex2rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def sdf_round_rect(px, py, x0, y0, x1, y1, r):
    cx = (x0 + x1) / 2.0
    cy = (y0 + y1) / 2.0
    qx = abs(px - cx) - ((x1 - x0) / 2.0 - r)
    qy = abs(py - cy) - ((y1 - y0) / 2.0 - r)
    outside = math.hypot(max(qx, 0), max(qy, 0))
    inside = min(max(qx, qy), 0)
    return outside + inside


def blend(buf, idx, col, a):
    if a <= 0:
        return
    inv = 1 - a
    buf[idx] = int(buf[idx] * inv + col[0] * a)
    buf[idx + 1] = int(buf[idx + 1] * inv + col[1] * a)
    buf[idx + 2] = int(buf[idx + 2] * inv + col[2] * a)
    buf[idx + 3] = int(buf[idx + 3] * inv + 255 * a)


def draw_rrect(buf, W, rect, color_fn, alpha=1.0):
    x0, y0, x1, y1, r = rect
    px0 = max(0, int(math.floor(x0 - r - 2)))
    py0 = max(0, int(math.floor(y0 - r - 2)))
    px1 = min(W, int(math.ceil(x1 + r + 2)))
    py1 = min(W, int(math.ceil(y1 + r + 2)))
    for py in range(py0, py1):
        for px in range(px0, px1):
            sdf = sdf_round_rect(px + 0.5, py + 0.5, x0, y0, x1, y1, r)
            cov = clamp(0.5 - sdf, 0.0, 1.0)
            if cov <= 0:
                continue
            col = color_fn(px, py)
            blend(buf, (py * W + px) * 4, col, cov * alpha)


def downsample(buf, W, size):
    out = bytearray(size * size * 4)
    bs = W // size
    for y in range(size):
        for x in range(size):
            r = g = b = a = 0
            for dy in range(bs):
                for dx in range(bs):
                    idx = ((y * bs + dy) * W + (x * bs + dx)) * 4
                    pa = buf[idx + 3] / 255.0
                    r += buf[idx] * pa
                    g += buf[idx + 1] * pa
                    b += buf[idx + 2] * pa
                    a += buf[idx + 3]
            oi = (y * size + x) * 4
            if a <= 0:
                continue
            # r = Σ(red * α/255), a = Σ α; r * 255 / a = Σ(red * α) / Σ α, the alpha-weighted average colour.
            out[oi] = int(clamp(r * 255 / a, 0, 255))
            out[oi + 1] = int(clamp(g * 255 / a, 0, 255))
            out[oi + 2] = int(clamp(b * 255 / a, 0, 255))
            out[oi + 3] = int(clamp(a / (bs * bs), 0, 255))
    return out


def write_png(path, size, px):
    raw = bytearray()
    for y in range(size):
        raw.append(0)  # filter type 0 (None)
        raw.extend(px[y * size * 4:(y + 1) * size * 4])
    comp = zlib.compress(bytes(raw), 9)

    def chunk(typ, data):
        body = typ + data
        crc = zlib.crc32(body) & 0xffffffff
        return struct.pack('>I', len(data)) + body + struct.pack('>I', crc)

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
    png += chunk(b'IDAT', comp)
    png += chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


def make_icon(size):
    W = size * SS
    buf = bytearray(W * W * 4)  # fully transparent

    bg_top = hex2rgb('#3b82f6')
    bg_bottom = hex2rgb('#1e3a8a')
    body_top = hex2rgb('#ffffff')
    body_bottom = hex2rgb('#e9eef6')
    screen_top = hex2rgb('#16213a')
    screen_bottom = hex2rgb('#0b1326')
    btn_top = hex2rgb('#eef2f8')
    btn_bottom = hex2rgb('#cdd7e6')
    acc_top = hex2rgb('#3b82f6')
    acc_bottom = hex2rgb('#1d4ed8')
    glow = hex2rgb('#38bdf8')
    digit = hex2rgb('#94a3b8')

    def bg_color(px, py):
        base = lerp(bg_top, bg_bottom, py / W)
        dx = px - 0.20 * W
        dy = py - 0.22 * W
        d = math.hypot(dx, dy) / (W * 0.95)
        hl = max(0.0, 1 - d) * 0.16
        return tuple(min(255, c + 255 * hl) for c in base)

    def body_color(px, py):
        return lerp(body_top, body_bottom, (py - 0.07 * W) / (W * 0.86))

    def screen_color(px, py):
        return lerp(screen_top, screen_bottom, (py - 0.15 * W) / (0.25 * W))

    def btn_color(px, py):
        return lerp(btn_top, btn_bottom, (py - 0.46 * W) / (0.48 * W))

    def acc_color(px, py):
        return lerp(acc_top, acc_bottom, (py - 0.46 * W) / (0.48 * W))

    # 1) background rounded square (icon silhouette)
    draw_rrect(buf, W, (0, 0, W, W, 0.22 * W), bg_color)

    inset = 0.07 * W
    body = (inset, inset, W - inset, W - inset, 0.16 * W)

    # 2) soft drop shadow under the body
    sh = (inset + 0.012 * W, inset + 0.035 * W,
          W - inset + 0.012 * W, W - inset + 0.035 * W, 0.16 * W)
    draw_rrect(buf, W, sh, lambda px, py: (0, 0, 0), alpha=0.22)

    # 3) calculator body
    draw_rrect(buf, W, body, body_color)

    # 4) display screen
    sx0, sy0, sx1, sy1 = 0.18 * W, 0.15 * W, 0.82 * W, 0.40 * W
    draw_rrect(buf, W, (sx0, sy0, sx1, sy1, 0.05 * W), screen_color)

    # 4a) digit hints on the screen
    for i, dx in enumerate((0.26, 0.42, 0.58)):
        x0 = dx * W
        draw_rrect(buf, W, (x0, 0.205 * W, x0 + 0.09 * W, 0.245 * W, 0.015 * W),
                   lambda px, py, c=digit: c, alpha=0.85)

    # 4b) glowing result bar (bottom-right of screen)
    draw_rrect(buf, W, (0.60 * W, 0.30 * W, 0.80 * W, 0.355 * W, 0.02 * W),
               lambda px, py: glow, alpha=0.95)

    # 5) keypad 3 x 4
    bx0, by0, bx1, by1 = 0.18 * W, 0.46 * W, 0.82 * W, 0.94 * W
    cols, rows = 3, 4
    gap = 0.035 * W
    cw = (bx1 - bx0 - gap * (cols - 1)) / cols
    ch = (by1 - by0 - gap * (rows - 1)) / rows
    for r in range(rows):
        for c in range(cols):
            x0 = bx0 + c * (cw + gap)
            y0 = by0 + r * (ch + gap)
            is_accent = (r == rows - 1 and c == cols - 1)
            rect = (x0, y0, x0 + cw, y0 + ch, min(cw, ch) * 0.35)
            draw_rrect(buf, W, rect, acc_color if is_accent else btn_color)

    out = downsample(buf, W, size)
    out_path = os.path.join(OUT_DIR, f'icon{size}.png')
    write_png(out_path, size, out)
    print('wrote', out_path)


if __name__ == '__main__':
    os.makedirs(OUT_DIR, exist_ok=True)
    for s in (16, 48, 128):
        make_icon(s)
