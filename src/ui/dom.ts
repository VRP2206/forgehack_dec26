type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown>;

/** A small element builder: h("button", { class: "go", onclick }, "Go"). Text is never parsed as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith("on") && typeof value === "function") el.addEventListener(name.slice(2), value as EventListener);
    else el.setAttribute(name, value === true ? "" : String(value));
  }
  append(el, children);
  return el;
}

function append(el: Element, children: Child[]): void {
  for (const c of children) {
    if (Array.isArray(c)) append(el, c);
    else if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c));
  }
}

export const percent = (p: number) => (p > 0.995 ? "over 99%" : p < 0.01 ? "under 1%" : `${Math.round(p * 100)}%`);
