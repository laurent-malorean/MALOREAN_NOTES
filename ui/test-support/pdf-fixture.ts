// Les PDF d'essai du lecteur de PDF (fiche 0145), lus tels quels : `lecteur.pdf` (trois pages de 400 × 533 pixels à 100 %,
// d'un bandeau rouge, vert puis bleu en haut) et `lecteur-protege.pdf` (protégé par le mot de passe « secret »).
import protectedUrl from "./essai/lecteur-protege.pdf?url";
import readerUrl from "./essai/lecteur.pdf?url";

async function bytesAt(address: string): Promise<Uint8Array> {
  return new Uint8Array(await (await fetch(address)).arrayBuffer());
}

export const readerPdf = () => bytesAt(readerUrl);
export const protectedPdf = () => bytesAt(protectedUrl);
