#!/usr/bin/env python3
"""Draws icon.icns: a lantern in a dark forest. Needs Pillow and numpy; the finished file lies next to it."""
import io
import os
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 2048
K = S / 1024
WOOD, BRASS, BRASS_HI, IRON, IRON_HI = '#4a2a1c', '#c98a3a', '#ffd58a', '#2b2438', '#5b4d74'


def layer():
    im = Image.new('RGBA', (S, S))
    return im, ImageDraw.Draw(im)


def p(*xy):
    return [(x * K, y * K) for x, y in xy]


def glow(im, x, y, r, color, power):
    yy, xx = np.mgrid[0:S, 0:S]
    d = np.sqrt((xx / K - x) ** 2 + (yy / K - y) ** 2) / r
    a = np.clip(1 - d, 0, 1) ** 2 * power
    light = Image.new('RGBA', (S, S), color)
    light.putalpha(Image.fromarray((a * 255).astype('uint8')))
    return Image.alpha_composite(im, light)


def fir(d, x, base, h, w, color):
    for i in range(4):
        top, low = base - h + h * i * 0.2, base - h + h * (0.4 + i * 0.2)
        half = w * (0.4 + i * 0.2) / 2
        d.polygon(p((x, top), (x + half, low), (x + half * .35, low - h * .04), (x, low + h * .02),
                    (x - half * .35, low - h * .04), (x - half, low)), fill=color)


def draw():
    # Background: a cold night, warm ground below.
    t = np.linspace(0, 1, S)[:, None, None]
    sky = (np.array([22, 26, 64]) * (1 - t) + np.array([38, 74, 92]) * t) * np.ones((1, S, 1))
    im = Image.fromarray(sky.astype('uint8')).convert('RGBA')
    d = ImageDraw.Draw(im)
    for x, h, w in ((150, 470, 250), (330, 380, 210), (700, 390, 220), (880, 500, 260), (520, 330, 190)):
        fir(d, x, 800, h, w, '#17304a')
    for x, h, w in ((90, 430, 260), (950, 440, 280), (240, 300, 200), (800, 300, 200)):
        fir(d, x, 860, h, w, '#102338')
    d.ellipse([-200 * K, 770 * K, 1224 * K, 1300 * K], fill='#1f3a35')
    im = glow(im, 512, 590, 520, '#ff9a3c', .85)
    im = glow(im, 512, 590, 300, '#ffd27a', .8)

    # The lantern.
    lamp, d = layer()
    d.arc([382 * K, 180 * K, 642 * K, 480 * K], 180, 360, fill=IRON, width=int(30 * K))
    for x in (382, 612):  # the handle legs reach the slope of the roof
        d.rectangle([x * K, 328 * K, (x + 30) * K, 400 * K], fill=IRON)
    d.arc([388 * K, 186 * K, 636 * K, 474 * K], 200, 275, fill=IRON_HI, width=int(10 * K))
    d.polygon(p((400, 470), (624, 470), (664, 760), (360, 760)), fill='#ffb648')
    d.polygon(p((455, 470), (569, 470), (590, 760), (434, 760)), fill='#ffe3a0')
    d.polygon(p((512, 520), (556, 625), (540, 700), (512, 716), (484, 700), (468, 625)), fill='#ffffff')
    for a, b, c, e in ((400, 360, 424, 392), (600, 632, 624, 664), (496, 494, 528, 530)):
        d.polygon(p((a, 465), (c, 465), (e, 765), (b, 765)), fill=IRON)
        d.line(p((a + 5, 470), (b + 6, 760)), fill=IRON_HI, width=int(6 * K))
    d.polygon(p((370, 598), (654, 598), (658, 622), (366, 622)), fill=IRON)
    d.polygon(p((452, 330), (572, 330), (704, 462), (690, 492), (334, 492), (320, 462)), fill=IRON)
    d.polygon(p((452, 330), (500, 330), (450, 470), (320, 462)), fill=IRON_HI)
    d.polygon(p((334, 478), (690, 478), (690, 496), (334, 496)), fill=BRASS)
    d.rounded_rectangle([462 * K, 296 * K, 562 * K, 340 * K], 14 * K, fill=BRASS)
    d.rounded_rectangle([472 * K, 302 * K, 510 * K, 314 * K], 6 * K, fill=BRASS_HI)
    d.polygon(p((350, 750), (674, 750), (716, 806), (690, 846), (334, 846), (308, 806)), fill=WOOD)
    d.polygon(p((350, 750), (674, 750), (684, 766), (340, 766)), fill=BRASS_HI)
    d.polygon(p((308, 806), (716, 806), (708, 820), (316, 820)), fill=BRASS)
    # Larger around the fire, to read at 32 pixels.
    z = 1.22
    lamp = lamp.transform((S, S), Image.AFFINE, (1 / z, 0, 512 * K * (1 - 1 / z), 0, 1 / z, 580 * K * (1 - 1 / z)), Image.BICUBIC)
    shade = Image.new('RGBA', (S, S))
    shade.paste((8, 10, 30, 150), mask=lamp.getchannel('A'))
    im = Image.alpha_composite(im, shade.filter(ImageFilter.GaussianBlur(14 * K)))
    im = Image.alpha_composite(im, lamp)
    im = glow(im, 512, 620, 230, '#fff0c0', .75)
    d = ImageDraw.Draw(im)
    for x, y, r in ((250, 520, 9), (300, 300, 7), (770, 360, 9), (800, 590, 7), (215, 690, 7), (690, 250, 6)):
        im = glow(im, x, y, r * 5, '#ffd27a', .7)
        ImageDraw.Draw(im).ellipse([(x - r) * K, (y - r) * K, (x + r) * K, (y + r) * K], fill='#fff0c0')

    # A tile on Apple's grid: 824 of 1024 with clear margins.
    mask = Image.new('L', (S, S))
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], 230 * K, fill=255)
    im.putalpha(mask)
    side = int(824 * K)
    out = Image.new('RGBA', (S, S))
    out.paste(im.resize((side, side), Image.LANCZOS), ((S - side) // 2, (S - side) // 2))
    return out


def main():
    im = draw()
    if len(sys.argv) > 1:
        im.resize((1024, 1024), Image.LANCZOS).save(sys.argv[1])
    chunks = b''
    for kind, size in (('ic11', 32), ('ic12', 64), ('ic07', 128), ('ic13', 256), ('ic08', 256), ('ic14', 512), ('ic09', 512), ('ic10', 1024)):
        png = io.BytesIO()
        im.resize((size, size), Image.LANCZOS).save(png, 'PNG', optimize=True)
        chunks += kind.encode() + struct.pack('>I', len(png.getvalue()) + 8) + png.getvalue()
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'icon.icns'), 'wb') as f:
        f.write(b'icns' + struct.pack('>I', len(chunks) + 8) + chunks)


if __name__ == '__main__':
    main()
