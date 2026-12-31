"""Compile the original HERDORA Grove display face. Requires fontTools."""
from collections import defaultdict
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

# One hex mask per row, stored top to bottom from the baseline up.
# Heights are 10 units on capitals, 7 on lowercase. Descenders extend 3.
letters = """
A 3c 7e e7 c3 c3 ff ff c3 c3 c3
B fe ff c3 c3 fe ff c3 c3 ff fe
C 3e 7f e3 c0 c0 c0 c0 e3 7f 3e
D fc fe c7 c3 c3 c3 c3 c7 fe fc
E 7f 7f 60 60 7e 7e 60 60 7f 7f
F 7f 7f 60 60 7e 7e 60 60 60 60
G 3e 7f e3 c0 c0 cf cf e3 7f 3e
H c3 c3 c3 c3 ff ff c3 c3 c3 c3
I 3f 3f c c c c c c 3f 3f
J 1f 1f 3 3 3 3 3 c3 ff 7e
K c3 c7 ce dc f8 fc ce c7 c3 c3
L 60 60 60 60 60 60 60 60 7f 7f
M 303 387 3cf 3ff 37b 333 303 303 303 303
N c3 e3 f3 fb fb df df cf c7 c3
O 3c 7e e7 c3 c3 c3 c3 e7 7e 3c
P fe ff c3 c3 ff fe c0 c0 c0 c0
Q 3c 7e e7 c3 c3 c3 db ee 7f 3b
R fe ff c3 c3 ff fe dc ce c7 c3
S 7e ff c3 c0 fe 7f 03 c3 ff 7e
T ff ff 18 18 18 18 18 18 18 18
U c3 c3 c3 c3 c3 c3 c3 e7 7e 3c
V c3 c3 c3 c3 66 66 66 3c 3c 18
W 303 303 303 303 333 37b 3ff 3cf 387 303
X c3 c3 66 3c 18 3c 7e 66 c3 c3
Y c3 c3 66 66 3c 18 18 18 18 18
Z ff ff 07 0e 1c 38 70 e0 ff ff
a 3e 3f 03 3f 63 7f 3b
b 60 60 60 6e 7f 63 63 63 7f 7e
c 1f 3f 60 60 60 3f 1f
d 03 03 03 3b 7f 63 63 63 7f 3f
e 3e 7f 63 7f 60 7e 3e
f 0f 1f 18 3f 3f 18 18 18 18 18
g 00 00 00 3f 7f 63 63 63 7f 3f 03 7f 3e
h 60 60 60 6e 7f 73 63 63 63 63
i 3 3 0 3 3 3 3 3 3 3
j 3 3 0 3 3 3 3 3 3 3 3 1f 1e
k 60 60 60 63 66 6c 78 7c 6e 67
l c c c c c c c c f 7
m 3b6 3ff 333 333 333 333 333
n 6e 7f 73 63 63 63 63
o 3e 7f 63 63 63 7f 3e
p 0 0 0 7e 7f 63 63 63 7f 7e 60 60 60
q 0 0 0 3f 7f 63 63 63 7f 3f 03 03 03
r 37 3f 38 30 30 30 30
s 3f 7f 60 3e 03 7f 7e
t 18 18 3f 3f 18 18 18 1f 0f
u 63 63 63 63 67 7f 3b
v 63 63 63 36 36 1c 08
w 333 333 333 333 333 3ff 1ce
x 63 77 3e 1c 3e 77 63
y 0 0 0 63 63 63 63 63 7f 3f 03 7f 3e
z 7f 7f 0e 1c 38 7f 7f
0 3c 7e e7 c3 cb d3 c3 e7 7e 3c
1 0c 1c 3c 0c 0c 0c 0c 0c 3f 3f
2 7e ff c3 03 0f 3e 78 e0 ff ff
3 7e ff c3 03 1e 1f 03 c3 ff 7e
4 0e 1e 36 66 c6 c6 ff ff 06 06
5 ff ff c0 fe ff 03 03 c3 ff 7e
6 3e 7e e0 c0 fe ff c3 c3 ff 7e
7 ff ff 03 06 0c 18 30 30 30 30
8 7e ff c3 c3 7e ff c3 c3 ff 7e
9 7e ff c3 c3 ff 7f 03 07 7e 7c
. 3 3
, 0 0 0 0 0 0 0 0 3 3 3 6 0
! 3 3 3 3 3 3 3 0 3 3
? 7e ff c3 07 0e 1c 18 00 18 18
: 3 3 0 0 0 3 3
- 1f 1f 0 0 0
+ 0c 0c 3f 3f 0c 0c 00
/ 03 03 06 06 0c 0c 18 18 30 30
& 38 7c 6c 78 38 7b ef c6 ff 7b
' 3 3 6 0 0 0 0 0 0 0
$ 18 7f ff d8 fc 7e 1b ff fe 18
% c3 c7 0e 1c 38 70 e3 c3
( 3 7 6 c c c c 6 7 3
) c e 6 3 3 3 3 6 e c
"""
builder = FontBuilder(1300,isTTF=True)
cmap={}
glyphs={}
metrics={}
def add(name, rows):
    pen=TTGlyphPen(None)
    w=max(3,max(rows).bit_length()) if not any(rows) else max(rows).bit_length()
    top=min(10,len(rows))
    # Trace the outside edges of each region. A single contour avoids
    # antialiasing seams between rows at fractional font sizes.
    boundary = set()
    for i, row in enumerate(rows):
        y=top-i-1
        for x in range(w):
            if not row & (1 << (w-x-1)):
                continue
            points=[(x,y),(x,y+1),(x+1,y+1),(x+1,y),(x,y)]
            for a,b in zip(points, points[1:]):
                if (b,a) in boundary:
                    boundary.remove((b,a))
                else:
                    boundary.add((a,b))
    edges=defaultdict(set)
    for a,b in sorted(boundary):
        edges[a].add(b)
    while edges:
        start=min(edges)
        points=[start]
        pos=start
        while True:
            choices=edges[pos]
            if len(choices)>1 and len(points)>1:
                dx,dy=pos[0]-points[-2][0],pos[1]-points[-2][1]
                target=(pos[0]+dy,pos[1]-dx)
                nxt=target if target in choices else min(choices)
            else:
                nxt=min(choices)
            choices.remove(nxt)
            if not choices:
                del edges[pos]
            if nxt==start:
                break
            points.append(nxt)
            pos=nxt
        contour=[]
        for k,(x,y) in enumerate(points):
            prev=points[k-1]
            after=points[(k+1)%len(points)]
            if prev[0]!=after[0] and prev[1]!=after[1]:
                contour.append((x*100+60,y*100))
        pen.moveTo(contour[0])
        for point in contour[1:]:
            pen.lineTo(point)
        pen.closePath()
    glyphs[name]=pen.glyph()
    metrics[name]=(w*100+120,60 if any(rows) else 0)
add('.notdef',[63,33,33,33,33,33,33,33,33,63])
add('space',[0])
cmap[32]='space'
for line in letters.strip().splitlines():
    char,*masks=line.split()
    name='uni%04X'%ord(char)
    add(name,[int(r,16) for r in masks])
    cmap[ord(char)]=name
for char,alias in [('’',"'"),('‘',"'"),('‑','-'),(' ',' ')]:
    cmap[ord(char)]=cmap[ord(alias)]
builder.setupGlyphOrder(list(glyphs))
builder.setupCharacterMap(cmap)
builder.setupGlyf(glyphs)
builder.setupHorizontalMetrics(metrics)
builder.setupHorizontalHeader(ascent=1000,descent=-300,lineGap=0)
builder.setupNameTable(dict(familyName='Herdora Grove',styleName='Regular',uniqueFontIdentifier='HERDORA-Grove-1',fullName='Herdora Grove',psName='HerdoraGrove',version='Version 1.0'))
builder.setupOS2(sTypoAscender=1000,sTypoDescender=-300,usWinAscent=1000,usWinDescent=300,sCapHeight=1000,sxHeight=700,fsType=0)
builder.setupPost()
builder.font.flavor='woff'
builder.save(Path(__file__).resolve().parents[1]/'public'/'grove.woff')
for text in ['HERDORA','Every animal.', 'Every detail.', 'Herd health,', 'in one place.', 'Herd Intelligence','Get started', 'Try the demo']:
    print(text,round(sum(metrics[cmap[ord(char)]][0] for char in text)/1300,3))

