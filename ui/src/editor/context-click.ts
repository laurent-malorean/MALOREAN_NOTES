// Le clic du menu contextuel sur Mac : Ctrl+clic ouvre le menu (celui de la sélection, ou celui du Mac), comme le clic
// droit. CodeMirror le prendrait pour un clic ordinaire et, au relâchement du bouton, poserait le curseur là où l'on a
// cliqué : la sélection pour laquelle le menu s'est ouvert serait perdue avant qu'on choisisse (« Annoter », « Corriger »…).
// L'éditeur laisse donc ce clic au moteur, qui ne touche pas à la sélection, comme pour le clic droit.
import { EditorView } from "@codemirror/view";

/** Le bouton principal de la souris. */
const MAIN_BUTTON = 0;

export const contextClick = EditorView.domEventHandlers({
  mousedown: (event) => event.ctrlKey && event.button === MAIN_BUTTON,
});
