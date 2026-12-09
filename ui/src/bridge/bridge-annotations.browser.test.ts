import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { afterEach, describe, expect, it } from "vitest";
import * as bridge from "./index";

interface Call {
  readonly command: string;
  readonly args: unknown;
}

function recordCalls(answer: unknown = null): Call[] {
  const calls: Call[] = [];
  mockIPC((command, args) => {
    calls.push({ command, args });
    return answer;
  });
  return calls;
}

afterEach(() => clearMocks());

const TEXT = "# Note\n\n😀 un mot ici\n";

describe("pont vers Rust : les annotations d'une note", () => {
  it("lit les annotations du texte montré", async () => {
    const read = { annotable: true, annotations: [] };
    const calls = recordCalls(read);
    expect(await bridge.readAnnotations(TEXT)).toEqual(read);
    expect(calls).toEqual([{ command: "read_annotations", args: { text: TEXT } }]);
  });

  it("demande la cible d'une sélection, en positions UTF-16", async () => {
    const target = { kind: "new", from: 11, to: 17 };
    const calls = recordCalls(target);
    expect(await bridge.annotationTarget(TEXT, 10, 18)).toEqual(target);
    expect(calls).toEqual([
      { command: "annotation_target", args: { text: TEXT, from: 10, to: 18 } },
    ]);
  });

  it("annote la sélection avec le texte de l'annotation", async () => {
    const outcome = {
      kind: "changed",
      id: "a-7k2q",
      changes: [{ from: 11, to: 11, insert: "==" }],
    };
    const calls = recordCalls(outcome);
    expect(await bridge.annotateSelection(TEXT, 11, 17, "à voir")).toEqual(outcome);
    expect(calls).toEqual([
      {
        command: "annotate_selection",
        args: { text: TEXT, from: 11, to: 17, remark: "à voir" },
      },
    ]);
  });

  it("change le texte d'une annotation et la supprime par son identifiant", async () => {
    const calls = recordCalls({ kind: "refused", reason: "unknownAnnotation" });
    expect(await bridge.changeAnnotation(TEXT, "a-7k2q", "autre")).toEqual({
      kind: "refused",
      reason: "unknownAnnotation",
    });
    await bridge.removeAnnotation(TEXT, "a-7k2q");
    expect(calls).toEqual([
      { command: "change_annotation", args: { text: TEXT, id: "a-7k2q", remark: "autre" } },
      { command: "remove_annotation", args: { text: TEXT, id: "a-7k2q" } },
    ]);
  });

  it("rend un refus dans la réponse, sans le lever", async () => {
    recordCalls({ kind: "refused", reason: "noSelection" });
    await expect(bridge.annotationTarget(TEXT, 11, 11)).resolves.toEqual({
      kind: "refused",
      reason: "noSelection",
    });
  });
});
