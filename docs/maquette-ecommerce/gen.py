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
<p style="margin: 0; font-size: 13px; color: {MUTED}">Ma boutique · mercredi 2 décembre · montants en MAD (devise choisie)</p>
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

# ---------- Accueil
vals=[23480,22860,30675,29605,28985,28365,27745,27125,16605,15985,15365,14745,14125,13205,12585]
pts=" ".join(f"{10+i*23},{round(110-v/35000*100,1)}" for i,v in enumerate(vals))
chart=f'''<svg role="img" aria-label="Courbe de trésorerie du 2 au 16 décembre : de 23 480 ce matin à 12 585 au plus bas le 16 décembre" width="342" height="126" viewBox="0 0 342 126" style="display: block">
<line x1="10" y1="110" x2="332" y2="110" stroke="{BORDER}" stroke-width="1"></line>
<polyline points="{pts}" fill="none" stroke="{PRIMARY}" stroke-width="2.5" stroke-linejoin="round"></polyline>
<circle cx="10" cy="{round(110-23480/35000*100,1)}" r="4" fill="{PRIMARY}"></circle>
<circle cx="332" cy="{round(110-12585/35000*100,1)}" r="5" fill="{ACCENT}" stroke="{FG}" stroke-width="1.5"></circle>
<text x="10" y="124" font-size="11" fill="{MUTED}" font-family="DM Sans, sans-serif">2 déc</text>
<text x="300" y="124" font-size="11" fill="{MUTED}" font-family="DM Sans, sans-serif">16 déc</text>
</svg>'''

home = "\n".join([
card("Mon argent ce matin", f'''<div>
<span style="{NUM}; font-size: 40px; font-weight: 500; color: {FG}">{m(23480)}</span>
<p style="margin: 2px 0 0; font-size: 13px; color: {MUTED}">En banque {m(21930)} · en espèces {m(1550)}</p>
</div>
{grid2([stat("Chez les livreurs", m(12020), f"à recevoir · {m(14085)} encaissés, moins {m(2065)} de frais retenus", tone=FG),
        stat("En cours de livraison", "34 colis", f"{m(8960)} si tout est livré · ≈ {m(6990)} à votre taux de 78 %")])}
{note("Seul le premier montant est de l'argent disponible. Les deux autres ne sont jamais ajoutés au solde : ils deviennent de l'argent seulement quand le livreur reverse.")}''',
     sub="L'argent réellement disponible, séparé de celui qui est encore en route."),
card("Hier, mardi 1er décembre", grid2([stat("Commandes reçues","15"), stat("Colis livrés","9", f"{m(2051)} encaissés par les livreurs"), stat("Retours","2", "colis refusés"), stat("Publicité", m(640), "dépensés")])),
card("À faire en priorité", "\n".join([
  action("1","Livreur B : reversement en retard de 5 jours", f"{m(3585)} attendus le 27 novembre pour 18 colis livrés.", "Relancer le livreur", DANGER),
  action("2","Sac tressé : chaque vente vous coûte 9", "La pub coûte 158 par commande livrée, alors que le produit ne peut pas en supporter plus de 149.", "Voir le produit", DANGER),
  action("3","Coffret cadeau : rupture dans ≈ 12 jours", f"11 en stock. Un réassort de 40 coffrets coûterait {m(7600)}.", "Préparer un réassort", WARN),
  action("4","20 commandes confirmées pas encore expédiées", "Chaque jour d'attente augmente le risque de refus à la livraison.", "Voir les commandes", PRIMARY),
])),
card("Ce que la boutique gagne · 30 derniers jours", "\n".join([
  row("Ventes livrées et payées", m(58802), bold=True, sub="238 commandes livrées (pas les commandes passées)", line=False),
  row("Marchandise vendue", m(20474,"−")),
  row("Livraison et retours", m(11730,"−"), sub="y compris les colis refusés"),
  row("Publicité", m(18800,"−")),
  row("Marge sur produits", m(7798), bold=True),
  row("Charges fixes", m(2150,"−"), sub="abonnement boutique, téléphone, emballages"),
  row("Résultat estimé avant prélèvements", m(5648), tone=SUCCESS, bold=True, sub="impôts et cotisations non configurés"),
])),
card("Ma trésorerie · 14 prochains jours", f'''{chart}
<div style="display: flex; justify-content: space-between; gap: 12px">
<div><span style="font-size: 12px; color: {MUTED}">Ce matin</span><br><span style="{NUM}; font-size: 20px">{m(23480)}</span></div>
<div style="text-align: right"><span style="font-size: 12px; color: {MUTED}">Point le plus bas · 16 déc</span><br><span style="{NUM}; font-size: 20px">{m(12585)}</span></div>
</div>
{row("4 déc · Livreur A reverse", m(8435,"+"), tone=SUCCESS)}
{row("5 déc · Abonnement boutique", m(450,"−"))}
{row("10 déc · Réassort sérum (fournisseur)", m(9900,"−"))}
{row("15 déc · Téléphone et internet", m(300,"−"))}
{row("Chaque jour · Budget pub", m(620,"−"))}
{note("Scénario prudent : sans nouvelles ventes, et sans le reversement en retard du Livreur B.")}'''),
])

# ---------- Commandes
funnel = [("Commandes reçues",420,100,""),("Confirmées par téléphone",360,86,"86 %"),("Expédiées",340,81,""),("Livrées et payées",238,57,"57 %")]
fun=[]
for label,n,pct,tag in funnel:
    fun.append(f'''<div style="display: flex; flex-direction: column; gap: 4px">
<div style="display: flex; justify-content: space-between; font-size: 14px"><span>{label}</span><span style="{NUM}; font-size: 16px">{n}</span></div>
<div style="height: 10px; background: {BG}; border-radius: 999px"><div style="height: 10px; width: {pct}%; background: {PRIMARY}; border-radius: 999px"></div></div>
</div>''')
def livreur(name, amount, fees, colis, period, due, status, late):
    b = badge(status, "#FFFFFF" if late else PRIMARY, DANGER if late else "#DCEBE8")
    btn = button("Relancer", primary=True) if late else ""
    return f'''<div style="border-top: 1px solid {BORDER}; padding-top: 12px; display: flex; flex-direction: column; gap: 8px">
<div style="display: flex; justify-content: space-between; align-items: center"><span style="font-size: 15px; font-weight: 700">{name}</span>{b}</div>
{row("Encaissé auprès des clients", m(amount), sub=f"{colis} colis livrés {period}", line=False)}
{row("Frais de livraison retenus", m(fees,"−"))}
{row("Reversement attendu", m(amount-fees), bold=True, sub=due)}
{btn}
</div>'''
cmd = "\n".join([
card("Le parcours de mes commandes · 30 derniers jours", "\n".join(fun) + "\n" + grid2([stat("Encore en route","34","colis"),stat("Retournées","68","colis refusés"),stat("Annulées avant envoi","60","injoignables ou annulées"),stat("En préparation","20","confirmées, pas expédiées")]) + "\n" +
     note("Taux de livraison : 238 livrées sur 306 colis arrivés au bout = 78 %. Sur 100 commandes reçues, 57 deviennent de l'argent."),
     sub="Une commande n'est une vente qu'une fois livrée et payée."),
card("Argent chez les livreurs", livreur("Livreur A", 9870, 1435, 41, "du 24 au 30 nov.", "prévu jeudi 4 décembre", "À venir", False) + "\n" + livreur("Livreur B", 4215, 630, 18, "du 17 au 21 nov.", "prévu le 27 novembre", "En retard de 5 jours", True) + "\n" +
     note("Cet argent est à vous, mais il n'est pas encore sur votre compte : il n'entre dans votre solde que le jour du reversement."),
     sub=f"Total à recevoir : {m(12020)}"),
card("Ce que coûtent les retours · 30 derniers jours", "\n".join([
  row("Colis retournés", "68", line=False),
  row("Livraison aller payée pour rien", m(2380,"−"), sub="68 × 35"),
  row("Frais de retour", m(1020,"−"), sub="68 × 15"),
  row("Coût total des retours", m(3400,"−"), bold=True, tone=DANGER),
  note("Produit le plus retourné : Sac tressé, 26 retours sur 78 envois (33 %). La marchandise retournée est remise en stock."),
])),
])

# ---------- Produits
def prod(name, price, liv, ret, pct, cogs, ship, pub, reste, total, flag=None):
    tone = DANGER if reste < 0 else SUCCESS
    b = badge(flag[0], flag[1], flag[2]) if flag else ""
    return card(f"{name}", f'''<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px"><span style="font-size: 13px; color: {MUTED}">Prix {price} · {liv} livrées · {ret} retours ({pct} %)</span>{b}</div>
<div style="font-size: 12px; font-weight: 700; color: {MUTED}; text-transform: uppercase; letter-spacing: 0.04em">Pour une commande livrée</div>
{row("Prix de vente", m(price), line=False)}
{row("Marchandise", m(cogs,"−"))}
{row("Livraison et retours", m(ship,"−"))}
{row("Publicité", m(pub,"−"))}
{row("Il vous reste", m(reste, "−" if reste<0 else ""), tone=tone, bold=True)}
{row("Sur 30 jours", m(total, "−" if total<0 else ""), tone=tone, sub=f"{liv} commandes livrées")}''')
prods = "\n".join([
  note("Ce que rapporte vraiment chaque produit, une fois payés la marchandise, la livraison (y compris celle des colis refusés) et la publicité. Arrondi à l'unité."),
  prod("Sac tressé",349,52,26,33,140,60,158,-9,-452,("Perd de l'argent","#FFFFFF",DANGER)),
  prod("Coffret cadeau",449,28,12,30,190,56,111,92,2572,("Le plus rentable par vente",PRIMARY,"#DCEBE8")),
  prod("Sérum éclat",199,110,22,17,55,45,56,43,4690,("Rapporte le plus au total",PRIMARY,"#DCEBE8")),
  prod("Bougie parfumée",129,48,8,14,38,43,27,21,988),
  card("Total des produits", row("Marge sur produits · 30 jours", m(7798), bold=True, tone=SUCCESS, line=False) + note("Les charges fixes ne sont pas réparties par produit : elles sont déduites sur l'accueil.")),
])

# ---------- Pub
def pubrow(name, spent, cost, cap):
    over = cost > cap
    width = min(100, round(cost / 210 * 100))
    capx = round(cap / 210 * 100)
    tone = DANGER if over else PRIMARY
    msg = f"Dépasse le plafond de {cost-cap} par vente" if over else f"Marge de sécurité : {cap-cost} par vente"
    return f'''<div style="border-top: 1px solid {BORDER}; padding-top: 12px; display: flex; flex-direction: column; gap: 6px">
<div style="display: flex; justify-content: space-between; font-size: 14px"><span style="font-weight: 700">{name}</span><span style="{NUM}">{m(spent)} dépensés</span></div>
<div style="position: relative; height: 12px; background: {BG}; border-radius: 999px"><div style="height: 12px; width: {width}%; background: {tone}; border-radius: 999px"></div><div style="position: absolute; top: -3px; left: {capx}%; width: 2px; height: 18px; background: {FG}"></div></div>
<div style="display: flex; justify-content: space-between; font-size: 12.5px; color: {MUTED}"><span>Coût par livrée : <strong style="color: {tone}">{cost}</strong> · plafond {cap}</span></div>
<span style="font-size: 12.5px; font-weight: 600; color: {tone}">{msg}</span>
</div>'''
pub = "\n".join([
card("Publicité · 30 derniers jours", grid2([stat("Dépensé", m(18800), "hier : 640"), stat("Ventes livrées", m(58802), "238 commandes")]) + "\n" +
  f'''<div style="background: #DCEBE8; border-radius: 12px; padding: 12px">
<span style="font-size: 13px; color: {FG}">Pour 1 MAD de pub, vous avez encaissé</span><br><span style="{NUM}; font-size: 26px; color: {PRIMARY}">3,13 MAD</span><span style="font-size: 13px; color: {FG}"> de ventes livrées</span>
</div>''' + "\n" + grid2([stat("Coût par commande reçue","45","ce que montre la plateforme"), stat("Coût par commande livrée","79","ce qui compte vraiment", tone=DANGER)]) + "\n" +
  note("Les plateformes comptent les commandes passées. Boussole compte les commandes livrées et payées : environ 4 sur 10 n'aboutissent pas.")),
card("Jusqu'où pouvez-vous payer la pub ?", "\n".join([
  pubrow("Sac tressé",8200,158,149),
  pubrow("Coffret cadeau",3100,111,203),
  pubrow("Sérum éclat",6200,56,99),
  pubrow("Bougie parfumée",1300,27,48),
  note("Plafond = prix − marchandise − livraison et retours. Au-delà, chaque vente fait perdre de l'argent. Le trait noir marque le plafond."),
]), sub="Coût de pub par commande livrée, comparé au plafond de chaque produit."),
card("Budget prévu", row("Budget pub par jour", m(620), line=False) + row("Sur les 14 prochains jours", m(8680,"−"), sub="déjà compté dans la trésorerie de l'accueil")),
])

# ---------- Stock
def stock(name, qty, val, days, sub, flag=None):
    b = badge(flag[0], flag[1], flag[2]) if flag else ""
    return f'''<div style="border-top: 1px solid {BORDER}; padding-top: 12px; display: flex; flex-direction: column; gap: 6px">
<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px"><span style="font-size: 15px; font-weight: 700">{name}</span>{b}</div>
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px">
<div><span style="font-size: 12px; color: {MUTED}">En stock</span><br><span style="{NUM}; font-size: 18px">{qty}</span></div>
<div><span style="font-size: 12px; color: {MUTED}">Valeur</span><br><span style="{NUM}; font-size: 18px">{m(val)}</span></div>
<div><span style="font-size: 12px; color: {MUTED}">Il reste</span><br><span style="{NUM}; font-size: 18px">≈ {days} j</span></div>
</div>
<span style="font-size: 13px; color: {MUTED}; line-height: 1.4">{sub}</span>
</div>'''
stk = "\n".join([
card("Argent immobilisé dans le stock", f'''<div><span style="{NUM}; font-size: 36px">{m(23470)}</span>
<p style="margin: 2px 0 0; font-size: 13px; color: {MUTED}">au prix d'achat · 290 articles</p></div>
{note("Ce n'est ni de l'argent disponible, ni un bénéfice : c'est de l'argent qui attend d'être vendu.")}'''),
card("Par produit", "\n".join([
  stock("Coffret cadeau",11,2090,12,"Rupture vers le 14 décembre au rythme actuel.",("Bientôt en rupture","#FFFFFF",DANGER)),
  stock("Sérum éclat",64,3520,17,f"Réassort de 180 déjà commandé : {m(9900)} à payer le 10 décembre."),
  stock("Sac tressé",95,13300,55,"Plus de la moitié de la valeur du stock, sur un produit qui perd de l'argent.",("Stock qui dort",WARN,"#F6E7C8")),
  stock("Bougie parfumée",120,4560,75,"Assez pour plus de deux mois."),
  note("« Il reste » : au rythme des commandes livrées des 30 derniers jours. Les retours sont remis en stock."),
])),
card("Simuler un réassort", f'''{row("40 coffrets cadeau × 190", m(7600,"−"), line=False)}
{row("Point le plus bas actuel · 16 déc", m(12585))}
{row("Point le plus bas avec ce réassort", m(4985), bold=True, tone=WARN)}
{note("Payé avant le 16 décembre, ce réassort reste possible sans découvert, même sans nouvelles ventes.")}
{button("Ajouter ce réassort aux prévisions", primary=True)}''', border=ACCENT),
])

files = [("Main.dc.html","Accueil e-commerce","Bonjour. Voici votre boutique ce matin.",home,2330),
         ("Commandes.dc.html","Commandes et livraisons","Commandes et livraisons",cmd,1640),
         ("Produits.dc.html","Marge par produit","Ce que rapporte chaque produit",prods,2140),
         ("Pub.dc.html","Publicité","Publicité",pub,1480),
         ("Stock.dc.html","Stock","Stock",stk,1420)]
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
