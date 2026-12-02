import { addDays, formatDateFr, type ISODate } from "./dates";
import { forecast } from "./forecast";
import { adStats, carrierBalances, orderFunnel, productStats, shopToBase, stockStatus } from "./shop";
import type { FinanceData } from "./types";

export interface ShopAction {
  severity: 1 | 2 | 3;
  title: string;
  detail: string;
  tab: "commandes" | "pub" | "produits" | "stock" | "tresorerie";
  kind: "livreur" | "pub" | "produit" | "stock" | "confirmer" | "expedier" | "tresorerie";
}

/** Ce que l'e-commerçant doit faire ce matin, du plus urgent au moins urgent. */
export function shopActions(data: FinanceData, today: ISODate): ShopAction[] {
  const shop = data.shop;
  if (!shop) return [];
  const base = data.settings.baseCurrency;
  // Montants arrondis à l'unité : ce sont des repères, pas des écritures.
  const fmt = (v: number) => new Intl.NumberFormat(data.settings.locale, { style: "currency", currency: base, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(Math.round(v));
  const from = addDays(today, -29);
  const out: ShopAction[] = [];

  for (const b of carrierBalances(shop, today)) {
    if (b.lateDays > 0 && b.expected > 0) {
      out.push({ severity: 1, kind: "livreur", tab: "commandes", title: `Relancer ${b.carrier.name}`, detail: `${fmt(shopToBase(data, b.expected, today) ?? b.expected)} attendus · ${b.lateDays} j de retard` });
    }
  }
  const f = forecast(data, { today, days: 30 });
  if (f.min && f.min.balance < 0) out.push({ severity: 1, kind: "tresorerie", tab: "tresorerie", title: "Risque de découvert", detail: `${fmt(f.min.balance)} le ${formatDateFr(f.min.date)}` });

  const ads = adStats(data, from, today);
  const cut = new Set<string>();
  for (const c of ads.campaigns.filter((x) => x.verdict === "couper")) {
    if (c.productId) cut.add(c.productId);
    out.push({ severity: 1, kind: "pub", tab: "pub", title: `Couper la pub « ${c.campaign} »`, detail: `${fmt(c.costPerDelivered!)} par vente livrée, limite ${fmt(c.cap!)}` });
  }
  for (const p of productStats(data, from, today)) {
    if (p.perOrder && p.net < 0 && !cut.has(p.product.id)) {
      out.push({ severity: 2, kind: "produit", tab: "produits", title: `${p.product.name} perd de l'argent`, detail: `${fmt(p.perOrder.net)} par vente livrée` });
    }
  }
  for (const s of stockStatus(data, today).lines) {
    if (s.daysLeft !== null && s.daysLeft <= 14 && s.incoming === 0) {
      out.push({ severity: s.daysLeft <= 5 ? 1 : 2, kind: "stock", tab: "stock", title: `Commander : ${s.product.name}`, detail: s.daysLeft === 0 ? "En rupture" : `Rupture vers le ${formatDateFr(s.ruptureDate!)}` });
    }
  }
  const fun = orderFunnel(shop, "0000-01-01", today);
  if (fun.toShip) out.push({ severity: 3, kind: "expedier", tab: "commandes", title: `Expédier ${fun.toShip} commande${fun.toShip > 1 ? "s" : ""}`, detail: "Confirmées, pas encore parties" });
  if (fun.toConfirm) out.push({ severity: 3, kind: "confirmer", tab: "commandes", title: `Confirmer ${fun.toConfirm} commande${fun.toConfirm > 1 ? "s" : ""}`, detail: "Appeler le client avant l'envoi" });
  return out.sort((a, b) => a.severity - b.severity);
}
