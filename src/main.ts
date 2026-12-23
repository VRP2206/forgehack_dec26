import "@fontsource/andika/latin-400.css";
import "@fontsource/andika/latin-700.css";
import "@fontsource/gochi-hand/latin-400.css";
import "./style.css";
import { checkPage } from "./ui/check.ts";
import { classPage } from "./ui/class.ts";
import { h } from "./ui/dom.ts";
import { howPage } from "./ui/how.ts";
import { tryPage } from "./ui/try.ts";
import { Reader } from "./vision/reader.ts";

const PAGES: Record<string, [title: string, make: (reader: Reader) => HTMLElement]> = {
  "": ["Try it", tryPage],
  check: ["Check a worksheet", checkPage],
  class: ["Your class", classPage],
  how: ["How it works", howPage],
};

const app = document.querySelector("#app")!;
const main = h("main", { id: "main", tabindex: -1 });
const links = Object.entries(PAGES).map(([slug, [title]]) => h("a", { href: `#${slug}` }, title));
app.append(
  h("header", null, h("a", { class: "brand", href: "#" }, "Regroup"), h("nav", { "aria-label": "Main" }, links)),
  main,
  h("footer", null, h("p", null, "Regroup runs in this browser. Photos and answers are never sent anywhere.")),
);

async function start() {
  let reader: Reader;
  try {
    reader = await Reader.load(`${import.meta.env.BASE_URL}model/`);
  } catch {
    main.append(h("p", { class: "note" }, "The handwriting reader did not load. Check your connection and reload the page."));
    return;
  }
  let first = true;
  const route = () => {
    const slug = location.hash.slice(1);
    const [title, make] = PAGES[slug] ?? PAGES[""]!;
    links.forEach((a) => (a.getAttribute("href") === `#${slug}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    main.replaceChildren(make(reader));
    document.title = slug ? `${title} | Regroup` : "Regroup: find the rule behind wrong subtraction answers";
    if (!first) {
      scrollTo(0, 0);
      main.focus({ preventScroll: true });
    }
    first = false;
  };
  addEventListener("hashchange", route);
  route();
}
void start();
