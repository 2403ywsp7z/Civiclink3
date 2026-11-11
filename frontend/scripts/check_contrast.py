"""WCAG 2.1 contrast check for the design tokens in src/index.css.

Usage: python frontend/scripts/check_contrast.py frontend/src/index.css
Text pairs need 4.5:1 (AA); focus ring and input borders need 3:1.
"""
import re, sys
css = open(sys.argv[1], encoding="utf-8").read()
def block(sel):
    m = re.search(re.escape(sel) + r"\s*\{(.*?)\n  \}", css, re.S)
    return dict((k, tuple(map(int, v.split()))) for k, v in re.findall(r"--c-([a-z-]+):\s*([\d ]+);", m.group(1)))
def lum(c):
    def ch(v):
        v /= 255
        return v/12.92 if v <= 0.03928 else ((v+0.055)/1.055)**2.4
    r,g,b = c; return 0.2126*ch(r)+0.7152*ch(g)+0.0722*ch(b)
def ratio(a,b):
    la,lb = sorted([lum(a),lum(b)], reverse=True); return (la+0.05)/(lb+0.05)
def blend(fg, bg, a): return tuple(round(f*a+b*(1-a)) for f,b in zip(fg,bg))
PAIRS = [
 ("fg","page",4.5),("fg","card",4.5),("fg-secondary","card",4.5),("fg-muted","page",4.5),("fg-muted","card",4.5),("fg-muted","card-muted",4.5),
 ("fg","sidebar",4.5),("fg-muted","sidebar",4.5),
 ("primary-fg","primary",4.5),("primary-fg","primary-hover",4.5),("primary","card",4.5),("link","card",4.5),("link","page",4.5),
 ("success","card",4.5),("warning","card",4.5),("danger","card",4.5),("info","card",4.5),
 ("primary-fg","success",4.5),("primary-fg","warning",4.5),("primary-fg","danger",4.5),("primary-fg","info",4.5),
 ("focus","page",3.0),("focus","card",3.0),("line-strong","field",3.0),
]
TINTS = [(c,a) for c in ("danger","success","warning","info","primary") for a in (0.10,0.15)]
for theme, sel in (("dark","html.dark"),("light","html.light")):
    t = block(sel); fails=0
    print(f"\n{theme}:")
    for a,b,need in PAIRS:
        r = ratio(t[a],t[b]); ok = r>=need; fails += not ok
        print(f"  {'OK ' if ok else 'FAIL'} {a:13} on {b:13} {r:5.2f} (need {need})")
    for c,al in TINTS:
        bg = blend(t[c], t["card"], al)
        for fg in (c,"fg"):
            r = ratio(t[fg],bg); ok=r>=4.5; fails += not ok
            print(f"  {'OK ' if ok else 'FAIL'} {fg:13} on {c}/{int(al*100)} tint {r:5.2f} (need 4.5)")
    print(f"  -> {fails} failing")
