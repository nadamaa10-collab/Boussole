import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { AD_VERDICT_LABEL, type AdVerdict } from "@/lib/finance";
import type { Demo } from "@/components/demo/store";
import { Help } from "@/components/demo/ui";

/** Montant arrondi à l'unité, pour des écrans légers. */
export function useFmt0(demo: Demo) {
  const { base, data } = demo;
  return (v: number, currency = base) =>
    new Intl.NumberFormat(data.settings.locale, { style: "currency", currency, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(Math.round(v));
}

export const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)} %`);

/** Bloc de l'écran : un titre court, une aide derrière « ? », le contenu. */
export function Block({ title, help, action, children, className = "" }: { title: ReactNode; help?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5 ${className}`}>
      <header className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[15px] font-semibold">
          {title}
          {help && <Help>{help}</Help>}
        </h3>
        {action}
      </header>
      {children}
    </section>
  );
}

export function BigNumber({ value, sub, tone }: { value: ReactNode; sub?: ReactNode; tone?: "danger" | "success" | "warning" }) {
  const c = tone === "danger" ? "text-danger" : tone === "success" ? "text-success" : tone === "warning" ? "text-[rgb(140_90_10)]" : "";
  return (
    <div>
      <p className={`font-num text-4xl tracking-tight ${c}`}>{value}</p>
      {sub && <p className="mt-0.5 text-sm text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function Chip({ label, value, tone, sub }: { label: ReactNode; value: ReactNode; tone?: "danger" | "success" | "warning"; sub?: ReactNode }) {
  const c = tone === "danger" ? "text-danger" : tone === "success" ? "text-success" : tone === "warning" ? "text-[rgb(140_90_10)]" : "";
  return (
    <div className="min-w-0 rounded-xl bg-background p-3">
      <p className="truncate text-xs text-muted-foreground">{label}</p>
      <p className={`font-num text-xl ${c}`}>{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function Chips({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  const c = cols === 4 ? "grid-cols-2 sm:grid-cols-4" : cols === 3 ? "grid-cols-3" : "grid-cols-2";
  return <div className={`grid gap-2 ${c}`}>{children}</div>;
}

const VERDICT_CLS: Record<AdVerdict, string> = {
  augmenter: "bg-primary/10 text-primary",
  garder: "bg-muted text-foreground",
  surveiller: "bg-warning/15 text-[rgb(140_90_10)]",
  couper: "bg-danger text-white",
  pas_assez: "bg-muted text-muted-foreground",
  inconnu: "bg-muted text-muted-foreground",
};

export function Verdict({ v }: { v: AdVerdict }) {
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${VERDICT_CLS[v]}`}>{AD_VERDICT_LABEL[v]}</span>;
}

export function Tag({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "danger" | "warning" | "success" | "info" }) {
  const cls = {
    neutral: "bg-muted text-foreground",
    danger: "bg-danger text-white",
    warning: "bg-warning/15 text-[rgb(140_90_10)]",
    success: "bg-success/10 text-success",
    info: "bg-primary/10 text-primary",
  }[tone];
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${cls}`}>{children}</span>;
}

/** Barre de progression, avec un trait pour la limite si elle est donnée. */
export function Bar({ value, max, limit, tone = "primary" }: { value: number; max: number; limit?: number | null; tone?: "primary" | "danger" }) {
  const w = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const l = limit && max > 0 ? Math.min(100, (limit / max) * 100) : null;
  return (
    <div className="relative h-2.5 rounded-full bg-background" aria-hidden="true">
      <div className={`h-2.5 rounded-full ${tone === "danger" ? "bg-danger" : "bg-primary"}`} style={{ width: `${w}%` }} />
      {l !== null && <div className="absolute -top-1 h-[18px] w-0.5 bg-foreground" style={{ left: `${l}%` }} />}
    </div>
  );
}

/** Ligne cliquable qui mène vers un autre écran. */
export function LinkRow({ dot, title, detail, onClick }: { dot: "danger" | "warning" | "info"; title: ReactNode; detail?: ReactNode; onClick: () => void }) {
  const c = dot === "danger" ? "bg-danger" : dot === "warning" ? "bg-warning" : "bg-primary";
  return (
    <button onClick={onClick} className="flex min-h-12 w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0">
      <span className={`size-2.5 shrink-0 rounded-full ${c}`} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        {detail && <span className="block text-xs text-muted-foreground">{detail}</span>}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  );
}

export function SmallButton({ children, onClick, primary, disabled }: { children: ReactNode; onClick: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`min-h-11 rounded-full px-4 text-sm font-semibold disabled:opacity-40 ${primary ? "bg-primary text-primary-foreground" : "border border-primary text-primary"}`}
    >
      {children}
    </button>
  );
}
