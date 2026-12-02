import { useState } from "react";
import { addDays, AD_RULES, adStats, CURRENCIES, findRate, weeklyAdCost, type Invoice } from "@/lib/finance";
import type { Demo } from "@/components/demo/store";
import { TODAY, newId, useDraft } from "@/components/demo/store";
import { Empty, Errors, Field, PrimaryButton, Segmented, inputCls } from "@/components/demo/ui";
import { Bar, Block, Chip, Chips, SmallButton, Tag, Verdict, useFmt0 } from "./common";

export const PLATFORMS = ["Meta", "TikTok", "Google", "Snapchat", "Autre"];

export function AdsTab({ demo, onAdd }: { demo: Demo; onAdd: (mode: string) => void }) {
  const { data } = demo;
  const fmt = useFmt0(demo);
  const [days, setDays] = useState(30);
  const from = addDays(TODAY, -(days - 1));
  const s = adStats(data, from, TODAY);
  const weeks = weeklyAdCost(data, TODAY, 6).filter((w, i, all) => w.spend > 0 || all.slice(0, i).some((x) => x.spend > 0));
  const maxW = Math.max(1, ...weeks.map((w) => w.costPerDelivered ?? 0));
  const yesterday = adStats(data, addDays(TODAY, -1), addDays(TODAY, -1)).spend;
  // Tendance : dernière semaine complète comparée à la précédente (la semaine en cours n'est pas finie).
  const done = weeks.slice(0, -1).filter((w) => w.costPerDelivered);
  const last = done.at(-1)?.costPerDelivered;
  const prev = done.at(-2)?.costPerDelivered;
  const trend = last && prev ? Math.round(((last - prev) / prev) * 100) : null;
  const maxCap = Math.max(1, ...s.campaigns.map((c) => Math.max(c.costPerDelivered ?? 0, c.cap ?? 0))) * 1.1;

  if (!s.spend && !data.invoices.some((i) => i.ad)) {
    return (
      <Block title="Publicité" action={<SmallButton primary onClick={() => onAdd("pub")}>+ Dépense pub</SmallButton>}>
        <Empty>Ajoutez vos dépenses pub (par campagne, avec le produit concerné) : Boussole calcule ce que coûte vraiment une vente livrée, et jusqu'où vous pouvez aller.</Empty>
      </Block>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Block
        title={`Pub · ${days} jours`}
        help="Les plateformes comptent les commandes passées. Boussole compte les commandes livrées et payées : c'est ce qui rapporte de l'argent. « Rapporte » = ventes livrées ÷ dépense pub."
        action={<Segmented value={days} onChange={setDays} label="Période" options={[{ value: 7, label: "7 j" }, { value: 30, label: "30 j" }]} />}
      >
        <Chips>
          <Chip label="Dépensé" value={fmt(s.spend)} />
          <Chip label="Coût par livrée" value={s.costPerDelivered === null ? "—" : fmt(s.costPerDelivered)} tone="warning" sub={s.costPerReceived === null ? undefined : `${fmt(s.costPerReceived)} par commande reçue`} />
          <Chip label="Rapporte" value={s.returnPerSpent === null ? "—" : `× ${s.returnPerSpent.toLocaleString("fr-FR")}`} />
          <Chip label="Hier" value={fmt(yesterday)} />
        </Chips>
        {s.missing.length > 0 && <p className="mt-2 text-xs text-danger">{s.missing.join(" ")}</p>}
        <div className="mt-3"><SmallButton primary onClick={() => onAdd("pub")}>+ Dépense pub</SmallButton></div>
      </Block>

      <Block title="Coût par livrée · par semaine" help="Dépense pub de la semaine ÷ commandes livrées la même semaine. La semaine en cours est plus claire : ses commandes ne sont pas toutes livrées. Le pourcentage compare les deux dernières semaines complètes." action={trend !== null && trend !== 0 ? <Tag tone={trend < 0 ? "info" : "warning"}>{trend > 0 ? "+" : ""}{trend} %</Tag> : undefined}>
        {weeks.length === 0 ? <Empty>Pas encore assez de semaines.</Empty> : (
          <div className="flex h-40 items-end gap-2" role="img" aria-label={`Coût par livrée, semaine par semaine : ${weeks.map((w) => (w.costPerDelivered === null ? "pas de vente" : fmt(w.costPerDelivered))).join(", ")}`}>
            {weeks.map((w, i) => {
              const current = i === weeks.length - 1;
              return (
                <div key={w.from} className="flex flex-1 flex-col items-center justify-end gap-1">
                  <span className="font-num text-xs">{w.costPerDelivered === null ? "—" : Math.round(w.costPerDelivered)}</span>
                  <div className={`w-full max-w-10 rounded-t-lg ${current ? "bg-primary/35" : "bg-primary"}`} style={{ height: `${((w.costPerDelivered ?? 0) / maxW) * 100}px` }} />
                  <span className="text-[11px] text-muted-foreground">{current ? "Cette sem." : new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${w.from}T00:00:00Z`))}</span>
                </div>
              );
            })}
          </div>
        )}
      </Block>

      <Block title="Par plateforme">
        {s.platforms.map((p) => (
          <div key={p.platform} className="flex items-center justify-between gap-2 border-t border-border py-2.5 first:border-t-0">
            <span className="font-semibold">{p.platform}</span>
            <span className="text-sm text-muted-foreground"><span className="font-num text-base text-foreground">{fmt(p.spend)}</span> · {p.costPerDelivered === null ? "—" : fmt(p.costPerDelivered)} / livrée</span>
          </div>
        ))}
        {s.billedCurrencies.some((c) => c !== demo.base) && (
          <p className="mt-2 text-xs text-muted-foreground">Une partie est facturée en {s.billedCurrencies.filter((c) => c !== demo.base).join(", ")} : convertie avec le taux que vous avez saisi{data.rates.some((r) => r.demo) ? " (taux fictifs dans l'exemple)" : ""}.</p>
        )}
      </Block>

      <Block
        title="Mes campagnes"
        className="lg:col-span-2"
        help={`Le trait noir est la limite : le coût de pub par vente livrée que le produit peut supporter (prix − marchandise − livraison et retours). Conseil de Boussole, à adapter : « Couper » au-delà de la limite, « Surveiller » au-delà de ${Math.round(AD_RULES.watchAbove * 100)} %, « Augmenter » en dessous de ${Math.round(AD_RULES.growBelow * 100)} %. Pas de conseil sous ${AD_RULES.minDelivered} ventes livrées. Si vous n'indiquez pas la campagne sur vos commandes, les ventes du produit sont réparties entre ses campagnes selon la dépense (marqué « estimé »).`}
      >
        {s.campaigns.length === 0 ? <Empty>Aucune dépense pub sur la période.</Empty> : (
          <ul>
            {s.campaigns.map((c) => {
              const over = c.cap !== null && c.costPerDelivered !== null && c.costPerDelivered > c.cap;
              return (
                <li key={`${c.platform}|${c.campaign}`} className="space-y-1.5 border-t border-border py-3 first:border-t-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{c.campaign}</p>
                      <p className="text-xs text-muted-foreground">{c.platform} · {fmt(c.spend)} · {Math.round(c.delivered)} livrées{c.estimated ? " (estimé)" : ""}</p>
                    </div>
                    <Verdict v={c.verdict} />
                  </div>
                  {c.costPerDelivered !== null && <Bar value={c.costPerDelivered} max={maxCap} limit={c.cap} tone={over ? "danger" : "primary"} />}
                  <p className="text-xs text-muted-foreground">
                    {c.costPerDelivered === null ? "Aucune vente livrée" : `${fmt(c.costPerDelivered)} par livrée`}
                    {c.cap !== null ? ` · limite ${fmt(c.cap)}` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </Block>
    </div>
  );
}

/** Dépense pub : payée par carte, souvent en devise étrangère (taux saisi, jamais deviné). */
export function AdForm({ demo, done }: { demo: Demo; done: () => void }) {
  const { data, base, actions } = demo;
  const shop = data.shop!;
  const known = [...new Map(data.invoices.filter((i) => i.ad).map((i) => [`${i.ad!.platform}|${i.ad!.campaign}`, i.ad!])).values()];
  const [f, setF, clearDraft] = useDraft("pub", {
    platform: known[0]?.platform ?? "Meta",
    campaign: "",
    productId: shop.products.find((p) => !p.archived)?.id ?? "",
    from: addDays(TODAY, -6),
    to: TODAY,
    amount: 0,
    currency: base,
    rate: 0,
    accountId: data.accounts[0]?.id ?? "",
  });
  const [errors, setErrors] = useState<string[]>([]);
  const account = data.accounts.find((a) => a.id === f.accountId);
  const foreign = f.currency !== base;
  const known_rate = foreign ? findRate(data.rates, f.currency, base, f.to) : null;
  const rate = f.rate || known_rate?.rate || 0;
  const pickCampaign = (name: string) => {
    const k = known.find((x) => x.campaign === name);
    setF({ ...f, campaign: name, ...(k ? { platform: k.platform, productId: k.productId ?? f.productId } : {}) });
  };

  const submit = () => {
    const errs: string[] = [];
    if (!f.campaign.trim()) errs.push("Donnez un nom à la campagne.");
    if (!(f.amount > 0)) errs.push("Le montant doit être supérieur à zéro.");
    if (f.to < f.from) errs.push("La période est inversée.");
    if (f.to > TODAY) errs.push("La fin de la période ne peut pas être dans le futur.");
    if (foreign && !(rate > 0)) errs.push(`Indiquez le taux ${f.currency} → ${base} (celui de votre relevé de carte).`);
    if (!account) errs.push("Choisissez le compte débité.");
    setErrors(errs);
    if (errs.length) return;
    const inv: Invoice = {
      id: newId("pub"),
      kind: "fournisseur",
      party: f.platform,
      description: `Pub ${f.campaign.trim()}`,
      category: "Publicité",
      nature: "exploitation",
      currency: f.currency,
      amountHT: f.amount,
      vatAmount: 0,
      issueDate: f.to,
      dueDate: f.to,
      servicePeriod: { start: f.from, end: f.to },
      ad: { platform: f.platform, campaign: f.campaign.trim(), productId: f.productId || undefined },
      ...(foreign ? { economicRate: { rate, date: f.to, source: f.rate ? "Saisie manuelle (relevé de carte)" : known_rate!.source, base } } : {}),
    };
    const paidInAccount = account!.currency === f.currency ? f.amount : Math.round(f.amount * rate * 100) / 100;
    const e = actions.addInvoice(inv, { accountId: account!.id, amount: paidInAccount, settledAmount: account!.currency === f.currency ? undefined : f.amount });
    setErrors(e);
    if (!e.length) {
      clearDraft();
      done();
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Plateforme">
          <select className={inputCls} value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })}>
            {PLATFORMS.map((p) => <option key={p}>{p}</option>)}
          </select>
        </Field>
        <Field label="Campagne">
          <input className={inputCls} list="pub-campagnes" value={f.campaign} onChange={(e) => pickCampaign(e.target.value)} placeholder="Ex. Sérum · vidéo" />
          <datalist id="pub-campagnes">{known.map((k) => <option key={`${k.platform}|${k.campaign}`} value={k.campaign} />)}</datalist>
        </Field>
      </div>
      <Field label="Produit mis en avant" hint="Indispensable pour savoir si la pub est rentable.">
        <select className={inputCls} value={f.productId} onChange={(e) => setF({ ...f, productId: e.target.value })}>
          <option value="">Plusieurs produits / la boutique</option>
          {shop.products.filter((p) => !p.archived).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Du"><input type="date" max={TODAY} className={inputCls} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
        <Field label="Au"><input type="date" max={TODAY} className={inputCls} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
        <Field label="Montant facturé"><input type="number" inputMode="decimal" min={0} className={inputCls} value={f.amount || ""} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} /></Field>
        <Field label="Devise">
          <select className={inputCls} value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value, rate: 0 })}>
            {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
          </select>
        </Field>
      </div>
      {foreign && (
        <Field label={`1 ${f.currency} = combien de ${base} ?`} hint={known_rate && !f.rate ? `Dernier taux connu : ${known_rate.rate.toLocaleString("fr-FR")} (${known_rate.source}). Remplacez-le par celui de votre relevé de carte.` : "Celui de votre relevé de carte, frais compris si possible."}>
          <input type="number" inputMode="decimal" step="0.0001" min={0} className={inputCls} value={f.rate || ""} placeholder={known_rate ? String(known_rate.rate) : ""} onChange={(e) => setF({ ...f, rate: Number(e.target.value) })} />
        </Field>
      )}
      <Field label="Payé depuis">
        <select className={inputCls} value={f.accountId} onChange={(e) => setF({ ...f, accountId: e.target.value })}>
          {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
        </select>
      </Field>
      <Errors list={errors} />
      <PrimaryButton onClick={submit}>Ajouter la dépense pub</PrimaryButton>
    </div>
  );
}
