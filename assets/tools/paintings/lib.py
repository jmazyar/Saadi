import math,random
INK="#3b2016";GOLD="#d9a93a"
defs=[]
def f(v):return f"{v:.1f}"
def cr(p,closed=False,t=.5):
    n=len(p);g=(lambda i:p[i%n]) if closed else (lambda i:p[max(0,min(n-1,i))])
    d=f"M{f(p[0][0])} {f(p[0][1])}"
    for i in range(n if closed else n-1):
        a,b,c,e=g(i-1),g(i),g(i+1),g(i+2);k=t/3*2/1.0*.5*1
        d+=f"C{f(b[0]+(c[0]-a[0])/6)} {f(b[1]+(c[1]-a[1])/6)} {f(c[0]-(e[0]-b[0])/6)} {f(c[1]-(e[1]-b[1])/6)} {f(c[0])} {f(c[1])}"
    return d+("Z" if closed else "")
def P(d,fill="none",s=INK,w=1.5,o=1,x=""):
    w=w*.72 if s==INK else w # the fine brush line of the old masters
    return f'<path d="{d}" fill="{fill}" stroke="{s}" stroke-width="{w:.2f}" opacity="{o}" stroke-linejoin="round" stroke-linecap="round" {x}/>'
def C(x,y,r,fill,s="none",w=0,x_=""):return f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="{fill}" stroke="{s}" stroke-width="{w}" {x_}/>'
def rect(x,y,w,h,fill,s="none",sw=0,ex=""):return f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" fill="{fill}" stroke="{s}" stroke-width="{sw}" {ex}/>'
def flower(x,y,r,c,c2="#f4d35e",n=5,a=0):
    o=""
    for i in range(n):
        t=a+i*2*math.pi/n;o+=C(x+math.cos(t)*r*.62,y+math.sin(t)*r*.62,r*.48,c,INK,.5)
    return o+C(x,y,r*.32,c2,INK,.4)
def vine(x0,y0,x1,y1,amp,col,pitch=120,leaf=None,fl=("#d8432f","#f3efe2","#e58aa0"),sw=2):
    L=math.hypot(x1-x0,y1-y0);ux,uy=(x1-x0)/L,(y1-y0)/L;nx,ny=-uy,ux;k=max(1,round(L/pitch));pt=L/k;leaf=leaf or col;o=""
    def T(a,b):return(x0+ux*a+nx*b,y0+uy*a+ny*b)
    o+=P(cr([T(i*pt/8,math.sin(i/8*math.pi)*amp*.62) for i in range(8*k+1)]),"none",col,sw)
    for i in range(k):
        s=1 if i%2==0 else -1;cx,cy=(i+.5)*pt,-s*amp*.18
        sp=[]
        for t in range(17):
            a=-math.pi/2*s+ s*t*.5;r=amp*.78*(1-t/19);sp.append(T(cx+math.cos(a)*r*1.05,cy+math.sin(a)*r))
        o+=P(cr(sp),"none",col,sw*.8)
        for t in range(1,15,3):
            a,b=sp[t],sp[t+1];q=math.atan2(b[1]-a[1],b[0]-a[0])+.8*s;l=amp*.32
            o+=P(f"M{f(a[0])} {f(a[1])}q{f(math.cos(q-.6)*l*.6)} {f(math.sin(q-.6)*l*.6)} {f(math.cos(q)*l)} {f(math.sin(q)*l)}q{f(-math.cos(q-.6)*l*.6)} {f(-math.sin(q-.6)*l*.6)} {f(-math.cos(q)*l)} {f(-math.sin(q)*l)}",leaf,"none",0)
        c=T(cx,cy);col2=fl[i%len(fl)]
        for n,r,cc in((8,amp*.34,col2),(8,amp*.2,"#f6dc8b")):
            for j in range(n):o+=C(c[0]+math.cos(j*math.pi*2/n)*r*.7,c[1]+math.sin(j*math.pi*2/n)*r*.7,r*.36,cc,"#2a1a30",.4)
        o+=C(c[0],c[1],amp*.08,"#c4382f")
    b="".join([P(cr([T(i*pt/8,-math.sin(i/8*math.pi)*amp*.62) for i in range(8*k+1)]),"none",col,sw*.55,.75)])
    for i in range(k*2):
        a=(i+.5)*pt/2;s=1 if (i//2)%2 else -1
        for q in(-1,1):
            X,Y=T(a+q*pt*.13,s*amp*.72);b+=P(f"M{f(X)} {f(Y)}q{f(ux*8+nx*6)} {f(uy*8+ny*6)} {f(ux*16*q)} {f(uy*16*q)}q{f(-ux*8*q-nx*5)} {f(-uy*8*q-ny*5)} {f(-ux*16*q)} {f(-uy*16*q)}Z",leaf,"none",0,.9)
        X,Y=T(a,s*amp*.72);b+=flower(X,Y,amp*.12,fl[(i+1)%len(fl)],"#f6dc8b")
    return b+o
def svg(w,h,body,faded=True):
    n='<filter id="pigment" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix values=".86 .10 .04 0 .012  .05 .88 .05 0 .004  .06 .13 .74 0 0  0 0 0 1 0"/></filter>' if faded else "" # earth and mineral colours, a little faded
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}"><defs>{n}{"".join(defs)}</defs>'+(f'<g filter="url(#pigment)">{body}</g>' if faded else body)+'</svg>'


