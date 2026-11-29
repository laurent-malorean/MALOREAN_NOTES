// Le texte d'une cause dite telle quelle (`erreurs-detail`), pour les faux moteurs et les parcours : sans rien importer de
// `src/` (les parcours tournent dans Node, sans Vite, où le catalogue de textes ne se charge pas).
export const detailText = (detail: string) => ({
  key: "erreurs-detail",
  params: { detail },
});
