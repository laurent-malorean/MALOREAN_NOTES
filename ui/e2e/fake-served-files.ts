// Fichiers de l'espace de travail servis pour de vrai aux parcours : l'adresse d'un fichier de l'espace de travail
// devient celle d'un vrai fichier servi par le serveur des parcours, pour vérifier l'affichage.
//   `servedImages` : `1` (une image de 64 × 40) ou `tall` (300 × 600) ;
//   `servedPdf=1` (lecteur de PDF, fiche 0145) : un PDF devient le PDF d'essai de trois pages.
export function serveFiles(params: URLSearchParams): void {
  const served = { "1": "served-image.png", tall: "served-tall.png" }[
    params.get("servedImages") ?? ""
  ];
  const servedPdf = params.get("servedPdf") === "1";
  if (served === undefined && !servedPdf) return;
  const internals = (
    window as unknown as { __TAURI_INTERNALS__: { convertFileSrc: (path: string) => string } }
  ).__TAURI_INTERNALS__;
  const original = internals.convertFileSrc;
  internals.convertFileSrc = (path) => {
    if (servedPdf && /\.pdf$/i.test(path))
      return `/test-support/essai/lecteur.pdf?path=${encodeURIComponent(path)}`;
    return served === undefined
      ? original(path)
      : `/e2e/${served}?path=${encodeURIComponent(path)}`;
  };
}
