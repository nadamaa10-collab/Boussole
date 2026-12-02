/**
 * Mode e-commerce : commandes payées à la livraison, livreurs, produits, publicité et stock.
 *
 * Règles :
 *  - une commande n'est une vente (chiffre d'affaires) qu'une fois LIVRÉE ET PAYÉE ;
 *  - l'argent encaissé par un livreur n'entre en trésorerie qu'au REVERSEMENT, frais déduits ;
 *  - un colis refusé coûte quand même la livraison (aller + retour) ;
 *  - la marchandise est une charge quand elle est livrée, pas quand elle est achetée ;
 *  - la valeur du stock n'est ni de la trésorerie ni un bénéfice.
 */
import { addDays, diffDays, maxDate, overlapDays, type ISODate } from "./dates";
import { convert } from "./fx";
import { economicQuote } from "./invoices";
import { roundMoney, sumMoney } from "./money";
import type { Carrier, FinanceData, Invoice, Product, Shop, ShopOrder } from "./types";

/* ------------------------------------------------------------------ */
/* Commandes                                                           */
/* ------------------------------------------------------------------ */

export const ORDER_STATUS_LABEL: Record<ShopOrder["status"], string> = {
  a_confirmer: "À confirmer",
  confirmee: "À expédier",
  expediee: "En route",
  livree: "Livrée",
  retournee: "Retournée",
  annulee: "Annulée",
};

export function orderValue(o: ShopOrder): number {
  return o.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
}

export function orderCost(o: ShopOrder): number {
  return o.items.reduce((s, i) => s + i.qty * i.unitCost, 0);
}

/** Frais de livraison dus pour une commande : l'aller dès qu'elle est arrivée au bout, le retour en plus si refusée. */
export function orderFees(o: ShopOrder): number {
  if (o.status === "livree") return o.shippingFee ?? 0;
  if (o.status === "retournee") return (o.shippingFee ?? 0) + (o.returnFee ?? 0);
  return 0;
}

/** Date à laquelle la commande est arrivée au bout (livrée ou retournée). */
export function orderEndDate(o: ShopOrder): ISODate | undefined {
  return o.status === "livree" ? o.deliveredDate : o.status === "retournee" ? o.returnedDate : undefined;
}

const inRange = (d: ISODate | undefined, from: ISODate, to: ISODate) => !!d && d >= from && d <= to;

/** Valeur en devise principale d'un montant de la boutique (null si aucun taux). */
export function shopToBase(data: FinanceData, amount: number, date: ISODate): number | null {
  const shop = data.shop!;
  const conv = convert(amount, shop.currency, data.settings.baseCurrency, data.rates, date);
  return conv ? conv.value : null;
}

export interface Funnel {
  received: number;
  confirmed: number;
  shipped: number;
  delivered: number;
  returned: number;
  inTransit: number;
  toConfirm: number;
  toShip: number;
  cancelled: number;
  /** Livrées ÷ (livrées + retournées), null tant qu'aucun colis n'est arrivé au bout. */
  deliveryRate: number | null;
  /** Livrées ÷ reçues. */
  receivedToDelivered: number | null;
}

/** Parcours des commandes REÇUES sur la période (leur statut d'aujourd'hui). */
export function orderFunnel(shop: Shop, from: ISODate, to: ISODate): Funnel {
  const list = shop.orders.filter((o) => inRange(o.date, from, to));
  const count = (s: ShopOrder["status"][]) => list.filter((o) => s.includes(o.status)).length;
  const delivered = count(["livree"]);
  const returned = count(["retournee"]);
  return {
    received: list.length,
    confirmed: count(["confirmee", "expediee", "livree", "retournee"]),
    shipped: count(["expediee", "livree", "retournee"]),
    delivered,
    returned,
    inTransit: count(["expediee"]),
    toConfirm: count(["a_confirmer"]),
    toShip: count(["confirmee"]),
    cancelled: count(["annulee"]),
    deliveryRate: delivered + returned ? delivered / (delivered + returned) : null,
    receivedToDelivered: list.length ? delivered / list.length : null,
  };
}

/** Taux de livraison sur les colis arrivés au bout pendant la période (indépendant de la date de commande). */
export function deliveryRate(shop: Shop, from: ISODate, to: ISODate): number | null {
  const ended = shop.orders.filter((o) => inRange(orderEndDate(o), from, to));
  const d = ended.filter((o) => o.status === "livree").length;
  return ended.length ? d / ended.length : null;
}

/* ------------------------------------------------------------------ */
/* Livreurs : argent encaissé, pas encore reversé                      */
/* ------------------------------------------------------------------ */

export interface CarrierBalance {
  carrier: Carrier;
  /** Commandes livrées ou retournées, pas encore réglées par un reversement. */
  orders: ShopOrder[];
  deliveredCount: number;
  returnedCount: number;
  /** Encaissé auprès des clients. */
  collected: number;
  /** Frais que le livreur va retenir. */
  fees: number;
  /** Reversement attendu = encaissé − frais. */
  expected: number;
  /** Date de reversement attendue la plus ancienne. */
  dueDate: ISODate | null;
  lateDays: number;
}

export function carrierBalances(shop: Shop, today: ISODate): CarrierBalance[] {
  return shop.carriers.map((carrier) => {
    const orders = shop.orders.filter(
      (o) => o.carrierId === carrier.id && !o.remittanceId && (o.status === "livree" || o.status === "retournee") && (orderEndDate(o) ?? today) <= today,
    );
    const delivered = orders.filter((o) => o.status === "livree");
    const collected = roundMoney(sumMoney(delivered.map(orderValue), shop.currency), shop.currency);
    const fees = sumMoney(orders.map(orderFees), shop.currency);
    const dues = delivered.map((o) => addDays(o.deliveredDate!, carrier.remitDelayDays)).sort();
    const dueDate = dues[0] ?? null;
    return {
      carrier,
      orders,
      deliveredCount: delivered.length,
      returnedCount: orders.length - delivered.length,
      collected,
      fees,
      expected: roundMoney(collected - fees, shop.currency),
      dueDate,
      lateDays: dueDate && dueDate < today ? diffDays(dueDate, today) : 0,
    };
  });
}

/** Ce qu'un reversement aurait dû rapporter : ventes livrées − frais des commandes qu'il règle. */
export function remittanceExpected(shop: Shop, orderIds: string[]): number {
  const orders = shop.orders.filter((o) => orderIds.includes(o.id));
  return roundMoney(
    sumMoney(orders.filter((o) => o.status === "livree").map(orderValue), shop.currency) - sumMoney(orders.map(orderFees), shop.currency),
    shop.currency,
  );
}

export function inTransit(shop: Shop) {
  const list = shop.orders.filter((o) => o.status === "expediee");
  return { count: list.length, value: sumMoney(list.map(orderValue), shop.currency) };
}

/* ------------------------------------------------------------------ */
/* Intégration au moteur : trésorerie, rentabilité, prévisions          */
/* ------------------------------------------------------------------ */

/** Reversements : seuls mouvements d'argent réels de la boutique. */
export function shopCashFlows(data: FinanceData) {
  const shop = data.shop;
  if (!shop) return [];
  return shop.remittances.map((r) => ({
    accountId: r.accountId,
    date: r.date,
    amount: r.amount,
    kind: "exploitation" as const,
    label: `Reversement ${shop.carriers.find((c) => c.id === r.carrierId)?.name ?? "livreur"}`,
    sourceId: r.id,
  }));
}

export interface ShopProfitLine {
  label: string;
  category: string;
  amount: number;
  sourceId: string;
}

export const SHOP_CATEGORIES = {
  sales: "Ventes en ligne",
  goods: "Marchandise vendue",
  delivery: "Livraison et retours",
  ads: "Publicité",
  stock: "Achat de stock",
  gap: "Écarts sur reversements",
} as const;

/**
 * Lignes de rentabilité de la boutique sur la période, en devise principale :
 * ventes livrées, marchandise vendue, livraison et retours, écarts constatés sur les reversements.
 */
export function shopProfitLines(data: FinanceData, from: ISODate, to: ISODate) {
  const shop = data.shop;
  const revenue: ShopProfitLine[] = [];
  const charges: ShopProfitLine[] = [];
  const missing: string[] = [];
  if (!shop) return { revenue, charges, missing };
  const names = new Map(shop.products.map((p) => [p.id, p.name]));
  const sales = new Map<string, { value: number; cost: number; count: number }>();
  let delivery = 0;
  let returns = 0;
  let deliveredCount = 0;
  let returnedCount = 0;
  const base = (v: number, d: ISODate) => {
    const x = shopToBase(data, v, d);
    if (x === null) missing.push(`Taux ${shop.currency} → ${data.settings.baseCurrency} manquant au ${d} : ventes de la boutique exclues.`);
    return x ?? 0;
  };
  for (const o of shop.orders) {
    const end = orderEndDate(o);
    if (!end || end < from || end > to) continue;
    if (o.status === "livree") {
      deliveredCount++;
      delivery += base(o.shippingFee ?? 0, end);
      for (const it of o.items) {
        const s = sales.get(it.productId) ?? { value: 0, cost: 0, count: 0 };
        s.value += base(it.qty * it.unitPrice, end);
        s.cost += base(it.qty * it.unitCost, end);
        s.count += it.qty;
        sales.set(it.productId, s);
      }
    } else {
      returnedCount++;
      returns += base((o.shippingFee ?? 0) + (o.returnFee ?? 0), end);
    }
  }
  const b = data.settings.baseCurrency;
  for (const [pid, s] of sales) {
    const name = names.get(pid) ?? "Produit supprimé";
    revenue.push({ label: `Ventes livrées — ${name} (${s.count})`, category: SHOP_CATEGORIES.sales, amount: roundMoney(s.value, b), sourceId: `shop:sales:${pid}` });
    charges.push({ label: `Marchandise vendue — ${name}`, category: SHOP_CATEGORIES.goods, amount: roundMoney(s.cost, b), sourceId: `shop:goods:${pid}` });
  }
  if (deliveredCount) charges.push({ label: `Livraison des colis livrés (${deliveredCount})`, category: SHOP_CATEGORIES.delivery, amount: roundMoney(delivery, b), sourceId: "shop:delivery" });
  if (returnedCount) charges.push({ label: `Colis retournés, aller et retour (${returnedCount})`, category: SHOP_CATEGORIES.delivery, amount: roundMoney(returns, b), sourceId: "shop:returns" });
  // Reversement différent de ce qui était attendu : l'écart est constaté (jamais réparti en silence).
  for (const r of shop.remittances) {
    if (r.date < from || r.date > to) continue;
    const gap = roundMoney(r.amount - remittanceExpected(shop, r.orderIds), shop.currency);
    if (Math.abs(gap) < 0.005) continue;
    charges.push({ label: `Écart sur reversement du ${r.date}`, category: SHOP_CATEGORIES.gap, amount: roundMoney(-base(gap, r.date), b), sourceId: `shop:gap:${r.id}` });
  }
  return { revenue, charges, missing: [...new Set(missing)] };
}

export interface ShopForecastItem {
  date: ISODate;
  late: boolean;
  carrier: Carrier;
  /** Signé, dans la devise de la boutique. */
  amount: number;
}

/** Reversements attendus (livrées non reversées, moins les frais), regroupés par livreur et par date. */
export function expectedRemittances(shop: Shop, today: ISODate): ShopForecastItem[] {
  const groups = new Map<string, ShopForecastItem>();
  for (const bal of carrierBalances(shop, today)) {
    for (const o of bal.orders) {
      const end = orderEndDate(o)!;
      const due = addDays(end, bal.carrier.remitDelayDays);
      const date = maxDate(due, today);
      const key = `${bal.carrier.id}@${date}`;
      const g = groups.get(key) ?? { date, late: due < today, carrier: bal.carrier, amount: 0 };
      g.amount += (o.status === "livree" ? orderValue(o) : 0) - orderFees(o);
      g.late = g.late || due < today;
      groups.set(key, g);
    }
  }
  return [...groups.values()].map((g) => ({ ...g, amount: roundMoney(g.amount, shop.currency) }));
}

/* ------------------------------------------------------------------ */
/* Publicité                                                            */
/* ------------------------------------------------------------------ */

/** Part d'une dépense pub tombant dans la période (étalée sur sa période de diffusion). */
function adShare(inv: Invoice, from: ISODate, to: ISODate): number {
  const p = inv.servicePeriod;
  if (p) return overlapDays(p.start, p.end, from, to) / (diffDays(p.start, p.end) + 1);
  return inRange(inv.issueDate, from, to) ? 1 : 0;
}

/** Dépense pub de la période, en devise principale. */
export function adSpendLines(data: FinanceData, from: ISODate, to: ISODate) {
  const lines: { inv: Invoice; amount: number }[] = [];
  const missing: string[] = [];
  for (const inv of data.invoices) {
    if (!inv.ad || inv.cancelled || inv.kind !== "fournisseur") continue;
    const s = adShare(inv, from, to);
    if (!s) continue;
    const q = economicQuote(data, inv);
    if (!q) {
      missing.push(`Taux ${inv.currency} → ${data.settings.baseCurrency} manquant pour la pub « ${inv.ad.campaign} ».`);
      continue;
    }
    const costBase = data.settings.vatRegistered ? inv.amountHT : inv.amountHT + inv.vatAmount;
    lines.push({ inv, amount: costBase * q.rate * s });
  }
  return { lines, missing };
}

export interface ProductStat {
  product: Product;
  /** Commandes livrées contenant ce produit. */
  deliveredOrders: number;
  deliveredUnits: number;
  returnedOrders: number;
  /** Retournées ÷ (livrées + retournées). */
  returnRate: number | null;
  revenue: number;
  goods: number;
  /** Livraison et retours, répartis selon la valeur des articles. */
  delivery: number;
  ads: number;
  /** Ce qui reste sur la période. */
  net: number;
  perOrder: { price: number; goods: number; delivery: number; ads: number; net: number } | null;
  /** Coût de pub maximal par commande livrée avant de perdre de l'argent. */
  adCap: number | null;
}

/** Ce que rapporte vraiment chaque produit sur la période, en devise principale. */
export function productStats(data: FinanceData, from: ISODate, to: ISODate): ProductStat[] {
  const shop = data.shop;
  if (!shop) return [];
  const b = data.settings.baseCurrency;
  const acc = new Map<string, { d: number; u: number; r: number; rev: number; goods: number; del: number; ads: number }>();
  const get = (id: string) => acc.get(id) ?? (acc.set(id, { d: 0, u: 0, r: 0, rev: 0, goods: 0, del: 0, ads: 0 }), acc.get(id)!);
  for (const o of shop.orders) {
    const end = orderEndDate(o);
    if (!end || end < from || end > to) continue;
    const total = orderValue(o) || 1;
    const fees = shopToBase(data, orderFees(o), end) ?? 0;
    const seen = new Set<string>();
    for (const it of o.items) {
      const a = get(it.productId);
      const share = (it.qty * it.unitPrice) / total;
      a.del += fees * share;
      if (seen.has(it.productId)) continue;
      seen.add(it.productId);
      if (o.status === "livree") a.d++;
      else a.r++;
    }
    if (o.status === "livree") {
      for (const it of o.items) {
        const a = get(it.productId);
        a.u += it.qty;
        a.rev += shopToBase(data, it.qty * it.unitPrice, end) ?? 0;
        a.goods += shopToBase(data, it.qty * it.unitCost, end) ?? 0;
      }
    }
  }
  for (const l of adSpendLines(data, from, to).lines) if (l.inv.ad?.productId) get(l.inv.ad.productId).ads += l.amount;

  return shop.products
    .filter((p) => !p.archived || acc.has(p.id))
    .map((product) => {
      const a = acc.get(product.id) ?? { d: 0, u: 0, r: 0, rev: 0, goods: 0, del: 0, ads: 0 };
      const r = (v: number) => roundMoney(v, b);
      const net = r(a.rev - a.goods - a.del - a.ads);
      return {
        product,
        deliveredOrders: a.d,
        deliveredUnits: a.u,
        returnedOrders: a.r,
        returnRate: a.d + a.r ? a.r / (a.d + a.r) : null,
        revenue: r(a.rev),
        goods: r(a.goods),
        delivery: r(a.del),
        ads: r(a.ads),
        net,
        perOrder: a.d
          ? { price: r(a.rev / a.d), goods: r(a.goods / a.d), delivery: r(a.del / a.d), ads: r(a.ads / a.d), net: r(net / a.d) }
          : null,
        adCap: a.d ? r((a.rev - a.goods - a.del) / a.d) : null,
      };
    })
    .sort((x, y) => x.net - y.net);
}

export type AdVerdict = "augmenter" | "garder" | "surveiller" | "couper" | "pas_assez" | "inconnu";

/** Règles de Boussole (pas une norme) : comparées à la limite que le produit peut supporter. */
export const AD_RULES = {
  minDelivered: 5,
  watchAbove: 0.85,
  growBelow: 0.6,
};

export const AD_VERDICT_LABEL: Record<AdVerdict, string> = {
  augmenter: "Augmenter",
  garder: "Garder",
  surveiller: "Surveiller",
  couper: "Couper",
  pas_assez: "Pas assez de ventes",
  inconnu: "Produit non précisé",
};

export function adVerdict(costPerDelivered: number | null, cap: number | null, delivered: number): AdVerdict {
  if (cap === null) return "inconnu";
  if (delivered < AD_RULES.minDelivered || costPerDelivered === null) return "pas_assez";
  if (costPerDelivered > cap) return "couper";
  if (costPerDelivered > cap * AD_RULES.watchAbove) return "surveiller";
  if (costPerDelivered < cap * AD_RULES.growBelow) return "augmenter";
  return "garder";
}

export interface CampaignStat {
  platform: string;
  campaign: string;
  productId?: string;
  spend: number;
  delivered: number;
  /** Une partie des commandes livrées est répartie selon la dépense, faute de campagne indiquée. */
  estimated: boolean;
  costPerDelivered: number | null;
  cap: number | null;
  verdict: AdVerdict;
}

export interface AdStats {
  spend: number;
  receivedOrders: number;
  deliveredOrders: number;
  deliveredRevenue: number;
  costPerReceived: number | null;
  costPerDelivered: number | null;
  /** Ventes livrées ÷ dépense pub (« ROAS » réel). */
  returnPerSpent: number | null;
  platforms: { platform: string; spend: number; delivered: number; costPerDelivered: number | null }[];
  campaigns: CampaignStat[];
  /** Dépense par devise de facturation, pour rappeler d'où viennent les montants. */
  billedCurrencies: string[];
  missing: string[];
}

export function adStats(data: FinanceData, from: ISODate, to: ISODate): AdStats {
  const shop = data.shop;
  const b = data.settings.baseCurrency;
  const r = (v: number) => roundMoney(v, b);
  const { lines, missing } = adSpendLines(data, from, to);
  const products = new Map(productStats(data, from, to).map((p) => [p.product.id, p]));
  const orders = shop?.orders ?? [];
  const deliveredInPeriod = orders.filter((o) => o.status === "livree" && inRange(o.deliveredDate, from, to));

  // Campagnes
  const camp = new Map<string, CampaignStat>();
  for (const l of lines) {
    const ad = l.inv.ad!;
    const key = `${ad.platform}|${ad.campaign}`;
    const c = camp.get(key) ?? { platform: ad.platform, campaign: ad.campaign, productId: ad.productId, spend: 0, delivered: 0, estimated: false, costPerDelivered: null, cap: null, verdict: "inconnu" as AdVerdict };
    c.spend += l.amount;
    camp.set(key, c);
  }
  const list = [...camp.values()];
  const names = new Set(list.map((c) => c.campaign));
  // Commandes rattachées à une campagne connue.
  for (const c of list) c.delivered = deliveredInPeriod.filter((o) => o.campaign === c.campaign).length;
  // Commandes sans campagne : réparties entre les campagnes du produit, au prorata de la dépense.
  const byProduct = new Map<string, CampaignStat[]>();
  for (const c of list) if (c.productId) byProduct.set(c.productId, [...(byProduct.get(c.productId) ?? []), c]);
  for (const [pid, cs] of byProduct) {
    const untagged = deliveredInPeriod.filter((o) => !(o.campaign && names.has(o.campaign)) && o.items.some((i) => i.productId === pid)).length;
    const total = cs.reduce((s, c) => s + c.spend, 0);
    if (!untagged || !total) continue;
    for (const c of cs) {
      c.delivered += (untagged * c.spend) / total;
      c.estimated = true;
    }
  }
  for (const c of list) {
    c.spend = r(c.spend);
    c.delivered = Math.round(c.delivered * 10) / 10;
    c.costPerDelivered = c.delivered ? r(c.spend / c.delivered) : null;
    c.cap = c.productId ? products.get(c.productId)?.adCap ?? null : null;
    c.verdict = adVerdict(c.costPerDelivered, c.cap, c.delivered);
  }
  list.sort((a, b2) => b2.spend - a.spend);

  const plat = new Map<string, { platform: string; spend: number; delivered: number; costPerDelivered: number | null }>();
  for (const c of list) {
    const p = plat.get(c.platform) ?? { platform: c.platform, spend: 0, delivered: 0, costPerDelivered: null };
    p.spend += c.spend;
    p.delivered += c.delivered;
    plat.set(c.platform, p);
  }
  const platforms = [...plat.values()].map((p) => ({ ...p, spend: r(p.spend), costPerDelivered: p.delivered ? r(p.spend / p.delivered) : null })).sort((a, b2) => b2.spend - a.spend);

  const spend = r(lines.reduce((s, l) => s + l.amount, 0));
  const received = orders.filter((o) => inRange(o.date, from, to)).length;
  const revenue = r(deliveredInPeriod.reduce((s, o) => s + (shopToBase(data, orderValue(o), o.deliveredDate!) ?? 0), 0));
  return {
    spend,
    receivedOrders: received,
    deliveredOrders: deliveredInPeriod.length,
    deliveredRevenue: revenue,
    costPerReceived: received && spend ? r(spend / received) : null,
    costPerDelivered: deliveredInPeriod.length && spend ? r(spend / deliveredInPeriod.length) : null,
    returnPerSpent: spend ? Math.round((revenue / spend) * 100) / 100 : null,
    platforms,
    campaigns: list,
    billedCurrencies: [...new Set(lines.map((l) => l.inv.currency))],
    missing,
  };
}

/** Coût de pub par commande livrée, semaine par semaine (la plus récente en dernier). */
export function weeklyAdCost(data: FinanceData, today: ISODate, weeks = 6) {
  const out: { from: ISODate; to: ISODate; spend: number; delivered: number; costPerDelivered: number | null }[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const to = addDays(today, -7 * w);
    const from = addDays(to, -6);
    const spend = roundMoney(adSpendLines(data, from, to).lines.reduce((s, l) => s + l.amount, 0), data.settings.baseCurrency);
    const delivered = (data.shop?.orders ?? []).filter((o) => o.status === "livree" && inRange(o.deliveredDate, from, to)).length;
    out.push({ from, to, spend, delivered, costPerDelivered: delivered && spend ? roundMoney(spend / delivered, data.settings.baseCurrency) : null });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Stock                                                                */
/* ------------------------------------------------------------------ */

export interface StockLine {
  product: Product;
  qty: number;
  /** Au prix d'achat actuel. */
  value: number;
  /** Unités livrées par jour, sur les 30 derniers jours. */
  perDay: number;
  daysLeft: number | null;
  ruptureDate: ISODate | null;
  /** Unités commandées au fournisseur, pas encore reçues. */
  incoming: number;
}

/** Quantité en stock d'un produit au soir de `asOf`. */
export function stockQty(data: FinanceData, productId: string, asOf: ISODate): number {
  const shop = data.shop!;
  const p = shop.products.find((x) => x.id === productId);
  if (!p) return 0;
  let qty = p.initialStock;
  for (const inv of data.invoices) {
    if (inv.cancelled || inv.nature !== "stock") continue;
    const d = inv.stockDate ?? inv.issueDate;
    if (d < shop.startDate || d > asOf) continue;
    for (const it of inv.stockItems ?? []) if (it.productId === productId) qty += it.qty;
  }
  for (const o of shop.orders) {
    const units = o.items.filter((i) => i.productId === productId).reduce((s, i) => s + i.qty, 0);
    if (!units) continue;
    if (o.shippedDate && o.shippedDate >= shop.startDate && o.shippedDate <= asOf && o.status !== "annulee") qty -= units;
    if (o.status === "retournee" && o.returnedDate && o.returnedDate <= asOf && o.shippedDate && o.shippedDate >= shop.startDate) qty += units;
  }
  return qty;
}

export function stockStatus(data: FinanceData, today: ISODate) {
  const shop = data.shop;
  if (!shop) return { lines: [] as StockLine[], value: 0, units: 0 };
  const from = addDays(today, -29);
  const lines = shop.products
    .filter((p) => !p.archived)
    .map((product): StockLine => {
      const qty = stockQty(data, product.id, today);
      const sold = shop.orders
        .filter((o) => o.status === "livree" && inRange(o.deliveredDate, from, today))
        .reduce((s, o) => s + o.items.filter((i) => i.productId === product.id).reduce((x, i) => x + i.qty, 0), 0);
      const perDay = sold / 30;
      const daysLeft = perDay > 0 ? Math.max(0, Math.floor(qty / perDay)) : null;
      const incoming = data.invoices
        .filter((i) => !i.cancelled && i.nature === "stock" && (i.stockDate ?? i.issueDate) > today)
        .reduce((s, i) => s + (i.stockItems ?? []).filter((x) => x.productId === product.id).reduce((a, x) => a + x.qty, 0), 0);
      return {
        product,
        qty,
        value: roundMoney(Math.max(0, qty) * product.unitCost, shop.currency),
        perDay,
        daysLeft,
        ruptureDate: daysLeft === null ? null : addDays(today, daysLeft),
        incoming,
      };
    })
    .sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));
  return {
    lines,
    value: roundMoney(lines.reduce((s, l) => s + l.value, 0), shop.currency),
    units: lines.reduce((s, l) => s + Math.max(0, l.qty), 0),
  };
}

/** Boutique vide, dans la devise principale choisie. */
export function emptyShop(currency: string, startDate: ISODate): Shop {
  return { currency, startDate, products: [], carriers: [], orders: [], remittances: [] };
}
