import { Children, type ReactNode } from "react";

/**
 * Tonight / tomorrow / weekend. Tabs on a phone, three columns from 820 px.
 * A server component: native radio buttons pick the panel (arrow keys move between them) and CSS
 * shows it (.do-cols in globals.css), so the home ships no client code for this. A browser without
 * :has() shows all three panels one under the other.
 */
export function DoColumns({ labels, label, children }: { labels: string[]; label: string; children: ReactNode }) {
  const items = Children.toArray(children);
  return (
    <div className="do-cols">
      <fieldset className="do-cols-tabs mb-2 grid gap-2 rounded-[16px] bg-paper-2 p-1 min-[820px]:hidden" style={{ gridTemplateColumns: `repeat(${labels.length}, minmax(0, 1fr))` }}>
        <legend className="sr-only">{label}</legend>
        {labels.map((text, i) => (
          <label key={text} className="relative inline-flex h-12 cursor-pointer items-center justify-center rounded-[12px] px-2 text-sm font-semibold text-ink has-[:checked]:bg-ink has-[:checked]:text-paper has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink">
            <input type="radio" name="do-cols" value={i} defaultChecked={i === 0} data-col={i} className="sr-only" />
            {text}
          </label>
        ))}
      </fieldset>
      <div className={labels.length > 2 ? "grid gap-8 min-[820px]:grid-cols-3" : "grid gap-8 min-[820px]:grid-cols-2"}>
        {items.map((child, i) => (
          <div key={labels[i] ?? i} data-panel={i}>
            {child}
          </div>
        ))}
      </div>
    </div>
  );
}
