import { addDays, addMonths, type ISODate } from "./dates";
import { demoRates } from "./demo-data";
import { remittanceExpected, stockQty } from "./shop";
import type { FinanceData, Invoice, Payment, Remittance, ShopOrder } from "./types";

/**
 * Boutique en ligne FICTIVE, construite autour de la date du jour.
 * Paiement à la livraison, deux livreurs (dont un en retard), quatre produits
 * (dont un qui perd de l'argent à cause de la pub), pubs Meta facturées en dollars
 * (taux de démonstration fictifs) et TikTok, un réassort commandé et un produit bientôt en rupture.
 */
export function buildShopDemoData(today: ISODate): FinanceData {
  const d = (n: number) => addDays(today, n);
  const start = d(-45);
  const products = [
    { id: "serum", name: "Sérum éclat", price: 199, unitCost: 55, initialStock: 0 },
    { id: "sac", name: "Sac tressé", price: 349, unitCost: 140, initialStock: 0 },
    { id: "bougie", name: "Bougie parfumée", price: 129, unitCost: 38, initialStock: 0 },
    { id: "coffret", name: "Coffret cadeau", price: 449, unitCost: 190, initialStock: 0 },
  ];
  const plan: Record<string, { delivered: number; returned: number; transit: number; toShip: number; campaigns: [string, number][] }> = {
    serum: { delivered: 110, returned: 22, transit: 14, toShip: 8, campaigns: [["Sérum · avis clients", 82], ["Sérum · TikTok", 28]] },
    sac: { delivered: 52, returned: 26, transit: 9, toShip: 6, campaigns: [["Sac · vidéo", 32], ["Sac · TikTok", 20]] },
    bougie: { delivered: 48, returned: 8, transit: 6, toShip: 3, campaigns: [["Bougie · carrousel", 48]] },
    coffret: { delivered: 28, returned: 12, transit: 5, toShip: 3, campaigns: [["Coffret · fêtes", 28]] },
  };
  const carriers = [
    { id: "liv-a", name: "Livreur A", shippingFee: 35, returnFee: 15, remitDelayDays: 7, accountId: "banque" },
    { id: "liv-b", name: "Livreur B", shippingFee: 35, returnFee: 15, remitDelayDays: 6, accountId: "banque" },
  ];
  const orders: ShopOrder[] = [];
  let n = 0;
  const item = (pid: string) => {
    const p = products.find((x) => x.id === pid)!;
    return [{ productId: pid, qty: 1, unitPrice: p.price, unitCost: p.unitCost }];
  };
  for (const [pid, pl] of Object.entries(plan)) {
    const total = pl.delivered + pl.returned;
    const every = total / pl.returned;
    let delivered = 0;
    const tags = pl.campaigns.flatMap(([c, k]) => Array<string>(k).fill(c));
    for (let k = 0; k < total; k++) {
      const end = -29 + Math.floor((k * 28) / total);
      const isReturn = Math.floor((k + 1) / every) > Math.floor(k / every) && orders.filter((o) => o.items[0]!.productId === pid && o.status === "retournee").length < pl.returned;
      const carrier = carriers[k % 2]!;
      const o: ShopOrder = {
        id: `cmd-${++n}`,
        date: d(end - 3),
        items: item(pid),
        status: isReturn ? "retournee" : "livree",
        carrierId: carrier.id,
        shippedDate: d(end - 2),
        shippingFee: carrier.shippingFee,
        returnFee: carrier.returnFee,
      };
      if (isReturn) o.returnedDate = d(end);
      else {
        o.deliveredDate = d(end);
        o.campaign = tags[delivered++];
      }
      orders.push(o);
    }
    for (let k = 0; k < pl.transit; k++) {
      const carrier = carriers[k % 2]!;
      orders.push({ id: `cmd-${++n}`, date: d(-3 + (k % 2)), items: item(pid), status: "expediee", carrierId: carrier.id, shippedDate: d(-1 + (k % 2)), shippingFee: carrier.shippingFee, returnFee: carrier.returnFee });
    }
    for (let k = 0; k < pl.toShip; k++) orders.push({ id: `cmd-${++n}`, date: d(-1 + (k % 2)), items: item(pid), status: "confirmee" });
  }
  for (let k = 0; k < 6; k++) orders.push({ id: `cmd-${++n}`, date: d(0), items: item(["serum", "sac", "coffret"][k % 3]!), status: "a_confirmer" });
  for (let k = 0; k < 60; k++) orders.push({ id: `cmd-${++n}`, date: d(-29 + (k % 29)), items: item(["serum", "sac", "bougie", "coffret"][k % 4]!), status: "annulee" });

  // Reversements : le Livreur A est à jour, le Livreur B a sauté son dernier reversement.
  const remittances: Remittance[] = [];
  const schedule: Record<string, number[]> = { "liv-a": [-22, -15, -8, -1], "liv-b": [-21, -14, -7] };
  for (const c of carriers) {
    for (const day of schedule[c.id]!) {
      const settle = orders.filter((o) => {
        const end = o.deliveredDate ?? o.returnedDate;
        return o.carrierId === c.id && !o.remittanceId && end && addDays(end, c.remitDelayDays) <= d(day);
      });
      if (!settle.length) continue;
      const id = `rev-${c.id}-${-day}`;
      settle.forEach((o) => (o.remittanceId = id));
      remittances.push({ id, carrierId: c.id, date: d(day), accountId: "banque", orderIds: settle.map((o) => o.id), amount: 0 });
    }
  }
  const shop = { currency: "MAD", startDate: start, products, carriers, orders, remittances };
  for (const r of remittances) r.amount = remittanceExpected(shop, r.orderIds);

  // Publicité : Meta facturé en dollars (taux de démonstration fictifs), TikTok en dirhams.
  const rates = demoRates(d(-400));
  const usdToMad = rates.find((r) => r.from === "USD" && r.to === "MAD")!.rate;
  const campaigns: { platform: string; campaign: string; productId: string; total: number }[] = [
    { platform: "Meta", campaign: "Sérum · avis clients", productId: "serum", total: 4400 },
    { platform: "TikTok", campaign: "Sérum · TikTok", productId: "serum", total: 1800 },
    { platform: "Meta", campaign: "Sac · vidéo", productId: "sac", total: 5600 },
    { platform: "TikTok", campaign: "Sac · TikTok", productId: "sac", total: 2600 },
    { platform: "Meta", campaign: "Coffret · fêtes", productId: "coffret", total: 3100 },
    { platform: "Meta", campaign: "Bougie · carrousel", productId: "bougie", total: 1300 },
  ];
  const invoices: Invoice[] = [];
  const payments: Payment[] = [];
  const periods: [number, number][] = [[-29, -23], [-22, -16], [-15, -9], [-8, -2], [-1, 0]];
  for (const c of campaigns) {
    for (const [a, b] of periods) {
      const mad = Math.round((c.total * (b - a + 1)) / 30);
      const usd = c.platform === "Meta";
      const amount = usd ? Math.round((mad / usdToMad) * 100) / 100 : mad;
      const id = `pub-${c.productId}-${c.platform}-${-a}`;
      invoices.push({
        id,
        kind: "fournisseur",
        party: c.platform,
        description: `Pub ${c.campaign}`,
        category: "Publicité",
        nature: "exploitation",
        currency: usd ? "USD" : "MAD",
        amountHT: amount,
        vatAmount: 0,
        issueDate: d(b),
        dueDate: d(b),
        servicePeriod: { start: d(a), end: d(b) },
        ad: { platform: c.platform, campaign: c.campaign, productId: c.productId },
      });
      payments.push({ id: `p-${id}`, invoiceId: id, accountId: "banque", date: d(b), amount: usd ? Math.round(amount * usdToMad * 100) / 100 : amount, settledAmount: usd ? amount : undefined });
    }
  }

  // Stock : un réassort de coffrets reçu et payé, un réassort de sérum commandé, à payer à réception.
  invoices.push(
    { id: "stock-coffret", kind: "fournisseur", party: "Fournisseur coffrets", description: "40 coffrets cadeau", category: "Achat de stock", nature: "stock", currency: "MAD", amountHT: 7600, vatAmount: 0, issueDate: d(-25), dueDate: d(-25), stockItems: [{ productId: "coffret", qty: 40 }] },
    { id: "stock-serum", kind: "fournisseur", party: "Laboratoire Atlas", description: "180 sérums éclat", category: "Achat de stock", nature: "stock", currency: "MAD", amountHT: 9900, vatAmount: 0, issueDate: d(-3), dueDate: d(8), stockDate: d(8), stockItems: [{ productId: "serum", qty: 180 }] },
    { id: "emballages", kind: "fournisseur", party: "Cartonnerie du Centre", description: "Cartons et papier de soie", category: "Emballages", nature: "exploitation", currency: "MAD", amountHT: 1400, vatAmount: 0, issueDate: d(-20), dueDate: d(-20) },
  );
  payments.push({ id: "p-stock-coffret", invoiceId: "stock-coffret", accountId: "banque", date: d(-25), amount: 7600 }, { id: "p-emballages", invoiceId: "emballages", accountId: "banque", date: d(-20), amount: 1400 });

  const abo = addMonths(d(3), -2);
  const tel = addMonths(d(13), -2);
  const data: FinanceData = {
    demo: true,
    settings: {
      companyName: "Boutique Lina (démo)",
      country: "Maroc",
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
    accounts: [
      { id: "banque", name: "Compte boutique", kind: "banque", currency: "MAD", openingBalance: 21000, openingDate: start, source: "manuel" },
      { id: "caisse", name: "Espèces", kind: "especes", currency: "MAD", openingBalance: 1500, openingDate: start, source: "manuel" },
    ],
    invoices,
    payments: [
      ...payments,
      ...[0, 1].map((k) => ({ id: `p-abo-${k}`, recurrenceId: "r-abo", occurrenceDate: addMonths(abo, k), accountId: "banque", date: addMonths(abo, k), amount: 450 })),
      ...[0, 1].map((k) => ({ id: `p-tel-${k}`, recurrenceId: "r-tel", occurrenceDate: addMonths(tel, k), accountId: "banque", date: addMonths(tel, k), amount: 300 })),
    ],
    movements: [],
    recurrences: [
      { id: "r-abo", kind: "depense", label: "Abonnement boutique en ligne", category: "Logiciels", nature: "exploitation", amount: 450, currency: "MAD", frequency: "mensuelle", startDate: abo, accountId: "banque", essential: true },
      { id: "r-tel", kind: "depense", label: "Téléphone et internet", category: "Téléphone", nature: "exploitation", amount: 300, currency: "MAD", frequency: "mensuelle", startDate: tel, accountId: "banque", essential: true },
    ],
    rates,
    budgets: [{ category: "Publicité", monthly: 18000 }],
    shop,
  };
  // Stock de départ choisi pour arriver aujourd'hui à : 64 sérums, 95 sacs, 120 bougies, 11 coffrets.
  const target: Record<string, number> = { serum: 64, sac: 95, bougie: 120, coffret: 11 };
  for (const p of products) p.initialStock = target[p.id]! - stockQty(data, p.id, today);
  return data;
}
