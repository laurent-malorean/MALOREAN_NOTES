// Le faux de Rust des tests et des parcours joue les mêmes cas que le domaine (`ui/test-support/mind-map-gestures.json`,
// joué côté Rust par `mind_map_contract_tests.rs`) : un faux qui s'écarte de Rust fait échouer l'un des deux.
import { describe, expect, it } from "vitest";
import type { MindMapGestureItem, MindMapItem } from "../bridge";
import shared from "../../test-support/mind-map-gestures.json";
import { playGesture, REFUSED } from "../../test-support/fake-mind-map-gestures";

describe("les gestes de la carte mentale joués par le faux, comme par Rust", () => {
  for (const item of shared.cases) {
    it(item.name, () => {
      const gesture = item.gesture as MindMapGestureItem;
      const start = shared.start as MindMapItem;
      if ("refused" in item) {
        expect(() => playGesture(start, gesture)).toThrow(
          expect.objectContaining({ key: REFUSED }),
        );
        return;
      }
      expect(playGesture(start, gesture)).toEqual(item.expected);
    });
  }
});
