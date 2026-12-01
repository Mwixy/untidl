import io, os
OUT = __import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..', 'public', 'gifts') + '/'
os.makedirs(OUT, exist_ok=True)

def lg(id, a, b, x1=0, y1=0, x2=0, y2=1):
    return f'<linearGradient id="{id}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>'
def rg(id, a, b, cx=0.35, cy=0.3):
    return f'<radialGradient id="{id}" cx="{cx}" cy="{cy}" r="0.75"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></radialGradient>'
def svg(defs, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>{defs}</defs>{body}</svg>'
HI = '<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="#fff" opacity=".55" transform="rotate(-30 {x} {y})"/>'
def hi(x, y, rx, ry): return HI.format(x=x, y=y, rx=rx, ry=ry)

S = {}
S['drop'] = svg(lg('g', '#9be6ff', '#1478d4'), '<path d="M50 6C50 6 18 46 18 65a32 32 0 0 0 64 0C82 46 50 6 50 6Z" fill="url(#g)"/>' + hi(37, 62, 6, 12))
heart = 'M50 90C20 68 6 52 6 34 6 19 18 9 32 9c8 0 14 4 18 11 4-7 10-11 18-11 14 0 26 10 26 25 0 18-14 34-44 56Z'
S['heart'] = svg(lg('g', '#ff7d9a', '#d80f3c'), f'<path d="{heart}" fill="url(#g)"/>' + hi(28, 30, 8, 12))
S['heart-pink'] = svg(lg('g', '#ffc2d8', '#ff5c97'), f'<path d="{heart}" fill="url(#g)"/>' + hi(28, 30, 8, 12))
S['rose'] = svg(lg('g', '#ff5a7a', '#b5072e') + lg('l', '#5ee08a', '#1c8a45'),
    '<path d="M50 52C48 70 52 82 50 98" stroke="#1c8a45" stroke-width="4" fill="none" stroke-linecap="round"/>'
    '<path d="M50 74C36 66 26 70 22 78 34 84 44 82 50 74Z" fill="url(#l)"/><path d="M51 84C62 74 74 76 80 82 70 90 58 90 51 84Z" fill="url(#l)"/>'
    '<path d="M50 58C28 58 20 42 24 24 34 30 40 30 50 18 60 30 66 30 76 24 80 42 72 58 50 58Z" fill="url(#g)"/>'
    '<path d="M34 34C38 48 62 48 66 34 58 40 42 40 34 34Z" fill="#8f0424" opacity=".55"/>'
    '<path d="M50 26C42 28 40 38 50 40 58 38 56 30 50 30" stroke="#7a021e" stroke-width="3" fill="none" stroke-linecap="round"/>')
S['petal'] = svg(lg('g', '#ff8aa3', '#d1103f'), '<path d="M50 8C78 24 86 60 50 92 14 60 22 24 50 8Z" fill="url(#g)"/><path d="M50 18V80" stroke="#a50a30" stroke-width="2" opacity=".5"/>')
gpath = 'M{x} 34a17 17 0 1 0 2 30V50h-11'
S['gg'] = svg(lg('g', '#fff27a', '#ffb000'),
    ''.join(f'<path d="{gpath.format(x=x)}" fill="none" stroke="#e2366b" stroke-width="17" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 4)"/>' for x in (44, 84)) +
    ''.join(f'<path d="{gpath.format(x=x)}" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>' for x in (44, 84)) +
    ''.join(f'<path d="{gpath.format(x=x)}" fill="none" stroke="url(#g)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>' for x in (44, 84)))
S['icecream'] = svg(lg('c', '#f6c37b', '#c98b4a') + rg('s', '#ffd6e8', '#ff6fa8') + rg('k', '#ff6b6b', '#c4001f'),
    '<path d="M28 52L50 96 72 52Z" fill="url(#c)"/><path d="M34 60L62 80M40 54L68 70M66 60L42 84M58 54L34 72" stroke="#a86e33" stroke-width="2" opacity=".7"/>'
    '<path d="M24 54c0-16 11-28 26-28s26 12 26 28c-4 6-8 0-11 6-3 6-7-2-10 4-3-6-7 2-10-4-3-6-8 0-11-6-4 6-6 0-10 0Z" fill="url(#s)"/>'
    '<circle cx="50" cy="20" r="8" fill="url(#k)"/><path d="M50 12C52 6 56 4 60 4" stroke="#2e8b3c" stroke-width="2.5" fill="none"/>' + hi(38, 38, 5, 8))
S['shell'] = svg(lg('g', '#ffd9c4', '#ff8f8f'),
    '<path d="M50 88L20 74C8 50 18 20 50 12 82 20 92 50 80 74Z" fill="url(#g)"/>' +
    ''.join(f'<path d="M50 86L{x} {y}" stroke="#e86a6a" stroke-width="2.5" opacity=".7"/>' for x, y in [(18, 66), (24, 40), (36, 20), (50, 14), (64, 20), (76, 40), (82, 66)]) +
    '<path d="M40 86h20l-4 8h-12Z" fill="#f4a3a3"/>')
spr = ''.join(f'<rect x="{x}" y="{y}" width="8" height="3" rx="1.5" fill="{c}" transform="rotate({r} {x} {y})"/>' for x, y, c, r in [(28, 30, '#fff', 30), (60, 24, '#4fd1ff', -20), (72, 46, '#ffe14d', 60), (26, 60, '#2fd08a', -40), (44, 74, '#fff', 10), (68, 68, '#4fd1ff', 40), (40, 22, '#ffe14d', -60), (80, 34, '#2fd08a', 20)])
S['donut'] = svg(lg('d', '#f2b46d', '#c27a32') + lg('f', '#ffb3d1', '#ff5c97'),
    '<circle cx="50" cy="52" r="42" fill="url(#d)"/>'
    '<path d="M50 14c20 0 36 14 36 34 0 6-6 4-8 10-3 7-8 1-12 6-4 6-9 2-14 4-6 2-10-4-15-2-6 2-9-4-14-6-6-3-9 2-11-8C10 32 28 14 50 14Z" fill="url(#f)"/>'
    '<circle cx="50" cy="48" r="12" fill="#7a4a1c"/><circle cx="50" cy="48" r="10" fill="#1a0f05" opacity=".0"/>' + spr)
S['candy'] = svg(lg('g', '#7cf0ff', '#2a7bff'),
    '<path d="M30 50L8 34 12 50 8 66Z" fill="#ff5c97"/><path d="M70 50L92 34 88 50 92 66Z" fill="#ff5c97"/>'
    '<circle cx="50" cy="50" r="22" fill="url(#g)"/><path d="M36 38c10 4 18 16 28 24M34 54c8 2 14 8 18 14" stroke="#fff" stroke-width="5" fill="none" opacity=".75" stroke-linecap="round"/>')
S['wave'] = svg(lg('g', '#5fd0ff', '#0c5fc0'),
    '<path d="M4 92C10 60 30 30 58 24c22-4 38 10 36 28-2 14-16 20-26 12 10-2 14-12 8-20-8-8-24-4-32 10-10 18-6 30-2 38Z" fill="url(#g)"/>'
    '<path d="M68 64c10-2 14-12 8-20-6-6-18-4-24 4 8-2 14 0 16 16Z" fill="#fff" opacity=".9"/>'
    '<path d="M4 92h92v6H4Z" fill="#0c5fc0"/><path d="M20 70c6-10 14-16 22-18" stroke="#fff" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/>')
S['fire'] = svg(lg('o', '#ffb000', '#ff2d00', 0, 0, 0, 1) + lg('i', '#fff6a8', '#ffb000'),
    '<path d="M50 96C24 96 12 78 16 58c4-18 18-24 18-42 12 8 18 20 16 32 6-4 8-12 8-20 18 14 26 32 24 48-2 16-14 20-32 20Z" fill="url(#o)"/>'
    '<path d="M50 94c-12 0-18-8-16-18 2-10 10-12 12-22 8 6 6 14 4 18 6-2 8-8 8-12 8 8 10 16 8 22-2 8-8 12-16 12Z" fill="url(#i)"/>')
S['surf'] = svg(lg('b', '#ffe14d', '#ff7a1a', 0, 0, 1, 0),
    '<ellipse cx="50" cy="82" rx="44" ry="7" fill="url(#b)" transform="rotate(-8 50 82)"/><path d="M14 86l72-12" stroke="#e2366b" stroke-width="2"/>'
    '<circle cx="54" cy="18" r="8" fill="#c98b4a"/><path d="M52 10c4-4 10-2 10 4" fill="#3a2410"/>'
    '<path d="M54 26L50 52" stroke="#2fd08a" stroke-width="10" stroke-linecap="round"/>'
    '<path d="M52 32L32 26M54 32L76 40" stroke="#c98b4a" stroke-width="6" stroke-linecap="round"/>'
    '<path d="M50 50L38 64 40 78M50 50L62 62 64 76" stroke="#1d5fc0" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
def balloon(c1, c2, id, cx=50, cy=40, rx=26, ry=32, string=True):
    return (f'<path d="M{cx} {cy+ry}c-4 10 6 16 0 26" stroke="#ddd" stroke-width="1.6" fill="none"/>' if string else '') + \
        f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="url(#{id})"/><path d="M{cx-4} {cy+ry+5}h8l-4-6Z" fill="{c2}"/>' + hi(cx - rx * 0.4, cy - ry * 0.35, rx * 0.18, ry * 0.3)
S['balloon-r'] = svg(rg('a', '#ff8fa6', '#d6103c'), balloon('#ff8fa6', '#d6103c', 'a'))
S['balloon-b'] = svg(rg('a', '#8fd6ff', '#1d6fe0'), balloon('#8fd6ff', '#1d6fe0', 'a'))
S['balloon-y'] = svg(rg('a', '#fff3a0', '#ffb000'), balloon('#fff3a0', '#ffb000', 'a'))
S['balloons'] = svg(rg('a', '#ff8fa6', '#d6103c') + rg('b', '#8fd6ff', '#1d6fe0') + rg('c', '#fff3a0', '#ffb000'),
    '<path d="M28 52L50 96M72 50L50 96M50 44L50 96" stroke="#ddd" stroke-width="1.5"/>' +
    balloon('', '#1d6fe0', 'b', 28, 32, 18, 22, False) + balloon('', '#ffb000', 'c', 72, 30, 18, 22, False) + balloon('', '#d6103c', 'a', 50, 26, 20, 24, False))
S['giftbox'] = svg(lg('b', '#ff5c8a', '#c2124a') + lg('t', '#ff7aa0', '#e2366b') + lg('r', '#fff27a', '#ffb000'),
    '<rect x="16" y="46" width="68" height="48" rx="4" fill="url(#b)"/><rect x="10" y="34" width="80" height="16" rx="4" fill="url(#t)"/>'
    '<rect x="44" y="34" width="12" height="60" fill="url(#r)"/>'
    '<path d="M50 34C40 16 22 18 26 28c3 8 16 8 24 6ZM50 34c10-18 28-16 24-6-3 8-16 8-24 6Z" fill="url(#r)" stroke="#e09200" stroke-width="1.5"/>'
    '<circle cx="50" cy="33" r="5" fill="#ffb000"/>')
cc = lambda c: svg('', f'<rect x="38" y="20" width="24" height="60" rx="5" fill="{c}" transform="rotate(20 50 50)"/>')
S['confetti-a'] = cc('#ff4d6d'); S['confetti-b'] = cc('#ffe14d'); S['confetti-c'] = cc('#4fd1ff'); S['confetti-d'] = cc('#2fd08a')
S['teddy'] = svg(rg('f', '#e0a76a', '#9a5f2a') + rg('m', '#fbe3c4', '#e7b98a'),
    '<circle cx="24" cy="20" r="12" fill="url(#f)"/><circle cx="76" cy="20" r="12" fill="url(#f)"/><circle cx="24" cy="20" r="6" fill="#f1c99c"/><circle cx="76" cy="20" r="6" fill="#f1c99c"/>'
    '<ellipse cx="50" cy="78" rx="30" ry="22" fill="url(#f)"/><ellipse cx="50" cy="80" rx="16" ry="13" fill="url(#m)"/>'
    '<circle cx="50" cy="40" r="30" fill="url(#f)"/><ellipse cx="50" cy="50" rx="14" ry="11" fill="url(#m)"/>'
    '<circle cx="38" cy="36" r="4" fill="#2b1a0c"/><circle cx="62" cy="36" r="4" fill="#2b1a0c"/><circle cx="39.5" cy="34.5" r="1.3" fill="#fff"/><circle cx="63.5" cy="34.5" r="1.3" fill="#fff"/>'
    '<ellipse cx="50" cy="46" rx="5" ry="4" fill="#2b1a0c"/><path d="M50 50v4M44 56c4 3 8 3 12 0" stroke="#2b1a0c" stroke-width="2" fill="none" stroke-linecap="round"/>'
    '<path d="M38 64l12 6 12-6-2 10-10-4-10 4Z" fill="#ff4d6d"/>')
S['dolphin'] = svg(lg('b', '#8fb4ff', '#3b5bd6') + lg('u', '#e8f0ff', '#b9ccff'),
    '<path d="M8 52C20 34 46 26 70 32c10 2 18 8 22 14-6 0-10 2-14 4 2 8-2 18-12 22 2-6 0-12-4-14-16 6-36 6-50-6Z" fill="url(#b)"/>'
    '<path d="M14 54c14 8 32 8 48 2-12 10-34 12-48-2Z" fill="url(#u)"/>'
    '<path d="M44 30C46 18 54 12 62 12c-4 6-6 12-6 20Z" fill="#3b5bd6"/>'
    '<path d="M10 52L2 40c6 0 10 4 12 8M10 52L0 60c6 2 10 0 14-4" fill="#3b5bd6"/><circle cx="76" cy="40" r="2.8" fill="#10183a"/>')
S['rainbow'] = svg('', ''.join(f'<path d="M{8+i*6} 74a{42-i*6} {42-i*6} 0 0 1 {84-i*12} 0" fill="none" stroke="{c}" stroke-width="6.5"/>' for i, c in enumerate(['#ff4d6d', '#ff9f43', '#ffe14d', '#2fd08a', '#3d7bff', '#8a5cff'])) +
    '<g fill="#fff"><circle cx="14" cy="76" r="9"/><circle cx="26" cy="74" r="11"/><circle cx="20" cy="82" r="9"/><circle cx="86" cy="76" r="9"/><circle cx="74" cy="74" r="11"/><circle cx="80" cy="82" r="9"/></g>')
S['cloud'] = svg(lg('g', '#ffffff', '#dfe8f5'), '<path d="M22 72a16 16 0 0 1 4-31 22 22 0 0 1 42-6 16 16 0 0 1 12 30 12 12 0 0 1-6 7Z" fill="url(#g)"/>')
star = 'M50 6l12.6 27.6 30 3.4-22.4 20.4 6.2 29.6L50 72 23.6 87l6.2-29.6L7.4 37l30-3.4Z'
S['star'] = svg(lg('g', '#fff6a0', '#ffb000'), f'<path d="{star}" fill="url(#g)" stroke="#ff9f00" stroke-width="2" stroke-linejoin="round"/>' + hi(42, 36, 4, 8))
S['sparkle'] = svg(rg('g', '#ffffff', '#ffe14d', 0.5, 0.5), '<path d="M50 2C53 36 64 47 98 50 64 53 53 64 50 98 47 64 36 53 2 50 36 47 47 36 50 2Z" fill="url(#g)"/>')
S['crown'] = svg(lg('g', '#fff27a', '#e8a400'),
    '<path d="M10 34L28 54 50 18 72 54 90 34 82 82H18Z" fill="url(#g)" stroke="#c98200" stroke-width="2.5" stroke-linejoin="round"/>'
    '<rect x="16" y="78" width="68" height="12" rx="3" fill="#e8a400" stroke="#c98200" stroke-width="2"/>'
    '<circle cx="10" cy="32" r="5" fill="#ffe14d"/><circle cx="50" cy="16" r="6" fill="#ffe14d"/><circle cx="90" cy="32" r="5" fill="#ffe14d"/>'
    '<circle cx="50" cy="62" r="7" fill="#ff2d55"/><circle cx="30" cy="68" r="5" fill="#4fd1ff"/><circle cx="70" cy="68" r="5" fill="#2fd08a"/>' + hi(48, 60, 2, 3))
S['whale'] = svg(lg('b', '#5aa9ff', '#1d4fc0') + lg('u', '#dff0ff', '#a9d2ff'),
    '<g transform="translate(100 0) scale(-1 1)">' '<path d="M6 58C6 34 30 24 54 26c18 2 30 12 34 24 2 6 0 10 6 6l4 8c-6 6-14 6-18 2-10 16-34 22-56 16C14 78 6 70 6 58Z" fill="url(#b)"/>'
    '<path d="M10 64c10 12 34 16 54 10 8-2 14-6 18-10-14 6-34 8-52 6-10-1-16-4-20-6Z" fill="url(#u)"/>'
    '<path d="M86 50l12-14c-2 8 0 12 2 16Z" fill="#1d4fc0"/><circle cx="24" cy="50" r="3" fill="#0a1a44"/>'
    '<path d="M40 24c-2-8-6-12-12-14M40 24c0-8 2-14 8-18M40 24c4-6 10-8 16-8" stroke="#8fd6ff" stroke-width="3.5" fill="none" stroke-linecap="round"/></g>')
S['bubble'] = svg(rg('g', 'rgba(255,255,255,.15)', 'rgba(120,200,255,.55)', 0.5, 0.5), '<circle cx="50" cy="50" r="40" fill="url(#g)" stroke="#bfe8ff" stroke-width="3"/>' + hi(36, 34, 7, 12))
S['splash'] = svg(lg('g', '#bfefff', '#2aa7e8'), ''.join(f'<path d="M{x} {y-12}c0 0-8 10-8 15a8 8 0 0 0 16 0c0-5-8-15-8-15Z" fill="url(#g)" transform="rotate({r} {x} {y})"/>' for x, y, r in [(50, 30, 0), (24, 48, -40), (76, 48, 40), (36, 72, -20), (66, 74, 20)]))
S['diamond'] = svg(lg('a', '#e8fbff', '#4fd1ff') + lg('b', '#7fe3ff', '#1793d6') + lg('c', '#b8f1ff', '#2fb5ef'),
    '<path d="M20 34L34 16H66L80 34 50 88Z" fill="url(#b)"/><path d="M20 34H80L50 88Z" fill="url(#c)"/>'
    '<path d="M34 16L42 34 50 16 58 34 66 16" fill="url(#a)"/><path d="M42 34L50 88 58 34Z" fill="url(#a)" opacity=".7"/>'
    '<path d="M20 34L34 16H66L80 34 50 88Z" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="round" opacity=".8"/>')
S['rocket'] = svg(lg('b', '#ffffff', '#c9d3e6', 0, 0, 1, 0) + lg('f', '#fff27a', '#ff4d00'),
    '<g transform="rotate(45 50 50)"><path d="M42 74c-2 10 4 20 8 24 4-4 10-14 8-24Z" fill="url(#f)"/>'
    '<path d="M50 4C36 16 34 40 36 74h28c2-34 0-58-14-70Z" fill="url(#b)"/><path d="M50 4C44 10 40 16 39 22h22C60 16 56 10 50 4Z" fill="#ff2d55"/>'
    '<path d="M36 52L22 70l14 2ZM64 52L78 70l-14 2Z" fill="#ff2d55"/><circle cx="50" cy="40" r="8" fill="#4fd1ff" stroke="#3a4a6b" stroke-width="3"/>' + hi(47, 37, 2, 3) + '</g>')
S['smoke'] = svg(rg('g', '#ffffff', '#b8c0cc', 0.4, 0.4), '<circle cx="40" cy="56" r="24" fill="url(#g)"/><circle cx="62" cy="46" r="20" fill="url(#g)"/><circle cx="56" cy="66" r="18" fill="url(#g)"/>')
S['tsunami'] = svg(lg('g', '#8fe4ff', '#1d4fc0'), '<path d="M50 50m-4 0a4 4 0 1 1 8 0 10 10 0 0 1-18 0 16 16 0 0 1 30 0 22 22 0 0 1-42 0 28 28 0 0 1 54 0 34 34 0 0 1-66 0 40 40 0 0 1 78 0" fill="none" stroke="url(#g)" stroke-width="7" stroke-linecap="round"/>')
mane = ' '.join(f'{50+46*__import__("math").cos(a*0.3926991):.1f},{52+46*__import__("math").sin(a*0.3926991):.1f} {50+30*__import__("math").cos((a+0.5)*0.3926991):.1f},{52+30*__import__("math").sin((a+0.5)*0.3926991):.1f}' for a in range(16))
S['lion'] = svg(rg('m', '#ffb347', '#c85a00', 0.5, 0.5) + rg('f', '#ffe08a', '#f0a830'),
    f'<polygon points="{mane}" fill="url(#m)"/><circle cx="50" cy="52" r="34" fill="#d9771a"/>'
    '<circle cx="28" cy="28" r="8" fill="#f0a830"/><circle cx="72" cy="28" r="8" fill="#f0a830"/>'
    '<circle cx="50" cy="54" r="28" fill="url(#f)"/><ellipse cx="50" cy="66" rx="14" ry="10" fill="#fff3d0"/>'
    '<circle cx="39" cy="48" r="4" fill="#2b1a0c"/><circle cx="61" cy="48" r="4" fill="#2b1a0c"/><circle cx="40.3" cy="46.6" r="1.3" fill="#fff"/><circle cx="62.3" cy="46.6" r="1.3" fill="#fff"/>'
    '<path d="M44 58h12l-6 6Z" fill="#7a3a12"/><path d="M50 64v4M42 70c4 4 12 4 16 0" stroke="#7a3a12" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
    '<path d="M33 40l10 3M67 40l-10 3" stroke="#a5520e" stroke-width="2.5" stroke-linecap="round"/>')
tower = lambda x, w, top, c: f'<rect x="{x}" y="{top}" width="{w}" height="{94-top}" fill="{c}"/>' + ''.join(f'<rect x="{x+i*w/3+1}" y="{top-5}" width="{w/3-2}" height="6" fill="{c}"/>' for i in range(3) if i != 1)
S['castle'] = svg(lg('w', '#b9aaff', '#6a5ae0') + lg('r', '#ff7aa0', '#c2124a'),
    '<rect x="22" y="50" width="56" height="44" fill="url(#w)"/>' + tower(10, 18, 36, '#8a7dff') + tower(72, 18, 36, '#8a7dff') + tower(40, 20, 24, '#9d90ff') +
    '<path d="M8 36L19 12 30 36ZM70 36L81 12 92 36ZM38 24L50 2 62 24Z" fill="url(#r)"/>'
    '<path d="M50 2V-2" stroke="#fff"/><path d="M19 12V2l10 4-10 4ZM81 12V2l10 4-10 4Z" fill="#ffe14d"/>'
    '<path d="M42 94V76a8 8 0 0 1 16 0v18Z" fill="#3a2a8a"/><rect x="46" y="34" width="8" height="10" rx="4" fill="#ffe14d"/><rect x="15" y="50" width="6" height="9" rx="3" fill="#ffe14d"/><rect x="79" y="50" width="6" height="9" rx="3" fill="#ffe14d"/>')
S['spark'] = svg('', ''.join(f'<path d="M50 50L{50+44*__import__("math").cos(a*0.785):.1f} {50+44*__import__("math").sin(a*0.785):.1f}" stroke="{c}" stroke-width="6" stroke-linecap="round"/>' for a, c in zip(range(8), ['#ffe14d', '#ff4d6d', '#4fd1ff', '#ffe14d', '#2fd08a', '#ff9f43', '#ff7ad9', '#ffffff'])) + '<circle cx="50" cy="50" r="7" fill="#fff"/>')
S['dragon'] = svg(lg('b', '#6dff9e', '#159a52', 0, 0, 0, 1) + lg('w', '#c8ffd9', '#2fd08a'),
    '<path d="M60 40C70 18 92 16 96 26 86 24 78 30 72 42Z" fill="url(#w)" opacity=".9"/>'
    '<path d="M30 40C40 52 52 34 62 46s18 24 34 18" fill="none" stroke="url(#b)" stroke-width="16" stroke-linecap="round"/>'
    '<path d="M96 64l4-10-10 4Z" fill="#159a52"/>' +
    ''.join(f'<path d="M{x} {y}l4-9 4 9Z" fill="#ffb000"/>' for x, y in [(40, 40), (52, 36), (64, 38), (76, 50), (86, 56)]) +
    '<path d="M6 40C8 30 18 24 30 28c6 2 8 8 6 14-2 8-12 12-22 10-4-1-8-4-8-12Z" fill="url(#b)"/>'
    '<path d="M6 42c4 4 10 4 14 2" stroke="#0b5a2e" stroke-width="2" fill="none"/>'
    '<path d="M24 28L30 12 32 28M30 30L42 18 38 32" fill="#ffe14d"/><circle cx="20" cy="34" r="3" fill="#ffe14d"/><circle cx="20" cy="34" r="1.4" fill="#000"/>'
    '<path d="M8 36l-2-4" stroke="#0b5a2e" stroke-width="2" stroke-linecap="round"/>')
S['planet'] = svg(rg('p', '#ffd59a', '#e0661a') + lg('r', '#fff0c8', '#c98b4a', 0, 0, 1, 0),
    '<ellipse cx="50" cy="52" rx="46" ry="12" fill="none" stroke="url(#r)" stroke-width="5" transform="rotate(-18 50 52)"/>'
    '<circle cx="50" cy="50" r="28" fill="url(#p)"/><path d="M24 44c16 4 36 4 52-2M23 56c18 4 36 4 54-2" stroke="#c4541a" stroke-width="3" fill="none" opacity=".55"/>'
    '<path d="M6 60c10 8 50 4 88-22" fill="none" stroke="url(#r)" stroke-width="5" transform="rotate(-6 50 50)"/>' + hi(40, 38, 5, 8))
S['moon'] = svg(rg('g', '#fffbe0', '#ffd84d', 0.4, 0.4), '<path d="M64 8a42 42 0 1 0 28 66A34 34 0 0 1 64 8Z" fill="url(#g)"/><circle cx="40" cy="44" r="5" fill="#e6b800" opacity=".4"/><circle cx="52" cy="68" r="4" fill="#e6b800" opacity=".4"/>')
S['comet'] = svg(lg('t', 'rgba(255,255,255,0)', '#bfe8ff', 0, 1, 1, 0) + rg('h', '#ffffff', '#4fd1ff', 0.5, 0.5), '<path d="M4 96L70 22l10 10Z" fill="url(#t)"/><circle cx="76" cy="26" r="14" fill="url(#h)"/>')
S['earth'] = svg(rg('o', '#6fd0ff', '#1a5fc8'), '<circle cx="50" cy="50" r="40" fill="url(#o)"/><path d="M26 30c10-6 20 0 18 10s-14 6-16 16-10 2-12-6 2-16 10-20ZM58 24c10 0 18 8 14 14s-12 0-14 6 8 14 0 22-14-4-10-14-2-28 10-28Z" fill="#3ccf73"/>' + hi(36, 30, 6, 10))
import math
arms = ''.join(f'<path d="{" ".join(("M" if i == 0 else "L") + f"{50+ (3+i*1.6)*math.cos(i*0.32+k*math.pi):.1f} {50+(3+i*1.6)*math.sin(i*0.32+k*math.pi)*0.8:.1f}" for i in range(26))}" fill="none" stroke="url(#a)" stroke-width="{6}" stroke-linecap="round" opacity=".9"/>' for k in (0, 1))
dots = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fff"/>' for x, y, r in [(14, 20, 1.6), (86, 16, 1.2), (80, 84, 1.8), (18, 80, 1.2), (60, 12, 1), (92, 52, 1.4), (8, 50, 1), (40, 90, 1.3)])
S['universe'] = svg(rg('s', '#3a1f8a', '#05021a', 0.5, 0.5) + lg('a', '#ff9ee8', '#6c9bff', 0, 0, 1, 1) + rg('c', '#ffffff', 'rgba(255,200,255,0)', 0.5, 0.5),
    '<circle cx="50" cy="50" r="48" fill="url(#s)"/>' + arms + '<circle cx="50" cy="50" r="12" fill="url(#c)"/>' + dots)

for k, v in S.items():
    io.open(OUT + k + '.svg', 'w', encoding='utf-8', newline='').write(v)
print(len(S), 'files')
