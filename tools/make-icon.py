# Ferrnote – ikona w stylu Glinta: ciemne tło z fioletową i czerwoną poświatą, świecąca szklana karteczka + dzwonek.
import cairocffi as cairo, math, sys
from PIL import Image
TAU = 2 * math.pi

def hexc(h, a=1.0):
    h = h.lstrip('#'); return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)

def rr(c, x, y, w, h, r):
    c.new_sub_path()
    c.arc(x + w - r, y + r, r, -math.pi / 2, 0); c.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    c.arc(x + r, y + h - r, r, math.pi / 2, math.pi); c.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    c.close_path()

def glow(c, x, y, r, col, a):
    g = cairo.RadialGradient(x, y, 0, x, y, r)
    g.add_color_stop_rgba(0, *hexc(col, a)); g.add_color_stop_rgba(0.45, *hexc(col, a * 0.45)); g.add_color_stop_rgba(1, *hexc(col, 0))
    c.set_source(g); c.arc(x, y, r, 0, TAU); c.fill()

def sparkle(c, x, y, R, col, a=1.0, thin=0.13):
    c.move_to(x, y - R)
    for i in range(4):
        ang = -math.pi / 2 + i * math.pi / 2
        nx, ny = x + math.cos(ang + math.pi / 2) * R, y + math.sin(ang + math.pi / 2) * R
        cx1, cy1 = x + math.cos(ang + math.pi / 4) * R * thin, y + math.sin(ang + math.pi / 4) * R * thin
        c.curve_to(cx1, cy1, cx1, cy1, nx, ny)
    c.close_path(); c.set_source_rgba(*hexc(col, a)); c.fill()

def background(c, S):
    c.set_source_rgba(*hexc('#120a18')); c.paint()
    glow(c, S * 0.2, S * 0.18, S * 0.75, '#6d28d9', 0.85)   # fiolet z lewej u góry
    glow(c, S * 0.88, S * 0.9, S * 0.7, '#be123c', 0.75)    # czerwień z prawej na dole
    glow(c, S * 0.55, S * 0.55, S * 0.45, '#c026d3', 0.22)  # magenta w środku

def symbol(c, S, k):
    # k: skala w jednostkach 1024 (dla ikony adaptacyjnej mniejsza)
    u = lambda v: v * k
    ox, oy = S / 2 - u(512), S / 2 - u(512)
    c.save(); c.translate(ox, oy)
    # poświata pod karteczką
    glow(c, u(470), u(560), u(420), '#f472b6', 0.35)
    # karteczka – szkło
    c.save(); c.translate(u(480), u(560)); c.rotate(-0.12)
    x0, y0, w, h, r = u(-245), u(-300), u(470), u(570), u(64)
    rr(c, x0, y0, w, h, r)
    g = cairo.LinearGradient(x0, y0, x0 + w, y0 + h)
    g.add_color_stop_rgba(0, 1, 1, 1, 0.30); g.add_color_stop_rgba(0.5, 1, 0.85, 0.95, 0.16); g.add_color_stop_rgba(1, 1, 0.6, 0.8, 0.10)
    c.set_source(g); c.fill_preserve()
    b = cairo.LinearGradient(x0, y0, x0 + w, y0 + h)
    b.add_color_stop_rgba(0, 1, 1, 1, 0.9); b.add_color_stop_rgba(0.5, *hexc('#f9a8d4', 0.6)); b.add_color_stop_rgba(1, *hexc('#fb7185', 0.8))
    c.set_source(b); c.set_line_width(u(10)); c.stroke()
    # odblask szkła
    c.save(); rr(c, x0, y0, w, h, r); c.clip()
    hl = cairo.LinearGradient(x0, y0, x0 + u(260), y0 + u(260))
    hl.add_color_stop_rgba(0, 1, 1, 1, 0.28); hl.add_color_stop_rgba(1, 1, 1, 1, 0)
    c.set_source(hl); c.move_to(x0, y0); c.line_to(x0 + u(330), y0); c.line_to(x0, y0 + u(330)); c.close_path(); c.fill()
    c.restore()
    # świecące linijki tekstu
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    rows = [(300, ('#fde2f3', '#f472b6', '#fb7185'), 48, 0.55), (350, ('#f5d0fe', '#e9d5ff', '#f0abfc'), 40, 0.3), (230, ('#f5d0fe', '#e9d5ff', '#f0abfc'), 40, 0.3)]
    for i, (lw, cols, th, ga) in enumerate(rows):
        y = u(-165 + i * 125); xa, xb = u(-165), u(-165 + lw)
        for wmul, al in [(2.6, ga * 0.25), (1.7, ga * 0.45)]:  # poświata linii
            c.set_line_width(u(th * wmul)); c.set_source_rgba(*hexc(cols[1], al)); c.move_to(xa, y); c.line_to(xb, y); c.stroke()
        lg = cairo.LinearGradient(xa, y, xb, y)
        lg.add_color_stop_rgba(0, *hexc(cols[0])); lg.add_color_stop_rgba(0.6, *hexc(cols[1])); lg.add_color_stop_rgba(1, *hexc(cols[2]))
        c.set_line_width(u(th)); c.set_source(lg); c.move_to(xa, y); c.line_to(xb, y); c.stroke()
    c.restore()
    # dzwonek: świecąca kula z falami
    cx, cy, R = u(760), u(290), u(96)
    glow(c, cx, cy, u(300), '#fb7185', 0.55)
    for rad, a, lw in [(205, 0.22, 14), (150, 0.45, 16)]:
        c.arc(cx, cy, u(rad), 0, TAU); c.set_line_width(u(lw + 18)); c.set_source_rgba(*hexc('#f472b6', a * 0.35)); c.stroke()
        c.arc(cx, cy, u(rad), 0, TAU); c.set_line_width(u(lw)); c.set_source_rgba(*hexc('#fbcfe8', a)); c.stroke()
    s = cairo.RadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R)
    s.add_color_stop_rgba(0, *hexc('#ffffff')); s.add_color_stop_rgba(0.25, *hexc('#fda4af')); s.add_color_stop_rgba(0.7, *hexc('#f43f5e')); s.add_color_stop_rgba(1, *hexc('#be123c'))
    c.arc(cx, cy, R, 0, TAU); c.set_source(s); c.fill()
    # iskierki jak w Glincie
    glow(c, u(215), u(215), u(70), '#fbcfe8', 0.5)
    sparkle(c, u(215), u(215), u(62), '#fce7f3', 0.95)
    sparkle(c, u(885), u(820), u(38), '#fbcfe8', 0.8)
    c.restore()

def icon(size, mode='full'):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, size, size); c = cairo.Context(s)
    k = size / 1024
    if mode == 'full':  # zaokrąglony kwadrat (Windows, logo)
        rr(c, 24 * k, 24 * k, 976 * k, 976 * k, 220 * k); c.clip()
        background(c, size); symbol(c, size, k)
    elif mode == 'round':
        c.arc(size / 2, size / 2, size / 2 - 1, 0, TAU); c.clip()
        background(c, size); symbol(c, size, k * 0.86)
    elif mode == 'adaptive':  # Android: pełne tło, znak w strefie bezpiecznej (66/108)
        background(c, size); symbol(c, size, k * 0.70)
    return s

def to_pil(surf):
    p = '/tmp/_ic.png'; surf.write_to_png(p); return Image.open(p).convert('RGBA')

if __name__ == '__main__':
    OUT = '/home/claude/ferrnote'
    big = to_pil(icon(1024))
    big.save('/home/claude/gen/icon2_1024.png')
    if len(sys.argv) > 1 and sys.argv[1] == 'write':
        for d in ['app', 'launcher']:
            for n, sz in [('32x32.png', 32), ('128x128.png', 128), ('128x128@2x.png', 256), ('icon.png', 512)]:
                big.resize((sz, sz), Image.LANCZOS).save(f'{OUT}/{d}/icons/{n}')
            big.save(f'{OUT}/{d}/icons/icon.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
        big.resize((112, 112), Image.LANCZOS).save(f'{OUT}/app/ui/logo.png', optimize=True)
        big.resize((256, 256), Image.LANCZOS).save(f'{OUT}/launcher/ui/logo.png', optimize=True)
        big.save(f'{OUT}/installer/icon.ico', sizes=[(16, 16), (32, 32), (48, 48), (256, 256)])
        res = f'{OUT}/app/gen/android/app/src/main/res'
        rnd = to_pil(icon(1024, 'round')); ad = to_pil(icon(1024, 'adaptive'))
        for dpi, n in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
            big.resize((n, n), Image.LANCZOS).save(f'{res}/mipmap-{dpi}/ic_launcher.png')
            rnd.resize((n, n), Image.LANCZOS).save(f'{res}/mipmap-{dpi}/ic_launcher_round.png')
            ad.resize((int(n * 2.25), int(n * 2.25)), Image.LANCZOS).save(f'{res}/mipmap-{dpi}/ic_launcher_foreground.png')
        print('written')
