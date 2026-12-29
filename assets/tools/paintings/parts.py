"""parts.py: the gilded page round a picture, its thin rules, the panel with the verse, and the band.

The parts were first drawn for the app Shahnameh (https://github.com/jmazyar/Shahnameh).
"""
import math, os, random
import lib
from lib import *

OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),"out","")
FX,FY,FW,FH=132,112,806,1204
PAGE=[97] # where the picture begins, from the left
def verse_panel(name):
    """two lines of the story in the painting, on paper flecked with gold"""
    at_=PANEL.get(name,"tl")
    if not at_:return ""
    import json,pathlib,re
    s=next((s for s in json.loads((pathlib.Path(__file__).resolve().parents[3]/"web/data/index.json").read_text())["stories"] if s["id"]==name),None)
    v=next((v for v in s["verse"] if isinstance(v,list) and len(v)>1),None) if s else None
    if not v:return ""
    v=[re.sub("[\\u064b-\\u0652«»\\u0670]","",t).replace("\\u200c","\\u200c") for t in v[:2]];w=max(200,min(330,60+max(map(len,v))*8.6));h=112
    x,y={"tl":(0,0),"tr":(FW-w,0),"bl":(0,FH-h),"br":(FW-w,FH-h)}[at_] if isinstance(at_,str) else (at_[0]*FW-w/2,at_[1]*FH);x+=PAGE[0];y+=FY;r=random.Random(len(v[0]))
    o=rect(x,y,w,h,"#efe0bd")+"".join(C(r.uniform(x+4,x+w-4),r.uniform(y+4,y+h-4),r.uniform(.5,1.6),"#d8ad3c") for _ in range(90))
    for k,c,z in((0,INK,.8),(-3,"#d8ad3c",4),(-5.6,INK,.6),(-8,"#b8412f",1)):o+=rect(x-k,y-k,w+2*k,h+2*k,"none",c,z)
    return o+"".join(f'<text x="{f(x+w/2)}" y="{f(y+q)}" font-family="Panel" font-size="{min(21,(w-34)/max(map(len,v))/.42):.1f}" word-spacing="5" text-anchor="middle" direction="rtl" fill="#1c1410">{t}</text>' for q,t in zip((42,86),v))
PANEL={} # where the verse stands on each picture; pages.py fills it in from the recipe
def save(n,w,h,b,faded=True):
    open(OUT+n+".svg","w").write(svg(w,h,b,faded));defs.clear()
def extras():
    save("band",1400,56,rect(0,0,1400,56,"#1a3277")+vine(0,28,1400,28,22,GOLD,70,"#e6c36a",("#c4382f","#f3efe2","#e58aa0","#6fb0c9")),False)
