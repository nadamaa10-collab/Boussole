import { useMemo, useState } from "react";
import { Pencil, Plus, Search } from "lucide-react";
import {
  addDays,
  carrierBalances,
  formatDateFr,
  ORDER_STATUS_LABEL,
  orderFunnel,
  orderValue,
  remittanceExpected,
  type Carrier,
  type OrderItem,
  type OrderStatus,
  type ShopOrder,
} from "@/lib/finance";
import type { Demo } from "@/components/demo/store";
import { TODAY, newId, useDraft } from "@/components/demo/store";
import { Empty, Errors, Field, PrimaryButton, Segmented, Sheet, inputCls } from "@/components/demo/ui";
import { Bar, Block, Chip, Chips, SmallButton, Tag, pct, useFmt0 } from "./common";

const shortDate = (d: string) => formatDateFr(d);

function itemsLabel(demo: Demo, o: ShopOrder) {
  const names = new Map(demo.data.shop!.products.map((p) => [p.id, p.name]));
  return o.items.map((i) => `${names.get(i.productId) ?? "?"}${i.qty > 1 ? ` ×${i.qty}` : ""}`).join(", ");
}

export function OrdersTab({ demo, onAdd }: { demo: Demo; onAdd: (mode: string) => void }) {
  const { data } = demo;
  const shop = data.shop!;
  const fmt = useFmt0(demo);
  const fun = orderFunnel(shop, addDays(TODAY, -29), TODAY);
  const balances = carrierBalances(shop, TODAY);
  const [editing, setEditing] = useState<ShopOrder | null>(null);
  const [carrier, setCarrier] = useState<Carrier | "new" | null>(null);
  const [remit, setRemit] = useState<string | null>(null);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Block title="Commandes · 30 jours" help="Les commandes reçues ces 30 derniers jours, et où elles en sont aujourd'hui. Taux de livraison : colis livrés ÷ colis arrivés au bout (livrés ou refusés).">
        <div className="space-y-2.5">
          {[
            ["Reçues", fun.received],
            ["Confirmées", fun.confirmed],
            ["Expédiées", fun.shipped],
            ["Livrées et payées", fun.delivered],
          ].map(([l, v]) => (
            <div key={l as string}>
              <div className="mb-1 flex justify-between text-sm"><span>{l}</span><span className="font-num">{v}</span></div>
              <Bar value={v as number} max={fun.received} />
            </div>
          ))}
        </div>
        <div className="mt-3"><Chips>
          <Chip label="Taux de livraison" value={pct(fun.deliveryRate)} />
          <Chip label="Retours" value={fun.returned} tone={fun.returned ? "danger" : undefined} />
        </Chips></div>
      </Block>

      <Block
        title="Chez les livreurs"
        help="Argent encaissé par vos livreurs, pas encore reversé. Il est compté frais déduits. Il n'entre sur votre compte qu'au reversement."
        action={<button onClick={() => setCarrier("new")} className="inline-flex items-center gap-1 text-sm font-semibold text-primary"><Plus className="size-4" /> Livreur</button>}
      >
        {balances.length === 0 && <Empty>Ajoutez votre premier livreur : ses frais par colis et son délai de reversement.</Empty>}
        <ul className="space-y-3">
          {balances.map((b) => (
            <li key={b.carrier.id} className="border-t border-border pt-3 first:border-t-0 first:pt-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <button onClick={() => setCarrier(b.carrier)} className="inline-flex items-center gap-1 font-semibold">{b.carrier.name} <Pencil className="size-3.5 text-muted-foreground" aria-label="Modifier" /></button>
                  <p className="text-xs text-muted-foreground">{b.deliveredCount} livrées{b.returnedCount ? ` · ${b.returnedCount} retours` : ""}{b.dueDate ? ` · prévu le ${shortDate(b.dueDate)}` : ""}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="font-num text-lg">{fmt(b.expected, shop.currency)}</span>
                  {b.lateDays > 0 ? <Tag tone="danger">{b.lateDays} j de retard</Tag> : b.orders.length ? <Tag tone="info">À venir</Tag> : null}
                </div>
              </div>
              {b.orders.length > 0 && <div className="mt-2"><SmallButton primary onClick={() => setRemit(b.carrier.id)}>Reversement reçu</SmallButton></div>}
            </li>
          ))}
        </ul>
      </Block>

      <ToProcess demo={demo} onEdit={setEditing} />

      <AllOrders demo={demo} onEdit={setEditing} onAdd={() => onAdd("commande")} />

      <Sheet open={!!editing} onClose={() => setEditing(null)} title="Commande">
        {editing && <OrderForm demo={demo} initial={editing} done={() => setEditing(null)} />}
      </Sheet>
      <Sheet open={!!carrier} onClose={() => setCarrier(null)} title={carrier === "new" ? "Nouveau livreur" : "Livreur"}>
        {carrier && <CarrierForm demo={demo} initial={carrier === "new" ? undefined : carrier} done={() => setCarrier(null)} />}
      </Sheet>
      <Sheet open={!!remit} onClose={() => setRemit(null)} title="Reversement reçu">
        {remit && <RemittanceForm demo={demo} carrierId={remit} done={() => setRemit(null)} />}
      </Sheet>
    </div>
  );
}

/** Commandes à faire avancer, par lots : confirmer, expédier, marquer livrées ou retournées. */
function ToProcess({ demo, onEdit }: { demo: Demo; onEdit: (o: ShopOrder) => void }) {
  const { data, actions, notify } = demo;
  const shop = data.shop!;
  const fmt = useFmt0(demo);
  const groups: { id: OrderStatus; label: string }[] = [
    { id: "a_confirmer", label: "À confirmer" },
    { id: "confirmee", label: "À expédier" },
    { id: "expediee", label: "En route" },
  ];
  const [tab, setTab] = useState<OrderStatus>("a_confirmer");
  const [picked, setPicked] = useState<string[]>([]);
  const [date, setDate] = useState(TODAY);
  const [chosenCarrier, setCarrierId] = useState("");
  // Le livreur choisi, sinon le premier de la liste (même s'il vient d'être ajouté).
  const carrierId = shop.carriers.some((c) => c.id === chosenCarrier) ? chosenCarrier : shop.carriers[0]?.id ?? "";
  const list = shop.orders.filter((o) => o.status === tab).sort((a, b) => a.date.localeCompare(b.date));
  const count = (s: OrderStatus) => shop.orders.filter((o) => o.status === s).length;
  const ids = picked.filter((id) => list.some((o) => o.id === id));
  const move = (status: OrderStatus) => {
    const errs = actions.moveOrders(ids, status, date, carrierId);
    if (errs.length) notify(errs[0]!, "error");
    else setPicked([]);
  };
  const all = ids.length === list.length && list.length > 0;

  return (
    <Block title="À traiter" className="lg:col-span-2">
      <div className="mb-3 overflow-x-auto">
        <Segmented value={tab} onChange={(v) => { setTab(v); setPicked([]); }} label="Étape" options={groups.map((g) => ({ value: g.id, label: `${g.label} (${count(g.id)})` }))} />
      </div>
      {list.length === 0 ? (
        <Empty>Aucune commande à cette étape.</Empty>
      ) : (
        <>
          <label className="mb-2 flex min-h-11 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="size-5" checked={all} onChange={(e) => setPicked(e.target.checked ? list.map((o) => o.id) : [])} /> Tout cocher ({list.length})
          </label>
          <div className="mb-3 flex flex-wrap items-end gap-2">
            {tab !== "a_confirmer" && (
              <label className="text-xs text-muted-foreground">Date
                <input type="date" max={TODAY} value={date} onChange={(e) => setDate(e.target.value || TODAY)} className={`${inputCls} mt-1 py-2`} />
              </label>
            )}
            {tab === "confirmee" && (
              <label className="min-w-40 flex-1 text-xs text-muted-foreground">Livreur
                <select className={`${inputCls} mt-1 py-2`} value={carrierId} onChange={(e) => setCarrierId(e.target.value)}>
                  {shop.carriers.length === 0 && <option value="">Ajoutez d'abord un livreur</option>}
                  {shop.carriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
            )}
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            {tab === "a_confirmer" && <>
              <SmallButton primary disabled={!ids.length} onClick={() => move("confirmee")}>Confirmer ({ids.length})</SmallButton>
              <SmallButton disabled={!ids.length} onClick={() => move("annulee")}>Annuler</SmallButton>
            </>}
            {tab === "confirmee" && <>
              <SmallButton primary disabled={!ids.length || !carrierId} onClick={() => move("expediee")}>Expédier ({ids.length})</SmallButton>
              <SmallButton disabled={!ids.length} onClick={() => move("annulee")}>Annuler</SmallButton>
            </>}
            {tab === "expediee" && <>
              <SmallButton primary disabled={!ids.length} onClick={() => move("livree")}>Livrées ({ids.length})</SmallButton>
              <SmallButton disabled={!ids.length} onClick={() => move("retournee")}>Retournées</SmallButton>
            </>}
          </div>
          <ul className="max-h-80 overflow-y-auto rounded-xl border border-border">
            {list.map((o) => (
              <li key={o.id} className="flex items-center gap-3 border-b border-border px-3 py-2 last:border-b-0">
                <input type="checkbox" className="size-5 shrink-0" aria-label={`Cocher la commande ${itemsLabel(demo, o)}`} checked={picked.includes(o.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, o.id] : picked.filter((x) => x !== o.id))} />
                <button onClick={() => onEdit(o)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-sm font-semibold">{itemsLabel(demo, o)}{o.customer ? ` · ${o.customer}` : ""}</span>
                  <span className="text-xs text-muted-foreground">{shortDate(o.date)}{o.city ? ` · ${o.city}` : ""}{o.carrierId ? ` · ${shop.carriers.find((c) => c.id === o.carrierId)?.name ?? ""}` : ""}</span>
                </button>
                <span className="font-num shrink-0 text-sm">{fmt(orderValue(o), shop.currency)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Block>
  );
}

function AllOrders({ demo, onEdit, onAdd }: { demo: Demo; onEdit: (o: ShopOrder) => void; onAdd: () => void }) {
  const shop = demo.data.shop!;
  const fmt = useFmt0(demo);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"" | OrderStatus>("");
  const [shown, setShown] = useState(15);
  const list = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("fr");
    return shop.orders
      .filter((o) => !status || o.status === status)
      .filter((o) => !s || `${itemsLabel(demo, o)} ${o.customer ?? ""} ${o.city ?? ""} ${o.note ?? ""}`.toLocaleLowerCase("fr").includes(s))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [shop.orders, q, status, demo]);
  return (
    <Block title="Toutes les commandes" className="lg:col-span-2" action={<SmallButton primary onClick={onAdd}>+ Commande</SmallButton>}>
      <div className="mb-3 grid gap-2 sm:grid-cols-2">
        <label className="relative">
          <Search className="absolute left-3 top-3.5 size-4 text-muted-foreground" aria-hidden="true" />
          <input className={`${inputCls} pl-9`} placeholder="Produit, client, ville…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher une commande" />
        </label>
        <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as OrderStatus | "")} aria-label="Filtrer par étape">
          <option value="">Toutes les étapes</option>
          {Object.entries(ORDER_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      {list.length === 0 ? <Empty>Aucune commande.</Empty> : (
        <ul className="divide-y divide-border">
          {list.slice(0, shown).map((o) => (
            <li key={o.id}>
              <button onClick={() => onEdit(o)} className="flex w-full items-center gap-3 py-2.5 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{itemsLabel(demo, o)}</span>
                  <span className="text-xs text-muted-foreground">{shortDate(o.date)}{o.customer ? ` · ${o.customer}` : ""}</span>
                </span>
                <Tag tone={o.status === "livree" ? "success" : o.status === "retournee" ? "danger" : o.status === "annulee" ? "neutral" : "info"}>{ORDER_STATUS_LABEL[o.status]}</Tag>
                <span className="font-num w-20 shrink-0 text-right text-sm">{fmt(orderValue(o), shop.currency)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {list.length > shown && (
        <button onClick={() => setShown(shown + 30)} className="mt-2 min-h-11 w-full rounded-full border border-border text-sm font-semibold">
          Voir plus ({list.length - shown} autres)
        </button>
      )}
    </Block>
  );
}

/* ------------------------------ Formulaires ------------------------------ */

export function OrderForm({ demo, initial, done }: { demo: Demo; initial?: ShopOrder; done: () => void }) {
  const { data, actions } = demo;
  const shop = data.shop!;
  const products = shop.products.filter((p) => !p.archived);
  const editing = !!initial;
  const first = products[0];
  const [f, setF, clearDraft] = useDraft(editing ? null : "commande", {
    date: initial?.date ?? TODAY,
    items: (initial?.items ?? (first ? [{ productId: first.id, qty: 1, unitPrice: first.price, unitCost: first.unitCost }] : [])) as OrderItem[],
    customer: initial?.customer ?? "",
    city: initial?.city ?? "",
    campaign: initial?.campaign ?? "",
    confirmed: initial ? initial.status !== "a_confirmer" : false,
    note: initial?.note ?? "",
  });
  const [errors, setErrors] = useState<string[]>([]);
  const campaigns = [...new Set(data.invoices.filter((i) => i.ad).map((i) => i.ad!.campaign))];
  const setItem = (k: number, p: Partial<OrderItem>) => setF({ ...f, items: f.items.map((it, j) => (j === k ? { ...it, ...p } : it)) });
  const total = f.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const fmt = useFmt0(demo);

  if (!products.length) return <Empty>Ajoutez d'abord un produit (onglet Produits).</Empty>;

  const submit = () => {
    const status: OrderStatus = initial
      ? initial.status === "a_confirmer" && f.confirmed ? "confirmee" : initial.status === "confirmee" && !f.confirmed ? "a_confirmer" : initial.status
      : f.confirmed ? "confirmee" : "a_confirmer";
    const o: ShopOrder = {
      ...(initial ?? { id: newId("cmd") }),
      date: f.date,
      items: f.items,
      customer: f.customer.trim() || undefined,
      city: f.city.trim() || undefined,
      campaign: f.campaign.trim() || undefined,
      note: f.note.trim() || undefined,
      status,
    };
    const errs = actions.saveOrder(o);
    setErrors(errs);
    if (!errs.length) {
      clearDraft();
      done();
    }
  };

  return (
    <div className="space-y-4">
      {initial && (
        <p className="rounded-xl bg-muted p-3 text-sm">
          Étape : <strong>{ORDER_STATUS_LABEL[initial.status]}</strong>
          {initial.shippedDate && ` · expédiée le ${shortDate(initial.shippedDate)}`}
          {initial.deliveredDate && ` · livrée le ${shortDate(initial.deliveredDate)}`}
          {initial.returnedDate && ` · retournée le ${shortDate(initial.returnedDate)}`}
          {initial.remittanceId && " · reversée"}
        </p>
      )}
      {f.items.map((it, k) => (
        <div key={k} className="grid grid-cols-[1fr_4.5rem] gap-2 rounded-2xl border border-border bg-card p-3 sm:grid-cols-[1fr_4.5rem_7rem]">
          <Field label={k === 0 ? "Produit" : `Produit ${k + 1}`}>
            <select className={inputCls} value={it.productId} onChange={(e) => { const p = products.find((x) => x.id === e.target.value)!; setItem(k, { productId: p.id, unitPrice: p.price, unitCost: p.unitCost }); }}>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Qté">
            <input type="number" inputMode="numeric" min={1} className={inputCls} value={it.qty || ""} onChange={(e) => setItem(k, { qty: Number(e.target.value) })} />
          </Field>
          <Field label="Prix unitaire">
            <input type="number" inputMode="decimal" min={0} className={inputCls} value={it.unitPrice} onChange={(e) => setItem(k, { unitPrice: Number(e.target.value) })} />
          </Field>
          {f.items.length > 1 && <button type="button" onClick={() => setF({ ...f, items: f.items.filter((_, j) => j !== k) })} className="col-span-full text-left text-sm text-danger">Retirer ce produit</button>}
        </div>
      ))}
      <button type="button" onClick={() => setF({ ...f, items: [...f.items, { productId: first!.id, qty: 1, unitPrice: first!.price, unitCost: first!.unitCost }] })} className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
        <Plus className="size-4" /> Autre produit
      </button>
      <p className="text-right text-sm">Total : <span className="font-num text-lg">{fmt(total, shop.currency)}</span></p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Reçue le"><input type="date" max={TODAY} className={inputCls} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Client (facultatif)"><input className={inputCls} value={f.customer} onChange={(e) => setF({ ...f, customer: e.target.value })} /></Field>
        <Field label="Ville (facultatif)"><input className={inputCls} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
        <Field label="Campagne pub" hint="Si vous la connaissez.">
          <input className={inputCls} list="campagnes" value={f.campaign} onChange={(e) => setF({ ...f, campaign: e.target.value })} />
          <datalist id="campagnes">{campaigns.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
      </div>
      {(!initial || initial.status === "a_confirmer" || initial.status === "confirmee") && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-5" checked={f.confirmed} onChange={(e) => setF({ ...f, confirmed: e.target.checked })} /> Déjà confirmée avec le client
        </label>
      )}
      <Errors list={errors} />
      <PrimaryButton onClick={submit}>{editing ? "Enregistrer" : "Ajouter la commande"}</PrimaryButton>
      {initial && !initial.remittanceId && (
        <button onClick={() => { if (confirm("Supprimer cette commande ?")) { actions.deleteOrder(initial.id); done(); } }} className="w-full py-2 text-sm font-semibold text-danger">Supprimer la commande</button>
      )}
      {initial && initial.status !== "a_confirmer" && !initial.remittanceId && (
        <button onClick={() => { actions.moveOrders([initial.id], "a_confirmer"); done(); }} className="w-full py-1 text-sm text-muted-foreground">Revenir à « À confirmer »</button>
      )}
    </div>
  );
}

export function CarrierForm({ demo, initial, done }: { demo: Demo; initial?: Carrier; done: () => void }) {
  const { data, actions } = demo;
  const [f, setF] = useState<Carrier>(initial ?? { id: newId("liv"), name: "", shippingFee: 0, returnFee: 0, remitDelayDays: 7, accountId: data.accounts[0]?.id ?? "" });
  const [errors, setErrors] = useState<string[]>([]);
  const cur = data.shop!.currency;
  return (
    <div className="space-y-4">
      <Field label="Nom"><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex. la société de livraison" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Frais par colis (${cur})`} hint="Retenus sur chaque colis livré ou refusé."><input type="number" inputMode="decimal" min={0} className={inputCls} value={f.shippingFee} onChange={(e) => setF({ ...f, shippingFee: Number(e.target.value) })} /></Field>
        <Field label={`Frais de retour (${cur})`} hint="En plus, pour un colis refusé."><input type="number" inputMode="decimal" min={0} className={inputCls} value={f.returnFee} onChange={(e) => setF({ ...f, returnFee: Number(e.target.value) })} /></Field>
        <Field label="Reverse après (jours)" hint="Délai habituel après la livraison."><input type="number" inputMode="numeric" min={0} className={inputCls} value={f.remitDelayDays} onChange={(e) => setF({ ...f, remitDelayDays: Number(e.target.value) })} /></Field>
        <Field label="Sur le compte">
          <select className={inputCls} value={f.accountId} onChange={(e) => setF({ ...f, accountId: e.target.value })}>
            {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
      </div>
      <p className="text-xs text-muted-foreground">Vérifiez ces frais sur votre contrat ou vos relevés : Boussole ne les devine pas. Un changement de tarif ne touche pas les colis déjà expédiés.</p>
      <Errors list={errors} />
      <PrimaryButton onClick={() => { const e = actions.saveCarrier(f); setErrors(e); if (!e.length) done(); }}>Enregistrer</PrimaryButton>
    </div>
  );
}

export function RemittanceForm({ demo, carrierId: initialCarrier, done }: { demo: Demo; carrierId?: string; done: () => void }) {
  const { data, actions } = demo;
  const shop = data.shop!;
  const fmt = useFmt0(demo);
  const [carrierId, setCarrierId] = useState(initialCarrier ?? shop.carriers[0]?.id ?? "");
  const bal = carrierBalances(shop, TODAY).find((b) => b.carrier.id === carrierId);
  const pending = bal?.orders ?? [];
  const [picked, setPicked] = useState<string[] | null>(null);
  const ids = picked ?? pending.map((o) => o.id);
  const expected = remittanceExpected(shop, ids);
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState(TODAY);
  const [accountId, setAccountId] = useState(bal?.carrier.accountId ?? data.accounts[0]?.id ?? "");
  const [errors, setErrors] = useState<string[]>([]);
  const value = amount ?? expected;
  const gap = Math.round((value - expected) * 100) / 100;
  if (!shop.carriers.length) return <Empty>Ajoutez d'abord un livreur (onglet Commandes).</Empty>;

  return (
    <div className="space-y-4">
      <Field label="Livreur">
        <select className={inputCls} value={carrierId} onChange={(e) => { setCarrierId(e.target.value); setPicked(null); setAmount(null); }}>
          {shop.carriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      {pending.length === 0 ? <Empty>Aucune commande livrée en attente de reversement pour ce livreur.</Empty> : (
        <>
          <p className="text-sm font-semibold">Commandes réglées par ce reversement</p>
          <ul className="max-h-56 overflow-y-auto rounded-xl border border-border">
            {pending.map((o) => (
              <li key={o.id} className="flex items-center gap-3 border-b border-border px-3 py-2 last:border-b-0">
                <input type="checkbox" className="size-5" aria-label={`Inclure ${itemsLabel(demo, o)}`} checked={ids.includes(o.id)} onChange={(e) => { setAmount(null); setPicked(e.target.checked ? [...ids, o.id] : ids.filter((x) => x !== o.id)); }} />
                <span className="min-w-0 flex-1 truncate text-sm">{itemsLabel(demo, o)} <span className="text-xs text-muted-foreground">· {o.status === "livree" ? `livrée le ${shortDate(o.deliveredDate!)}` : "retour"}</span></span>
                <span className="font-num text-sm">{o.status === "livree" ? fmt(orderValue(o), shop.currency) : "—"}</span>
              </li>
            ))}
          </ul>
          <Chips>
            <Chip label="Attendu (frais déduits)" value={fmt(expected, shop.currency)} />
            <Chip label="Écart" value={gap ? fmt(gap, shop.currency) : "aucun"} tone={gap < 0 ? "danger" : undefined} />
          </Chips>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Montant reçu"><input type="number" inputMode="decimal" className={inputCls} value={value} onChange={(e) => setAmount(Number(e.target.value))} /></Field>
            <Field label="Reçu le"><input type="date" max={TODAY} className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          </div>
          <Field label="Sur le compte">
            <select className={inputCls} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
          {gap !== 0 && <p className="text-xs text-muted-foreground">L'écart sera compté à part dans votre rentabilité (« Écarts sur reversements »).</p>}
          <Errors list={errors} />
          <PrimaryButton onClick={() => { const e = actions.addRemittance({ id: newId("rev"), carrierId, date, accountId, orderIds: ids, amount: value }); setErrors(e); if (!e.length) done(); }}>Enregistrer le reversement</PrimaryButton>
        </>
      )}
      <RecentRemittances demo={demo} carrierId={carrierId} />
    </div>
  );
}

function RecentRemittances({ demo, carrierId }: { demo: Demo; carrierId: string }) {
  const shop = demo.data.shop!;
  const fmt = useFmt0(demo);
  const list = shop.remittances.filter((r) => r.carrierId === carrierId).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  if (!list.length) return null;
  return (
    <details className="rounded-xl bg-muted/50 p-3 text-sm">
      <summary className="cursor-pointer font-semibold">Derniers reversements</summary>
      <ul className="mt-2 space-y-1">
        {list.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-2">
            <span>{shortDate(r.date)} · {r.orderIds.length} commandes</span>
            <span className="flex items-center gap-2">
              <span className="font-num">{fmt(r.amount, shop.currency)}</span>
              <button onClick={() => confirm("Supprimer ce reversement ? Les commandes redeviendront à recevoir.") && demo.actions.deleteRemittance(r.id)} className="text-xs font-semibold text-danger">Supprimer</button>
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
