import { describe, expect, it } from "vitest";
import {
  addDays,
  adStats,
  adVerdict,
  buildShopDemoData,
  carrierBalances,
  cashPosition,
  forecast,
  orderFunnel,
  productStats,
  profitability,
  shopActions,
  stockQty,
  stockStatus,
  type FinanceData,
  type Invoice,
  type ShopOrder,
} from "../index";

const T = "2026-12-02";
const d = (n: number) => addDays(T, n);

function shopData(orders: ShopOrder[], over: Partial<FinanceData> = {}): FinanceData {
  return {
    settings: {
      companyName: "Boutique test",
      baseCurrency: "MAD",
      locale: "fr-FR",
      vatRegistered: false,
      fiscalYearStartMonth: 1,
      levies: [],
      budgetThresholds: { warning: 0.8, over: 1 },
      inactiveMonths: [],
      incompleteMonths: [],
      activity: "ecommerce",
    },
    accounts: [{ id: "b", name: "Banque", kind: "banque", currency: "MAD", openingBalance: 10000, openingDate: d(-40), source: "manuel" }],
    invoices: [],
    payments: [],
    movements: [],
    recurrences: [],
    rates: [],
    budgets: [],
    shop: {
      currency: "MAD",
      startDate: d(-40),
      products: [{ id: "p", name: "Sérum", price: 200, unitCost: 50, initialStock: 100 }],
      carriers: [{ id: "c", name: "Livreur", shippingFee: 30, returnFee: 10, remitDelayDays: 7, accountId: "b" }],
      orders,
      remittances: [],
    },
    ...over,
  };
}

const order = (id: string, o: Partial<ShopOrder> = {}): ShopOrder => ({
  id,
  date: d(-10),
  items: [{ productId: "p", qty: 1, unitPrice: 200, unitCost: 50 }],
  status: "a_confirmer",
  ...o,
});
const shipped = (id: string, o: Partial<ShopOrder> = {}) => order(id, { status: "expediee", carrierId: "c", shippedDate: d(-8), shippingFee: 30, returnFee: 10, ...o });
const delivered = (id: string, day = -5, o: Partial<ShopOrder> = {}) => shipped(id, { status: "livree", deliveredDate: d(day), ...o });
const returned = (id: string, day = -5) => shipped(id, { status: "retournee", returnedDate: d(day) });

const month = (data: FinanceData) => profitability(data, d(-29), T);

describe("E-commerce : une commande n'est une vente qu'une fois livrée", () => {
  it("reçue, confirmée ou en route : ni chiffre d'affaires, ni argent, ni frais", () => {
    const data = shopData([order("a"), order("b", { status: "confirmee" }), shipped("c")]);
    expect(month(data).revenue).toBe(0);
    expect(month(data).charges).toBe(0);
    expect(cashPosition(data, T).total).toBe(10000);
    expect(forecast(data, { today: T, days: 30 }).events).toHaveLength(0);
  });

  it("livrée : vente, marchandise et livraison comptées ; l'argent reste chez le livreur", () => {
    const data = shopData([delivered("a", -3)]);
    const p = month(data);
    expect(p.revenue).toBe(200);
    expect(p.chargesByCategory["Marchandise vendue"]).toBe(50);
    expect(p.chargesByCategory["Livraison et retours"]).toBe(30);
    expect(cashPosition(data, T).total).toBe(10000);
    const [bal] = carrierBalances(data.shop!, T);
    expect(bal).toMatchObject({ collected: 200, fees: 30, expected: 170, dueDate: d(4), lateDays: 0 });
    const ev = forecast(data, { today: T, days: 30 }).events;
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ date: d(4), amount: 170, label: "Reversement Livreur" });
  });

  it("le coût d'achat est figé sur la commande : le changer ensuite ne réécrit pas le passé", () => {
    const data = shopData([delivered("a", -3)]);
    data.shop!.products[0]!.unitCost = 80;
    expect(month(data).chargesByCategory["Marchandise vendue"]).toBe(50);
  });
});

describe("E-commerce : reversements des livreurs", () => {
  it("le reversement fait entrer l'argent, frais déduits, et sort des montants attendus", () => {
    const data = shopData([delivered("a", -12, { remittanceId: "r" }), delivered("b", -12, { remittanceId: "r" })]);
    data.shop!.remittances = [{ id: "r", carrierId: "c", date: d(-4), accountId: "b", orderIds: ["a", "b"], amount: 340 }];
    expect(cashPosition(data, T).total).toBe(10340);
    expect(carrierBalances(data.shop!, T)[0]!.expected).toBe(0);
    expect(forecast(data, { today: T, days: 30 }).events).toHaveLength(0);
    expect(month(data).chargesByCategory["Écarts sur reversements"]).toBeUndefined();
  });

  it("un reversement différent de l'attendu : l'écart est constaté, jamais caché", () => {
    const data = shopData([delivered("a", -12, { remittanceId: "r" })]);
    data.shop!.remittances = [{ id: "r", carrierId: "c", date: d(-4), accountId: "b", orderIds: ["a"], amount: 150 }];
    expect(month(data).chargesByCategory["Écarts sur reversements"]).toBe(20);
  });

  it("un reversement antérieur au solde de départ n'est pas recompté", () => {
    const data = shopData([delivered("a", -50, { remittanceId: "r" })]);
    data.shop!.remittances = [{ id: "r", carrierId: "c", date: d(-45), accountId: "b", orderIds: ["a"], amount: 170 }];
    expect(cashPosition(data, T).total).toBe(10000);
  });

  it("livreur en retard : signalé, et décalé dans le scénario prudent", () => {
    const data = shopData([delivered("a", -12)]);
    const [bal] = carrierBalances(data.shop!, T);
    expect(bal!.lateDays).toBe(5);
    expect(forecast(data, { today: T, days: 30 }).events[0]).toMatchObject({ date: T, status: "en_retard" });
    const prudent = forecast(data, { today: T, days: 60, scenario: "prudent" }).events[0]!;
    expect(prudent.date).toBe(d(30));
    expect(prudent.shifted).toBe(true);
    expect(shopActions(data, T)[0]).toMatchObject({ kind: "livreur", title: "Relancer Livreur" });
  });
});

describe("E-commerce : retours et stock", () => {
  it("colis refusé : aucune vente, aller et retour payés, frais retenus sur le prochain reversement", () => {
    const data = shopData([returned("a"), delivered("b")]);
    const p = month(data);
    expect(p.revenue).toBe(200);
    expect(p.chargesByCategory["Livraison et retours"]).toBe(70);
    expect(carrierBalances(data.shop!, T)[0]!.expected).toBe(130);
  });

  it("le stock baisse à l'expédition et remonte au retour", () => {
    const data = shopData([returned("a"), delivered("b"), shipped("c")]);
    expect(stockQty(data, "p", T)).toBe(98);
  });

  it("achat de stock : l'argent sort, mais ce n'est pas une charge ; le stock monte à la réception", () => {
    const buy: Invoice = { id: "s", kind: "fournisseur", party: "Labo", description: "50 sérums", category: "Achat de stock", nature: "stock", currency: "MAD", amountHT: 2500, vatAmount: 0, issueDate: d(-6), dueDate: d(-6), stockDate: d(3), stockItems: [{ productId: "p", qty: 50 }] };
    const data = shopData([], { invoices: [buy], payments: [{ id: "x", invoiceId: "s", accountId: "b", date: d(-6), amount: 2500 }] });
    expect(cashPosition(data, T).total).toBe(7500);
    expect(month(data).charges).toBe(0);
    expect(stockQty(data, "p", T)).toBe(100);
    expect(stockQty(data, "p", d(3))).toBe(150);
    expect(stockStatus(data, T).lines[0]!.incoming).toBe(50);
    expect(stockStatus(data, T).value).toBe(5000);
  });
});

describe("E-commerce : publicité", () => {
  const ad = (id: string, campaign: string, amount: number, o: Partial<Invoice> = {}): Invoice => ({
    id, kind: "fournisseur", party: "Meta", description: `Pub ${campaign}`, category: "Publicité", nature: "exploitation", currency: "MAD",
    amountHT: amount, vatAmount: 0, issueDate: d(-1), dueDate: d(-1), servicePeriod: { start: d(-20), end: d(-1) },
    ad: { platform: "Meta", campaign, productId: "p" }, ...o,
  });

  it("coût par commande livrée, limite du produit et conseil", () => {
    const orders = Array.from({ length: 10 }, (_, i) => delivered(`o${i}`, -5));
    const data = shopData(orders, { invoices: [ad("a1", "Vidéo", 1000)] });
    const s = adStats(data, d(-29), T);
    expect(s.costPerDelivered).toBe(100);
    // Limite = prix 200 − marchandise 50 − livraison 30 = 120 par vente livrée.
    expect(s.campaigns[0]).toMatchObject({ delivered: 10, costPerDelivered: 100, cap: 120, verdict: "garder", estimated: true });
    expect(productStats(data, d(-29), T)[0]!.perOrder).toMatchObject({ price: 200, goods: 50, delivery: 30, ads: 100, net: 20 });
    expect(s.returnPerSpent).toBe(2);
  });

  it("commandes rattachées à une campagne : comptées pour elle, pas estimées", () => {
    const orders = [...Array.from({ length: 6 }, (_, i) => delivered(`v${i}`, -5, { campaign: "Vidéo" })), ...Array.from({ length: 5 }, (_, i) => delivered(`t${i}`, -5, { campaign: "Story" }))];
    const data = shopData(orders, { invoices: [ad("a1", "Vidéo", 600), ad("a2", "Story", 750)] });
    const c = adStats(data, d(-29), T).campaigns;
    expect(c.find((x) => x.campaign === "Vidéo")).toMatchObject({ delivered: 6, estimated: false, costPerDelivered: 100 });
    expect(c.find((x) => x.campaign === "Story")).toMatchObject({ delivered: 5, estimated: false, costPerDelivered: 150, verdict: "couper" });
  });

  it("conseils : pas de verdict avec trop peu de ventes ou sans produit", () => {
    expect(adVerdict(50, 120, 3)).toBe("pas_assez");
    expect(adVerdict(50, null, 30)).toBe("inconnu");
    expect(adVerdict(50, 120, 30)).toBe("augmenter");
    expect(adVerdict(90, 120, 30)).toBe("garder");
    expect(adVerdict(121, 120, 30)).toBe("couper");
  });

  it("pub facturée en dollars sans taux : signalée, jamais additionnée en silence", () => {
    const data = shopData([delivered("a")], { invoices: [ad("a1", "Vidéo", 100, { currency: "USD" })] });
    const s = adStats(data, d(-29), T);
    expect(s.spend).toBe(0);
    expect(s.missing[0]).toContain("USD → MAD");
  });
});

describe("E-commerce : parcours des commandes", () => {
  it("taux de livraison sur les colis arrivés au bout", () => {
    const data = shopData([delivered("a"), delivered("b"), delivered("c"), returned("d"), shipped("e"), order("f"), order("g", { status: "annulee" })]);
    const f = orderFunnel(data.shop!, d(-29), T);
    expect(f).toMatchObject({ received: 7, confirmed: 5, shipped: 5, delivered: 3, returned: 1, inTransit: 1, toConfirm: 1, cancelled: 1 });
    expect(f.deliveryRate).toBe(0.75);
  });
});

describe("E-commerce : exemple fictif (identique à la maquette)", () => {
  const data = buildShopDemoData(T);
  const from = d(-29);
  it("ventes livrées, marchandise, livraison et pub sur 30 jours", () => {
    const p = profitability(data, from, T);
    expect(p.revenue).toBe(58802);
    expect(p.chargesByCategory["Marchandise vendue"]).toBe(20474);
    expect(p.chargesByCategory["Livraison et retours"]).toBe(11730);
    expect(Math.round(p.chargesByCategory["Publicité"]!)).toBe(18801); // pubs Meta en dollars, taux fictifs
    expect(p.resultLabel).toBe("Résultat estimé avant prélèvements");
  });
  it("le sac perd de l'argent, sa campagne vidéo est à couper", () => {
    const sac = productStats(data, from, T).find((x) => x.product.id === "sac")!;
    expect(sac.net).toBeLessThan(0);
    expect(sac.adCap).toBe(149);
    const camp = adStats(data, from, T).campaigns.find((c) => c.campaign === "Sac · vidéo")!;
    expect(camp.verdict).toBe("couper");
  });
  it("Livreur B en retard, coffret bientôt en rupture, réassort de sérum attendu", () => {
    const b = carrierBalances(data.shop!, T).find((x) => x.carrier.id === "liv-b")!;
    expect(b.lateDays).toBeGreaterThan(0);
    const stock = stockStatus(data, T).lines;
    expect(stock.map((l) => [l.product.id, l.qty])).toEqual(expect.arrayContaining([["serum", 64], ["sac", 95], ["bougie", 120], ["coffret", 11]]));
    expect(stock.find((l) => l.product.id === "serum")!.incoming).toBe(180);
    expect(shopActions(data, T).map((a) => a.kind)).toEqual(["livreur", "pub", "stock", "expedier", "confirmer"]);
  });
});
