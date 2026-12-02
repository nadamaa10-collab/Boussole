import { useState } from "react";
import { addDays, productStats, type Product, type ProductStat } from "@/lib/finance";
import type { Demo } from "@/components/demo/store";
import { TODAY, newId } from "@/components/demo/store";
import { Empty, Errors, Field, PrimaryButton, Row, Sheet, inputCls } from "@/components/demo/ui";
import { BigNumber, Block, SmallButton, Tag, pct, useFmt0 } from "./common";

export function ProductsTab({ demo }: { demo: Demo }) {
  const { data } = demo;
  const fmt = useFmt0(demo);
  const stats = productStats(data, addDays(TODAY, -29), TODAY);
  const [open, setOpen] = useState<Product | "new" | null>(null);
  const [detail, setDetail] = useState<ProductStat | null>(null);
  const total = stats.reduce((s, p) => s + p.net, 0);
  const sold = stats.filter((s) => s.perOrder);
  const bestPer = sold.length ? sold.reduce((a, b) => (b.perOrder!.net > a.perOrder!.net ? b : a)) : null;
  const bestTotal = sold.length ? sold.reduce((a, b) => (b.net > a.net ? b : a)) : null;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Block
        title="Mes produits · 30 jours"
        className="lg:col-span-2"
        help="Ce qu'il vous reste vraiment sur chaque vente livrée, une fois payés la marchandise, la livraison (y compris celle des colis refusés, répartie sur les ventes) et la pub rattachée au produit."
        action={<SmallButton primary onClick={() => setOpen("new")}>+ Produit</SmallButton>}
      >
        {stats.length === 0 ? (
          <Empty>Ajoutez vos produits : prix de vente, prix d'achat et stock actuel.</Empty>
        ) : (
          <>
            <BigNumber value={fmt(total)} sub="de marge sur les produits" tone={total < 0 ? "danger" : "success"} />
            <ul className="mt-3 divide-y divide-border">
              {stats.map((s) => {
                const tone = s.net < 0 ? "text-danger" : "text-success";
                return (
                  <li key={s.product.id}>
                    <button onClick={() => setDetail(s)} className="w-full py-3 text-left">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="font-semibold">{s.product.name}</span>
                        {s.perOrder && s.net < 0 ? <Tag tone="danger">Perd de l'argent</Tag> : s === bestPer ? <Tag tone="info">Top par vente</Tag> : s === bestTotal ? <Tag tone="info">Top total</Tag> : null}
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-sm">
                        <span><span className="block text-xs text-muted-foreground">Prix</span><span className="font-num">{fmt(s.product.price, data.shop!.currency)}</span></span>
                        <span><span className="block text-xs text-muted-foreground">Reste / vente</span><span className={`font-num ${s.perOrder ? tone : ""}`}>{s.perOrder ? fmt(s.perOrder.net) : "—"}</span></span>
                        <span><span className="block text-xs text-muted-foreground">30 jours</span><span className={`font-num ${s.perOrder ? tone : ""}`}>{fmt(s.net)}</span></span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Block>

      <Sheet open={!!detail} onClose={() => setDetail(null)} title={detail?.product.name ?? ""}>
        {detail && (
          <div className="space-y-4">
            {detail.perOrder ? (
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">Pour une vente livrée</p>
                <Row label="Prix" value={fmt(detail.perOrder.price)} />
                <Row label="Marchandise" value={`− ${fmt(detail.perOrder.goods)}`} />
                <Row label="Livraison et retours" value={`− ${fmt(detail.perOrder.delivery)}`} />
                <Row label="Pub" value={`− ${fmt(detail.perOrder.ads)}`} />
                <Row strong label="Il vous reste" value={fmt(detail.perOrder.net)} tone={detail.perOrder.net < 0 ? "danger" : "success"} />
                <Row label="Pub maximale par vente" value={fmt(detail.adCap ?? 0)} hint="Au-delà, chaque vente fait perdre de l'argent." />
              </div>
            ) : (
              <Empty>Pas encore de vente livrée ces 30 derniers jours.</Empty>
            )}
            <div>
              <Row label="Ventes livrées" value={detail.deliveredOrders} />
              <Row label="Retours" value={`${detail.returnedOrders} (${pct(detail.returnRate)})`} tone={detail.returnRate && detail.returnRate > 0.25 ? "danger" : undefined} />
            </div>
            <PrimaryButton onClick={() => { setOpen(detail.product); setDetail(null); }}>Modifier le produit</PrimaryButton>
          </div>
        )}
      </Sheet>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open === "new" ? "Nouveau produit" : "Produit"}>
        {open && <ProductForm demo={demo} initial={open === "new" ? undefined : open} done={() => setOpen(null)} />}
      </Sheet>
    </div>
  );
}

export function ProductForm({ demo, initial, done }: { demo: Demo; initial?: Product; done: () => void }) {
  const { data, actions } = demo;
  const shop = data.shop!;
  const [f, setF] = useState<Product>(initial ?? { id: newId("prod"), name: "", price: 0, unitCost: 0, initialStock: 0 });
  const [errors, setErrors] = useState<string[]>([]);
  const cur = shop.currency;
  const started = shop.orders.length > 0 || data.invoices.some((i) => i.nature === "stock");
  return (
    <div className="space-y-4">
      <Field label="Nom"><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex. Sérum éclat" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Prix de vente (${cur})`}><input type="number" inputMode="decimal" min={0} className={inputCls} value={f.price || ""} onChange={(e) => setF({ ...f, price: Number(e.target.value) })} /></Field>
        <Field label={`Prix d'achat (${cur})`} hint="Ce que vous coûte une unité."><input type="number" inputMode="decimal" min={0} className={inputCls} value={f.unitCost || ""} onChange={(e) => setF({ ...f, unitCost: Number(e.target.value) })} /></Field>
      </div>
      <Field
        label={initial ? `Stock au ${new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(new Date(shop.startDate))}` : "Stock actuel"}
        hint={initial && started ? "Stock de départ. Ensuite, Boussole le calcule : achats, expéditions et retours." : "Nombre d'unités en stock aujourd'hui."}
      >
        <input type="number" inputMode="numeric" className={inputCls} value={f.initialStock || ""} onChange={(e) => setF({ ...f, initialStock: Number(e.target.value) })} />
      </Field>
      <Errors list={errors} />
      <PrimaryButton onClick={() => { const e = actions.saveProduct(f); setErrors(e); if (!e.length) done(); }}>Enregistrer</PrimaryButton>
      {initial && <button onClick={() => { if (confirm("Retirer ce produit ?")) { actions.deleteProduct(initial.id); done(); } }} className="w-full py-2 text-sm font-semibold text-danger">Retirer ce produit</button>}
    </div>
  );
}
