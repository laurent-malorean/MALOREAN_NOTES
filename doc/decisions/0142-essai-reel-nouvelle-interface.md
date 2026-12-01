# 0142 — Essai de l'application réelle rejoué sur la nouvelle interface : un menu des liens orphelin, trois scénarios mis à jour

- **Date** : 2026-12-01
- **Statut** : acceptée
- **Complète** la fiche 0054 (essai de l'application réelle). Fiches voisines : 0071 (menu des liens), 0132 (fenêtre de recherche), 0136 (bulles d'aide), 0137 et 0138 (écrans gauche et haut).

## Contexte

L'essai n'avait pas été rejoué depuis les gros changements d'interface de la semaine. Sur `main`, cinq scénarios échouaient : les trois scénarios des liens, le champ d'étiquettes sur chaque contenu (le projet du CRM), les menus du clic droit (menu d'un onglet : « Fermer tout » et « Renommer… » inatteignables au pointeur) et la fenêtre de recherche (« le fond assombri est montré »).

## Constats

- **Vrai défaut : un menu des liens orphelin.** Une note ouverte puis remplacée par une autre dans la même colonne (`view.setState`) détruit le menu des liens, mais la liste des contenus liables, demandée à Rust avant le remplacement, arrivait après et le rouvrait : un menu sans éditeur vivant, sans aucun moyen de le fermer (Entrée, Échap et la saisie ne l'atteignent plus). Dans l'essai, il restait posé sur la colonne et recouvrait ensuite le champ d'étiquettes d'un projet et les choix du menu d'un onglet : les échecs du champ d'étiquettes et des menus du clic droit n'étaient que ses suites. Corrigé : `destroy()` du menu ferme tout et invalide la liste attendue (`ui/src/editor/links/link-menu.ts`) ; test : « ne laisse pas de menu quand une autre note est montrée avant l'arrivée de la liste » (`link-menu.browser.test.ts`), écrit avant le correctif.
- **Scénario périmé : la fenêtre de recherche.** Le fond assombri est volontairement translucide (`--search-backdrop`, 70 % en sombre) ; le scénario le comptait comme transparent. Il mesure maintenant une teinte qui assombrit (opacité non nulle) et que le fond reçoit le pointeur en bas à gauche de la fenêtre, donc qu'il recouvre l'application.
- **Scénario trop pressé : les liens.** Le scénario tapait `[[` avant que la nouvelle note soit chargée ; le chargement remplaçait ensuite le texte tapé. Il attend que l'éditeur montre le fichier de la note (le défaut ci-dessus l'a révélé).
- **Scénario trop pressé : « Renommer… » d'un CRM.** Une fois sur trois essais, le premier clic droit sur l'onglet d'un CRM n'ouvrait pas de menu. Le scénario retrouve maintenant l'onglet et refait le clic droit (jusqu'à dix fois), et note dans le rapport le nombre de clics droits nécessaires s'il y en a eu plus d'un. Aucun redessin n'a été vu aux deux essais suivants (le scénario réussit du premier clic) : la cause de ce premier échec n'est pas établie.
- **Messages d'échec plus lisibles** : un clic « atteint » ou non dit ce qui recouvre l'élément (`balise.classe < parent`), la fermeture du menu des liens dit le texte et le focus de l'éditeur, la recherche dit la couleur du fond.

## Conséquences

- Essai complet : 35 scénarios réussis sur la nouvelle interface (écran gauche, écran haut, « + Nouveau », recherche en une liste, bulles d'aide, réglages).
- Aucune couleur de la palette n'est touchée.
- Point à décider : si l'échec isolé du premier clic droit sur l'onglet d'un CRM se reproduit hors de l'essai, c'est un défaut à chercher dans le menu de l'onglet ; la nouvelle note du rapport le rend visible.
