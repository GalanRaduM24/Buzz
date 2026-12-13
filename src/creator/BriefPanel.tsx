import type { ReactNode } from "react";
import { ProvenanceTag } from "../components/states";
import { PanelHeader } from "./Analytics";
import { useCreator } from "./store";
import type { Brief } from "./globalRecords";

/** The prewritten briefing of the selected DEMO roster talent, if any. */
export function useBrief(): Brief["sections"] | null {
  const data = useCreator((s) => s.data) as { brief?: Brief | null } | null;
  return data?.brief?.sections ?? null;
}

/** Compact editorial panel for prewritten (not generated here) AI text. */
export function BriefPanel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="ns-brief-panel">
      <PanelHeader title={title} meta="Prewritten AI briefing" />
      <div className="ns-brief-body">{children}</div>
      <ProvenanceTag p="prewritten" />
    </section>
  );
}

export function BriefRow({ label, text }: { label: string; text?: string }) {
  if (!text) return null;
  return (
    <div className="ns-brief-row">
      <span className="ns-eyebrow">{label}</span>
      <p>{text}</p>
    </div>
  );
}

/** Suggested watchlist only: no scan was run for the demo dataset. */
export function Watchlist({ b }: { b: Brief["sections"] }) {
  const p = b["internet-pulse"];
  return (
    <BriefPanel title="Suggested watchlist">
      <span className="ns-tag">Not scanned</span>
      <p>{p.brief}</p>
      <ul className="ns-watchlist">
        {p.watchQueries.map((q) => (
          <li key={q}>{q}</li>
        ))}
      </ul>
      <BriefRow label="Research question" text={p.watchQuestion} />
    </BriefPanel>
  );
}
