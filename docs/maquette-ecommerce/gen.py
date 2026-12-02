import json, os
ROOT = os.path.dirname(os.path.abspath(__file__)) + "/ecom/project"
BG="#F7F3EC"; CARD="#FFFDF9"; BORDER="#E0D8CB"; FG="#1F2A2E"; MUTED="#5E6564"; PRIMARY="#1F5F5B"; ACCENT="#E8A33D"; DANGER="#B5382A"; SUCCESS="#2A7049"; WARN="#875708"
NUM="font-family: 'Fraunces', Georgia, serif; font-variant-numeric: tabular-nums"
W=390

def card(title, body, sub=None, border=BORDER, bg=CARD):
    s = f'<p style="margin: 4px 0 0; font-size: 13px; color: {MUTED}">{sub}</p>' if sub else ''
    return f'''<section style="background: {bg}; border: 1px solid {border}; border-radius: 18px; padding: 18px; display: flex; flex-direction: column; gap: 14px">
<div><h2 style="margin: 0; font-size: 15px; font-weight: 700; color: {FG}">{title}</h2>{s}</div>
{body}
</section>'''

def row(label, value, tone=FG, bold=False, sub=None, line=True):
    w = "700" if bold else "500"
    bt = f"border-top: 1px solid {BORDER}; " if line else ""
    s = f'<span style="display: block; font-size: 12px; color: {MUTED}">{sub}</span>' if sub else ''
    return f'''<div style="{bt}padding-top: 9px; display: flex; justify-content: space-between; align-items: baseline; gap: 12px">
<span style="font-size: 14px; color: {FG}; font-weight: {w}">{label}{s}</span>
<span style="{NUM}; font-size: 16px; font-weight: {600 if bold else 500}; color: {tone}; white-space: nowrap">{value}</span>
</div>'''

def badge(text, color, bg):
    return f'<span style="display: inline-block; font-size: 12px; font-weight: 700; color: {color}; background: {bg}; border-radius: 999px; padding: 3px 9px">{text}</span>'

def button(text, primary=False):
    if primary:
        st = f"background: {PRIMARY}; color: #FFFFFF; border: 1px solid {PRIMARY}"
    else:
        st = f"background: {CARD}; color: {PRIMARY}; border: 1px solid {PRIMARY}"
    return f'<button type="button" style="{st}; min-height: 44px; border-radius: 12px; padding: 0 16px; font: 600 14px \'DM Sans\', sans-serif; align-self: flex-start">{text}</button>'

def note(text):
    return f'<p style="margin: 0; font-size: 12.5px; line-height: 1.45; color: {MUTED}">{text}</p>'

TABS=[("Accueil","Main.dc.html"),("Commandes","Commandes.dc.html"),("Produits","Produits.dc.html"),("Pub","Pub.dc.html"),("Stock","Stock.dc.html")]

def page(fname, title, heading, body, h):
    nav = []
    for label, href in TABS:
        on = href == fname
        st = f"color: {'#FFFFFF' if on else '#C9D3D0'}; font-weight: {700 if on else 500}; background: {'rgba(255,255,255,0.14)' if on else 'transparent'}"
        nav.append(f'<a href="{href}" style="{st}; flex: 1; min-height: 48px; display: flex; align-items: center; justify-content: center; border-radius: 12px; font-size: 12.5px; text-decoration: none">{label}</a>')
    navhtml = "\n".join(nav)
    props = json.dumps({"$preview": {"width": W, "height": h}})
    return f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&amp;family=Fraunces:opsz,wght@9..144,500;9..144,600&amp;display=swap" rel="stylesheet">
<style>
body{{margin:0}}
a{{color:{PRIMARY}}}a:hover{{color:#163F3C}}
</style>
</helmet>
<div style="width: {W}px; min-height: {h}px; box-sizing: border-box; display: flex; flex-direction: column; background: {BG}; font-family: 'DM Sans', system-ui, sans-serif; color: {FG}; overflow: hidden">
<div style="padding: 20px 16px 24px; flex: 1; display: flex; flex-direction: column; gap: 14px">
<header style="display: flex; flex-direction: column; gap: 6px">
<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px">
<span style="font-family: 'Fraunces', Georgia, serif; font-size: 22px; font-weight: 600; color: {PRIMARY}">Boussole <span style="font-family: 'DM Sans', sans-serif; font-size: 12px; font-weight: 700; color: {FG}; background: {ACCENT}; border-radius: 999px; padding: 3px 8px; vertical-align: middle">E-commerce</span></span>
<span style="font-size: 12px; font-weight: 600; color: {WARN}; background: #F6E7C8; border-radius: 999px; padding: 4px 9px">Exemple fictif</span>
</div>
<p style="margin: 0; font-size: 13px; color: {MUTED}">Mercredi 2 décembre · MAD</p>
<h1 style="margin: 6px 0 0; font-family: 'Fraunces', Georgia, serif; font-size: 26px; font-weight: 500; line-height: 1.15; color: {FG}">{heading}</h1>
</header>
{body}
</div>
<nav aria-label="Navigation" style="background: #14201F; padding: 10px 10px 14px; display: flex; gap: 4px">
{navhtml}
</nav>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{props}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''

def stat(label, value, sub=None, tone=FG):
    s = f'<span style="font-size: 12px; color: {MUTED}">{sub}</span>' if sub else ''
    return f'''<div style="background: {BG}; border-radius: 12px; padding: 10px 12px; display: flex; flex-direction: column; gap: 2px">
<span style="font-size: 12px; color: {MUTED}">{label}</span>
<span style="{NUM}; font-size: 22px; font-weight: 500; color: {tone}">{value}</span>{s}
</div>'''

def grid2(items):
    return '<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px">' + "\n".join(items) + '</div>'

def action(num, text, sub, btn, tone):
    return f'''<div style="border-top: 1px solid {BORDER}; padding-top: 12px; display: flex; gap: 12px">
<span style="{NUM}; font-size: 20px; color: {tone}; min-width: 18px">{num}</span>
<div style="display: flex; flex-direction: column; gap: 6px; flex: 1">
<span style="font-size: 14px; font-weight: 700">{text}</span>
<span style="font-size: 13px; color: {MUTED}; line-height: 1.4">{sub}</span>
{button(btn)}
</div>
</div>'''

N=" "
def m(x, sign=""):
    s = f"{abs(x):,}".replace(",", N)
    return f"{sign}{s}"


def info():
    return f'<button type="button" aria-label="Explication" style="width: 28px; height: 28px; border-radius: 999px; border: 1px solid {BORDER}; background: {CARD}; color: {MUTED}; font: 700 13px Georgia, serif; flex-shrink: 0">i</button>'
def scard(title, body, right=""):
    return f"""<section style="background: {CARD}; border: 1px solid {BORDER}; border-radius: 18px; padding: 16px; display: flex; flex-direction: column; gap: 12px">
<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px"><h2 style="margin: 0; font-size: 15px; font-weight: 700">{title}</h2>{right}</div>
{body}
</section>"""
def big(v, sub, tone=FG, size=36):
    return f'<div><span style="{NUM}; font-size: {size}px; font-weight: 500; color: {tone}">{v}</span><div style="font-size: 13px; color: {MUTED}">{sub}</div></div>'
def chip(label, v, tone=FG):
    return f'<div style="background: {BG}; border-radius: 12px; padding: 10px 12px"><div style="font-size: 12px; color: {MUTED}">{label}</div><div style="{NUM}; font-size: 20px; color: {tone}">{v}</div></div>'
def todo(text, tone):
    return f'<a href="#" style="border-top: 1px solid {BORDER}; min-height: 48px; display: flex; align-items: center; gap: 10px; text-decoration: none; color: {FG}"><span style="width: 10px; height: 10px; border-radius: 999px; background: {tone}; flex-shrink: 0"></span><span style="flex: 1; font-size: 14px; font-weight: 600">{text}</span><span aria-hidden="true" style="color: {MUTED}; font-size: 18px">›</span></a>'
def tag(text, color, bg):
    return f'<span style="font-size: 12px; font-weight: 700; color: {color}; background: {bg}; border-radius: 999px; padding: 4px 10px; white-space: nowrap">{text}</span>'
GOOD=(PRIMARY,"#DCEBE8"); BAD=("#FFFFFF",DANGER); MID=(WARN,"#F6E7C8")

# ---------- Accueil
vals=[23480,22860,30675,29605,28985,28365,27745,27125,16605,15985,15365,14745,14125,13205,12585]
pts=" ".join(f"{10+i*23},{round(100-v/35000*90,1)}" for i,v in enumerate(vals))
chart=f"""<svg role="img" aria-label="Trésorerie du 2 au 16 décembre, de 23 480 à 12 585" width="342" height="112" viewBox="0 0 342 112" style="display: block">
<line x1="10" y1="100" x2="332" y2="100" stroke="{BORDER}" stroke-width="1"></line>
<polyline points="{pts}" fill="none" stroke="{PRIMARY}" stroke-width="2.5" stroke-linejoin="round"></polyline>
<circle cx="332" cy="{round(100-12585/35000*90,1)}" r="5" fill="{ACCENT}" stroke="{FG}" stroke-width="1.5"></circle>
<text x="10" y="111" font-size="11" fill="{MUTED}" font-family="DM Sans, sans-serif">Auj.</text>
<text x="300" y="111" font-size="11" fill="{MUTED}" font-family="DM Sans, sans-serif">16 déc</text>
</svg>"""
home="\n".join([
scard("Mon argent", big(m(23480),"en banque et en caisse") + grid2([chip("Chez les livreurs", m(12020)), chip("En route","34 colis")]), info()),
scard("Hier", grid2([chip("Commandes","15"), chip("Livrées","9"), chip("Retours","2", DANGER), chip("Pub", m(640))])),
scard("À faire", "\n".join([todo("Relancer Livreur B · 5 j de retard", DANGER), todo("Couper la pub Sac · Meta", DANGER), todo("Commander des coffrets", WARN), todo("Expédier 20 commandes", PRIMARY)])),
scard("Gagné · 30 jours", big(m(5648),"avant impôts et cotisations", SUCCESS) + "\n" + row("Ventes livrées", m(58802), line=False) + row("Marchandise", m(20474,"−")) + row("Livraison et retours", m(11730,"−")) + row("Pub", m(18800,"−")) + row("Charges fixes", m(2150,"−")), info()),
scard("Trésorerie · 14 jours", chart + grid2([chip("Aujourd'hui", m(23480)), chip("Plus bas · 16 déc", m(12585), WARN)]), info()),
])

# ---------- Commandes
def bar(label, n, pct):
    return f"""<div style="display: flex; flex-direction: column; gap: 4px"><div style="display: flex; justify-content: space-between; font-size: 14px"><span>{label}</span><span style="{NUM}; font-size: 16px">{n}</span></div><div style="height: 10px; background: {BG}; border-radius: 999px"><div style="height: 10px; width: {pct}%; background: {PRIMARY}; border-radius: 999px"></div></div></div>"""
def liv(name, v, due, t):
    return f'<div style="border-top: 1px solid {BORDER}; padding-top: 10px; display: flex; justify-content: space-between; align-items: center; gap: 8px"><div><div style="font-size: 14px; font-weight: 700">{name}</div><div style="font-size: 12px; color: {MUTED}">{due}</div></div><div style="text-align: right; display: flex; flex-direction: column; align-items: flex-end; gap: 4px"><span style="{NUM}; font-size: 18px">{m(v)}</span>{tag(*t)}</div></div>'
cmd="\n".join([
scard("Commandes · 30 jours", "\n".join([bar("Reçues",420,100), bar("Confirmées",360,86), bar("Expédiées",340,81), bar("Livrées et payées",238,57)]) + grid2([chip("Taux de livraison","78 %"), chip("Retours","68", DANGER)]), info()),
scard("Chez les livreurs", big(m(12020),"à recevoir, frais déduits", size=30) + liv("Livreur A",8435,"prévu jeudi 4 déc",("À venir",)+GOOD) + liv("Livreur B",3585,"prévu le 27 nov",("5 j de retard",)+BAD) + button("Relancer Livreur B", True), info()),
scard("Retours · 30 jours", grid2([chip("Coût des retours", m(3400), DANGER), chip("Le plus retourné","Sac · 33 %")]), info()),
])

# ---------- Produits
def prod(name, price, reste, total, flag):
    tone = DANGER if reste < 0 else SUCCESS
    return f"""<div style="border-top: 1px solid {BORDER}; padding-top: 12px; display: flex; flex-direction: column; gap: 6px">
<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px"><span style="font-size: 15px; font-weight: 700">{name}</span>{tag(*flag) if flag else ""}</div>
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px">
<div><div style="font-size: 12px; color: {MUTED}">Prix</div><div style="{NUM}; font-size: 18px">{price}</div></div>
<div><div style="font-size: 12px; color: {MUTED}">Reste / vente</div><div style="{NUM}; font-size: 18px; color: {tone}">{m(reste, "−" if reste<0 else "")}</div></div>
<div><div style="font-size: 12px; color: {MUTED}">30 jours</div><div style="{NUM}; font-size: 18px; color: {tone}">{m(total, "−" if total<0 else "")}</div></div>
</div></div>"""
def detail(name):
    return scard(f"Détail · {name}", "\n".join([row("Prix", m(349), line=False), row("Marchandise", m(140,"−")), row("Livraison et retours", m(60,"−")), row("Pub", m(158,"−")), row("Reste par vente", m(9,"−"), tone=DANGER, bold=True)]))
prods="\n".join([
scard("Mes produits · 30 jours", big(m(7798),"de marge sur les produits", SUCCESS, 30) + "\n".join([prod("Sac tressé",349,-9,-452,("Perd de l'argent",)+BAD), prod("Coffret cadeau",449,92,2572,("Top par vente",)+GOOD), prod("Sérum éclat",199,43,4690,("Top total",)+GOOD), prod("Bougie parfumée",129,21,988,None)]), info()),
detail("Sac tressé"),
])

# ---------- Pub
weeks=[("S1",88),("S2",82),("S3",77),("S4",70)]
wk="".join(f'<div style="display: flex; flex-direction: column; align-items: center; gap: 4px; flex: 1"><span style="{NUM}; font-size: 14px">{v}</span><div style="width: 34px; height: {v}px; background: {PRIMARY}; border-radius: 8px 8px 0 0"></div><span style="font-size: 12px; color: {MUTED}">{w}</span></div>' for w,v in weeks)
def plat(name, spent, cpl):
    return f'<div style="border-top: 1px solid {BORDER}; padding-top: 10px; display: flex; justify-content: space-between; align-items: center"><span style="font-size: 14px; font-weight: 700">{name}</span><span style="font-size: 13px; color: {MUTED}"><span style="{NUM}; font-size: 16px; color: {FG}">{m(spent)}</span> · {cpl} / livrée</span></div>'
def camp(name, plat_, spent, liv_, cpl, cap, verdict):
    pct=min(100, round(cpl/210*100)); capx=round(cap/210*100); over=cpl>cap
    return f"""<div style="border-top: 1px solid {BORDER}; padding-top: 12px; display: flex; flex-direction: column; gap: 6px">
<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px"><div><div style="font-size: 14px; font-weight: 700">{name}</div><div style="font-size: 12px; color: {MUTED}">{plat_} · {m(spent)} · {liv_} livrées</div></div>{tag(*verdict)}</div>
<div style="position: relative; height: 10px; background: {BG}; border-radius: 999px"><div style="height: 10px; width: {pct}%; background: {DANGER if over else PRIMARY}; border-radius: 999px"></div><div style="position: absolute; top: -4px; left: {capx}%; width: 2px; height: 18px; background: {FG}"></div></div>
<div style="font-size: 12px; color: {MUTED}">{cpl} par livrée · limite {cap}</div>
</div>"""
UP=("Augmenter",)+GOOD; KEEP=("Garder",FG,"#ECE5D8"); WATCH=("Surveiller",)+MID; CUT=("Couper",)+BAD
pub="\n".join([
scard("Pub · 30 jours", grid2([chip("Dépensé", m(18800)), chip("Coût par livrée","79", WARN), chip("Rapporte","× 3,13"), chip("Hier", m(640))]), info()),
scard("Coût par livrée · par semaine", f'<div style="display: flex; align-items: flex-end; gap: 8px; height: 124px">{wk}</div>', tag("−20 %", *GOOD)),
scard("Par plateforme", plat("Meta (Facebook, Instagram)",14400,76) + plat("TikTok",4400,92)),
scard("Mes campagnes", "\n".join([
  camp("Sac · vidéo","Meta",5600,32,175,149,CUT),
  camp("Sac · TikTok","TikTok",2600,20,130,149,WATCH),
  camp("Sérum · avis clients","Meta",4400,82,54,99,UP),
  camp("Coffret · fêtes","Meta",3100,28,111,203,UP),
  camp("Sérum · TikTok","TikTok",1800,28,64,99,KEEP),
  camp("Bougie · carrousel","Meta",1300,48,27,48,KEEP),
]), info()),
scard("Paiement des pubs", row("Facturé en", "USD", line=False) + row("Taux utilisé", "le vôtre") + row("Frais de carte", "à saisir"), info()),
])

# ---------- Stock
def stk(name, qty, val, days, flag):
    return f"""<div style="border-top: 1px solid {BORDER}; padding-top: 12px; display: flex; flex-direction: column; gap: 6px">
<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px"><span style="font-size: 15px; font-weight: 700">{name}</span>{tag(*flag) if flag else ""}</div>
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px">
<div><div style="font-size: 12px; color: {MUTED}">En stock</div><div style="{NUM}; font-size: 18px">{qty}</div></div>
<div><div style="font-size: 12px; color: {MUTED}">Valeur</div><div style="{NUM}; font-size: 18px">{m(val)}</div></div>
<div><div style="font-size: 12px; color: {MUTED}">Reste</div><div style="{NUM}; font-size: 18px">≈ {days} j</div></div>
</div></div>"""
stock_="\n".join([
scard("Stock", big(m(23470),"immobilisés · 290 articles") + "\n".join([stk("Coffret cadeau",11,2090,12,("Rupture ≈ 14 déc",)+BAD), stk("Sérum éclat",64,3520,17,("Réassort commandé",)+GOOD), stk("Sac tressé",95,13300,55,("Stock qui dort",)+MID), stk("Bougie parfumée",120,4560,75,None)]), info()),
scard("Simuler un réassort", row("40 coffrets", m(7600,"−"), line=False) + row("Plus bas après achat", m(4985), tone=WARN, bold=True) + button("Ajouter aux prévisions", True)),
])
files = [("Main.dc.html","Accueil e-commerce","Ce matin",home,1560),
         ("Commandes.dc.html","Commandes et livraisons","Commandes",cmd,1180),
         ("Produits.dc.html","Marge par produit","Produits",prods,1060),
         ("Pub.dc.html","Publicité","Publicité",pub,1900),
         ("Stock.dc.html","Stock","Stock",stock_,980)]
boards={}; order=[]
x=0
for f,t,hd,b,h in files:
    open(f"{ROOT}/{f}","w").write(page(f,t,hd,b,h))
    boards[f]={"x":x,"y":0,"w":W,"h":h,"title":t,"is_interactive":True}
    order.append(f); x+=W+80
canvas={"v":3,"createdOnFiles":{"v":1,"at":"2026-12-02T22:30:00Z"},"title":"Boussole E-commerce – maquette","launch":{"view":"canvas"},"pages":[],"boards":boards,"order":order,
 "notes":{"titre":{"x":0,"y":-300,"text":"Boussole E-commerce · maquette (exemple fictif)","kind":"title1","maxW":x-80}},"designSystems":[]}
json.dump(canvas, open(f"{ROOT}/canvas.json","w"), ensure_ascii=False, indent=1)
print(boards)
