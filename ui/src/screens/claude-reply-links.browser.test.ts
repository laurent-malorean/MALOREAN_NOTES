import { beforeEach, describe, expect, it } from "vitest";
import { followLinks, showReply } from "./claude-reply-links";

let reply: HTMLElement;
let opened: string[];

beforeEach(() => {
  reply = document.createElement("div");
  document.body.replaceChildren(reply);
  opened = [];
  followLinks(reply, (address) => opened.push(address));
});

function click(target: Element) {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

const link = () => reply.querySelector("a") as HTMLAnchorElement;

describe("les liens d'un message de l'assistant", () => {
  it("une adresse web ou de mail s'ouvre hors de l'application, même par un mot en gras du lien", () => {
    for (const address of [
      "https://claude.ai/artifact/x",
      "http://a.fr",
      "mailto:a@b.fr",
      "HTTPS://A.FR",
    ]) {
      showReply(reply, `<p><a href="${address}">voir <strong>ici</strong></a></p>`);
      expect(click(reply.querySelector("strong") as Element).defaultPrevented).toBe(true);
      expect(opened.splice(0)).toEqual([address]);
    }
  });

  it("un autre lien n'ouvre rien et ne fait pas quitter l'application", () => {
    for (const address of [
      "plan.md",
      "file:///etc/hosts",
      "javascript:alert(1)",
      "xhttps://a.fr",
    ]) {
      showReply(reply, `<a href="${address}">lien</a>`);
      expect(click(link()).defaultPrevented).toBe(true);
      expect(link().hasAttribute("title")).toBe(false);
      expect(link().hasAttribute("tabindex")).toBe(false);
    }
    showReply(reply, "<a>lien</a>");
    expect(click(link()).defaultPrevented).toBe(true);
    expect(opened).toEqual([]);
  });

  it("un clic à côté d'un lien est laissé tel quel", () => {
    showReply(reply, '<p>texte <a href="https://a.fr">lien</a></p>');
    expect(click(reply.querySelector("p") as Element).defaultPrevented).toBe(false);
    expect(opened).toEqual([]);
  });

  it("un lien ouvert est atteint par Tab, et montre où il mène", () => {
    showReply(reply, '<a href="https://a.fr/?a=1&amp;b=2">lien</a>');
    expect(link().getAttribute("tabindex")).toBe("0");
    expect(link().title).toBe("https://a.fr/?a=1&b=2");
  });
});
