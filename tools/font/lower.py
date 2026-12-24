# Makes Homura Chancery from Black Chancery (public domain). Run it in this folder: needs fonttools and brotli.
import unicodedata
from fontTools.ttLib import TTFont
DROP=42
f=TTFont('BLKCHCRY.TTF'); g=f['glyf']; cm=f.getBestCmap()
names={n for u,n in cm.items() if unicodedata.category(chr(u))=='Ll' or chr(u).isdigit()}
caps={n for u,n in cm.items() if unicodedata.category(chr(u))=='Lu'}
print('shared with capitals:',names&caps)
for n in names-caps:
    G=g[n]
    if G.numberOfContours>0:
        G.coordinates.translate((0,-DROP)); G.recalcBounds(g)
for n in g.keys(): g[n].removeHinting() if hasattr(g[n],'removeHinting') else None
for t in ('fpgm','prep','cvt ','hdmx'):
    if t in f: del f[t]
del f['kern'] # its header is damaged, so every browser ignores it
for r in f['name'].names:
    if r.nameID in (1,3,4,16): r.string='Homura Chancery'
    if r.nameID==6: r.string='HomuraChancery'
f['name'].setName('Black Chancery by Doug Miles and Earl Allen (public domain), with the lowercase lowered to the foot of the capitals.',10,3,1,0x409)
f.save('homura-chancery.ttf'); f.flavor='woff2'; f.save('../../public/fonts/chancery.woff2'); print('lowered',len(names-caps),'glyphs')
