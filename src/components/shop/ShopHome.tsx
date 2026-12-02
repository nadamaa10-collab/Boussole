import { addDays, adSpendLines, carrierBalances, cashPosition, forecast, formatDateFr, inTransit, orderFunnel, profitability, SHOP_CATEGORIES, shopActions, shopToBase } from "@/lib/finance";
import type { Demo } from "@/components/demo/store";
import { TODAY } from "@/components/demo/store";
import { Row } from "@/components/demo/ui";
import { BigNumber, Block, Chip, Chips, LinkRow, useFmt0 } from "./common";

export function Sparkline({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return null;
  const w = 320;
  const h = 90;
  const lo = Math.min(0, ...values);
  const hi = Math.max(...values, 1);
  const y = (v: number) => h - 6 - ((v - lo) / (hi - lo || 1)) * (h - 12);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${y(v)}`).join(" ");
  const minI = values.indexOf(Math.min(...values));
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${w} ${h}`} className="h-24 w-full" preserveAspectRatio="none">
      {lo < 0 && <line x1="0" x2={w} y1={y(0)} y2={y(0)} stroke="rgb(var(--danger))" strokeDasharray="4 4" strokeWidth="1" />}
      <polyline points={pts} fill="none" stroke="rgb(var(--primary))" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={(minI / (values.length - 1)) * w} cy={y(values[minI]!)} r="4" fill="rgb(var(--accent))" />
    </svg>
  );
}

export function ShopHome({ demo, goTo, onAdd }: { demo: Demo; goTo: (tab: string) => void; onAdd: (mode?: string) => void }) {
  const { data } = demo;
  const shop = data.shop!;
  const fmt = useFmt0(demo);
  const pos = cashPosition(data, TODAY);
  const owed = carrierBalances(shop, TODAY).reduce((s, b) => s + (shopToBase(data, b.expected, TODAY) ?? 0), 0);
  const transit = inTransit(shop);
  const y = addDays(TODAY, -1);
  const yFun = orderFunnel(shop, y, y);
  const yDelivered = shop.orders.filter((o) => o.status === "livree" && o.deliveredDate === y).length;
  const yReturned = shop.orders.filter((o) => o.status === "retournee" && o.returnedDate === y).length;
  const yAds = adSpendLines(data, y, y).lines.reduce((s, l) => s + l.amount, 0);
  const actions = shopActions(data, TODAY).slice(0, 5);
  const from = addDays(TODAY, -29);
  const p = profitability(data, from, TODAY);
  const cat = (c: string) => p.chargesByCategory[c] ?? 0;
  const other = p.charges - cat(SHOP_CATEGORIES.goods) - cat(SHOP_CATEGORIES.delivery) - cat(SHOP_CATEGORIES.ads);
  const result = p.resultAfterLevies ?? p.resultBeforeLevies;
  const f = forecast(data, { today: TODAY, days: 14 });
  const empty = shop.products.length === 0 || shop.carriers.length === 0;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {empty && (
        <Block title="Pour bien démarrer" className="border-primary/30 bg-primary/5 lg:col-span-2">
          <ol className="grid gap-2 sm:grid-cols-3">
            {[
              { n: 1, t: "Vos produits", d: "Prix de vente, prix d'achat, stock.", a: () => goTo("produits"), done: shop.products.length > 0 },
              { n: 2, t: "Vos livreurs", d: "Leurs frais et leur délai de reversement.", a: () => goTo("commandes"), done: shop.carriers.length > 0 },
              { n: 3, t: "Vos commandes", d: "Une ligne par commande reçue.", a: () => onAdd("commande"), done: shop.orders.length > 0 },
            ].map((x) => (
              <li key={x.n}>
                <button onClick={x.a} className="h-full w-full rounded-xl bg-card p-3 text-left hover:ring-2 hover:ring-primary/30">
                  <span className="font-num text-2xl text-accent">{x.done ? "✓" : x.n}</span>
                  <span className="block font-semibold">{x.t}</span>
                  <span className="text-sm text-muted-foreground">{x.d}</span>
                </button>
              </li>
            ))}
          </ol>
        </Block>
      )}

      <Block
        title="Mon argent"
        help="Le premier montant est l'argent réellement sur vos comptes. L'argent encaissé par les livreurs n'y entre que le jour où ils vous le reversent, frais déduits. Les colis en route ne sont pas encore de l'argent."
      >
        <div data-tour="cash" className="space-y-3">
          <BigNumber value={pos.total === null ? "Taux manquant" : fmt(pos.total)} sub="sur vos comptes" tone={pos.total !== null && pos.total < 0 ? "danger" : undefined} />
          <Chips>
            <Chip label="Chez les livreurs" value={fmt(owed)} sub="frais déduits" />
            <Chip label="En route" value={`${transit.count} colis`} sub={transit.count ? fmt(shopToBase(data, transit.value, TODAY) ?? 0) : undefined} />
          </Chips>
        </div>
      </Block>

      <Block title="Hier" help={`Le ${formatDateFr(y)}.`}>
        <Chips>
          <Chip label="Commandes" value={yFun.received} />
          <Chip label="Livrées" value={yDelivered} />
          <Chip label="Retours" value={yReturned} tone={yReturned ? "danger" : undefined} />
          <Chip label="Pub" value={fmt(yAds)} />
        </Chips>
      </Block>

      <Block title="À faire">
        <div data-tour="priorities">
          {actions.length ? (
            actions.map((a, i) => <LinkRow key={i} dot={a.severity === 1 ? "danger" : a.severity === 2 ? "warning" : "info"} title={a.title} detail={a.detail} onClick={() => goTo(a.tab)} />)
          ) : (
            <p className="text-sm text-muted-foreground">Rien d'urgent ce matin.</p>
          )}
        </div>
      </Block>

      <Block
        title="Gagné · 30 jours"
        help="Ventes livrées et payées (pas les commandes passées), moins la marchandise vendue, la livraison (y compris celle des colis refusés), la pub et vos autres charges. L'achat de stock n'est pas une charge : la marchandise compte quand elle est livrée."
      >
        <BigNumber value={fmt(result)} sub={p.levies ? "après impôts et cotisations" : "avant impôts et cotisations"} tone={result < 0 ? "danger" : "success"} />
        <div className="mt-3">
          <Row label="Ventes livrées" value={fmt(p.revenue)} />
          <Row label="Marchandise" value={`− ${fmt(cat(SHOP_CATEGORIES.goods))}`} />
          <Row label="Livraison et retours" value={`− ${fmt(cat(SHOP_CATEGORIES.delivery))}`} />
          <Row label="Pub" value={`− ${fmt(cat(SHOP_CATEGORIES.ads))}`} />
          <Row label="Autres charges" value={`− ${fmt(other)}`} />
        </div>
      </Block>

      <Block
        title="Trésorerie · 14 jours"
        help="Votre argent jour par jour : reversements attendus des livreurs (frais déduits), pubs, achats de stock et charges prévues. Les nouvelles ventes ne sont pas comptées."
        action={<button onClick={() => goTo("tresorerie")} className="text-sm font-semibold text-primary">Détail</button>}
      >
        {f.available ? (
          <>
            <Sparkline values={f.points.map((x) => x.balance)} label={`Trésorerie sur 14 jours, de ${fmt(f.start)} à ${fmt(f.end)}`} />
            <Chips>
              <Chip label="Aujourd'hui" value={fmt(f.start)} />
              <Chip label={`Plus bas · ${formatDateFr(f.min!.date).replace(/ \d{4}$/, "")}`} value={fmt(f.min!.balance)} tone={f.min!.balance < 0 ? "danger" : undefined} />
            </Chips>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{f.reason}</p>
        )}
      </Block>
    </div>
  );
}
