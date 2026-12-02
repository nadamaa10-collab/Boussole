import { useState } from "react";
import { addDays, forecast, formatDateFr, stockStatus, type Invoice } from "@/lib/finance";
import type { Demo } from "@/components/demo/store";
import { TODAY, newId, useDraft } from "@/components/demo/store";
import { Empty, Errors, Field, PrimaryButton, Row, inputCls } from "@/components/demo/ui";
import { BigNumber, Block, SmallButton, Tag, useFmt0 } from "./common";

export function StockTab({ demo, onAdd }: { demo: Demo; onAdd: (mode: string) => void }) {
  const { data } = demo;
  const shop = data.shop!;
  const fmt = useFmt0(demo);
  const st = stockStatus(data, TODAY);
  const products = shop.products.filter((p) => !p.archived);
  const [sim, setSim] = useState({ productId: st.lines[0]?.product.id ?? "", qty: 0, date: addDays(TODAY, 7) });
  const simProduct = shop.products.find((p) => p.id === sim.productId);
  const simCost = simProduct ? sim.qty * simProduct.unitCost : 0;
  const days = 45;
  const now = forecast(data, { today: TODAY, days });
  const after = forecast(data, { today: TODAY, days, simulations: simCost > 0 ? [{ date: sim.date, label: "Réassort simulé", amount: -simCost }] : [] });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Block
        title="Stock"
        className="lg:col-span-2"
        help="Argent immobilisé dans la marchandise, au prix d'achat. Ce n'est ni de l'argent disponible, ni un bénéfice. « Reste » : au rythme des ventes livrées des 30 derniers jours. Le stock baisse à l'expédition et remonte quand un colis revient."
        action={<SmallButton primary onClick={() => onAdd("stock")}>+ Achat de stock</SmallButton>}
      >
        {st.lines.length === 0 ? <Empty>Ajoutez vos produits et leur stock dans l'onglet Produits.</Empty> : (
          <>
            <BigNumber value={fmt(st.value, shop.currency)} sub={`immobilisés · ${st.units} articles`} />
            <ul className="mt-3 divide-y divide-border">
              {st.lines.map((l) => (
                <li key={l.product.id} className="py-3">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="font-semibold">{l.product.name}</span>
                    {l.qty <= 0 ? <Tag tone="danger">En rupture</Tag>
                      : l.incoming > 0 ? <Tag tone="info">{l.incoming} commandés</Tag>
                      : l.daysLeft !== null && l.daysLeft <= 14 ? <Tag tone="danger">Rupture ≈ {formatDateFr(l.ruptureDate!)}</Tag>
                      : l.daysLeft !== null && l.daysLeft > 45 ? <Tag tone="warning">Stock qui dort</Tag> : null}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <span><span className="block text-xs text-muted-foreground">En stock</span><span className="font-num">{l.qty}</span></span>
                    <span><span className="block text-xs text-muted-foreground">Valeur</span><span className="font-num">{fmt(l.value, shop.currency)}</span></span>
                    <span><span className="block text-xs text-muted-foreground">Reste</span><span className="font-num">{l.daysLeft === null ? "—" : `≈ ${l.daysLeft} j`}</span></span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Block>

      {products.length > 0 && (
        <Block title="Simuler un réassort" help="Ce que deviendrait votre point le plus bas de trésorerie (45 jours) si vous payiez ce réassort à cette date. Rien n'est enregistré.">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Produit">
              <select className={inputCls} value={sim.productId} onChange={(e) => setSim({ ...sim, productId: e.target.value })}>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="Quantité"><input type="number" inputMode="numeric" min={0} className={inputCls} value={sim.qty || ""} onChange={(e) => setSim({ ...sim, qty: Number(e.target.value) })} /></Field>
            <Field label="Payé le"><input type="date" min={TODAY} className={inputCls} value={sim.date} onChange={(e) => setSim({ ...sim, date: e.target.value || TODAY })} /></Field>
          </div>
          {now.available && (
            <div className="mt-3">
              <Row label="Coût" value={simCost ? `− ${fmt(simCost, shop.currency)}` : "—"} />
              <Row label="Plus bas actuel" value={fmt(now.min!.balance)} />
              <Row strong label="Plus bas avec ce réassort" value={fmt(after.min!.balance)} tone={after.min!.balance < 0 ? "danger" : undefined} hint={after.min!.balance < 0 ? `Découvert le ${formatDateFr(after.firstNegative!.date)}` : undefined} />
            </div>
          )}
        </Block>
      )}
    </div>
  );
}

/** Achat de stock : l'argent sort, mais ce n'est pas une charge (la marchandise compte à la livraison). */
export function StockForm({ demo, done }: { demo: Demo; done: () => void }) {
  const { data, actions } = demo;
  const shop = data.shop!;
  const products = shop.products.filter((p) => !p.archived);
  const [f, setF, clearDraft] = useDraft("achat-stock", {
    supplier: "",
    productId: products[0]?.id ?? "",
    qty: 0,
    unitCost: products[0]?.unitCost ?? 0,
    issueDate: TODAY,
    received: TODAY,
    dueDate: TODAY,
    paidNow: true,
    accountId: data.accounts[0]?.id ?? "",
    updateCost: true,
  });
  const [errors, setErrors] = useState<string[]>([]);
  const fmt = useFmt0(demo);
  if (!products.length) return <Empty>Ajoutez d'abord un produit (onglet Produits).</Empty>;
  const product = products.find((p) => p.id === f.productId)!;
  const total = Math.round(f.qty * f.unitCost * 100) / 100;

  const submit = () => {
    if (!(f.qty > 0)) return setErrors(["Indiquez la quantité achetée."]);
    if (!f.supplier.trim()) return setErrors(["Indiquez le fournisseur."]);
    const inv: Invoice = {
      id: newId("stock"),
      kind: "fournisseur",
      party: f.supplier.trim(),
      description: `${f.qty} × ${product.name}`,
      category: "Achat de stock",
      nature: "stock",
      currency: shop.currency,
      amountHT: total,
      vatAmount: 0,
      issueDate: f.issueDate,
      dueDate: f.paidNow ? f.issueDate : f.dueDate < f.issueDate ? f.issueDate : f.dueDate,
      stockDate: f.received,
      stockItems: [{ productId: product.id, qty: f.qty }],
    };
    const newCost = f.updateCost && f.unitCost !== product.unitCost;
    const e = actions.addInvoice(inv, f.paidNow ? { accountId: f.accountId, amount: total } : undefined, [], (d) =>
      newCost && d.shop ? { ...d, shop: { ...d.shop, products: d.shop.products.map((p) => (p.id === product.id ? { ...p, unitCost: f.unitCost } : p)) } } : d,
    );
    setErrors(e);
    if (e.length) return;
    clearDraft();
    done();
  };

  return (
    <div className="space-y-4">
      <Field label="Fournisseur"><input className={inputCls} value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Produit">
          <select className={inputCls} value={f.productId} onChange={(e) => { const p = products.find((x) => x.id === e.target.value)!; setF({ ...f, productId: p.id, unitCost: p.unitCost }); }}>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Quantité"><input type="number" inputMode="numeric" min={1} className={inputCls} value={f.qty || ""} onChange={(e) => setF({ ...f, qty: Number(e.target.value) })} /></Field>
        <Field label={`Prix d'achat unitaire (${shop.currency})`}><input type="number" inputMode="decimal" min={0} className={inputCls} value={f.unitCost || ""} onChange={(e) => setF({ ...f, unitCost: Number(e.target.value) })} /></Field>
        <Field label="Reçu (ou attendu) le" hint="Le stock augmente à cette date."><input type="date" className={inputCls} value={f.received} onChange={(e) => setF({ ...f, received: e.target.value })} /></Field>
      </div>
      <p className="text-right text-sm">Total : <span className="font-num text-lg">{fmt(total, shop.currency)}</span></p>
      {f.unitCost !== product.unitCost && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-5" checked={f.updateCost} onChange={(e) => setF({ ...f, updateCost: e.target.checked })} /> Utiliser ce prix d'achat pour les prochaines commandes
        </label>
      )}
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5" checked={f.paidNow} onChange={(e) => setF({ ...f, paidNow: e.target.checked })} /> Déjà payé
      </label>
      {f.paidNow ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Payé le"><input type="date" max={TODAY} className={inputCls} value={f.issueDate} onChange={(e) => setF({ ...f, issueDate: e.target.value })} /></Field>
          <Field label="Depuis">
            <select className={inputCls} value={f.accountId} onChange={(e) => setF({ ...f, accountId: e.target.value })}>
              {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Commandé le"><input type="date" max={TODAY} className={inputCls} value={f.issueDate} onChange={(e) => setF({ ...f, issueDate: e.target.value })} /></Field>
          <Field label="À payer le"><input type="date" className={inputCls} value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></Field>
        </div>
      )}
      <p className="text-xs text-muted-foreground">Un achat de stock fait sortir de l'argent, mais ce n'est pas une charge : la marchandise est comptée quand elle est livrée au client.</p>
      <Errors list={errors} />
      <PrimaryButton onClick={submit}>Ajouter l'achat</PrimaryButton>
    </div>
  );
}
