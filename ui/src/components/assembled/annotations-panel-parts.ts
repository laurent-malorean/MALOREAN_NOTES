// Les morceaux du panneau des annotations (`annotations-panel.ts`) qui ne dépendent d'aucun état : le cadre commun d'une
// carte d'annotation et la remise en ordre de la liste sans déplacer ce qui est déjà à sa place.
import { t } from "../../i18n";
import { quote } from "../../state/annotations";
import { iconButton } from "../base/button";
import { h } from "../base/element";
import { appIcon } from "../base/icon";
import { reachable } from "../base/reachable";

/** Remet les enfants de `parent` dans l'ordre voulu en ne déplaçant que ce qui n'est pas à sa place (le focus reste). */
export function syncChildren(parent: HTMLElement, wanted: readonly HTMLElement[]): void {
  for (const child of [...parent.children])
    if (!wanted.includes(child as HTMLElement)) child.remove();
  wanted.forEach((element, index) => {
    if (parent.children[index] !== element)
      parent.insertBefore(element, parent.children[index] ?? null);
  });
}

/** Ce que la carte de l'annotation en attente et celle d'une annotation lue ont en commun. */
export function frame(passage: string) {
  const li = h("li", "annotation-item");
  const card = reachable(h("div", "annotation-card"));
  card.setAttribute("role", "group");
  card.setAttribute("aria-label", t("annotations-carte", { passage: quote(passage) }));
  const head = h("div", "annotation-head");
  const cite = h("div", "annotation-quote", t("annotations-citation", { texte: quote(passage) }));
  cite.dir = "auto";
  const remove = iconButton(appIcon("trash"), t("annotations-supprimer"), {
    look: "icon",
    className: "annotation-delete",
  });
  head.append(cite, remove);
  card.append(head);
  li.append(card);
  return { li, card, cite, remove };
}
