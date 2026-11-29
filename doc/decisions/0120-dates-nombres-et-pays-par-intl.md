# 0120 — Dates, nombres, tri et noms de pays : par `Intl`, sauf le français des pays

Date : 29/11/2026. Spécification : `doc/specs/multilingue.md` (§ 4.2). Complète la fiche 0110 (« Dates, nombres, noms de pays : par `Intl` du WebView »).

## Contexte

Les migrations vers le catalogue ont laissé en dur ce qui dépend de la langue sans être un texte : les noms des mois et des jours de la semaine (trois tableaux), le « 1er » (quatre endroits), la mise en forme de la date d'un événement, les locales `fr-FR` et `fr` des formateurs, des tris et d'une majuscule, et les 249 noms de pays français du domaine.

## Décision : dates, nombres, tri

- Un seul module, `ui/src/i18n/dates.ts`, suit `currentLanguage()` : `monthName` et `weekdayName` (longs, abrégés, initiale), `dateText` (n'importe quelle option d'`Intl.DateTimeFormat`), `longDateText` (idem, avec le jour du mois dit par la langue), `numberText`, `compareText` (ordre alphabétique de la langue), `upperFirst` et `lowerCase`. Un formateur est gardé par langue et par options : il coûte cher à construire.
- Le français reste identique, mesuré dans le moteur de la fenêtre (WebKit) et dans Node : mois (« janv. », « févr. », « sept. »…), jours, date courte `05/11/2026 09:07`, nombre `1 234 567,5` (espace fine insécable U+202F, comme l'ancien `fr-FR`), ordre alphabétique de l'ancien `localeCompare(…, "fr")`. Les tests d'avant passent sans changement de texte ; `ui/src/i18n/dates.browser.test.ts` rejoue ces textes dans WebKit.
- **Écart d'`Intl` : le « 1er ».** `Intl` écrit « 1 novembre 2026 ». Le jour du mois passe donc par le catalogue : `commun-jour-du-mois`, qui choisit par catégorie d'ordinal (`one`, `two`, `few`, `other`, calculée par `Intl.PluralRules`, car Fluent ne choisit pas par ordinal). En français seul le 1 est « 1er » ; l'anglais écrira « 1st », « 2nd », « 21st ». Une langue qui n'a pas cette clé retombe sur le français (« March 1er ») : la clé doit être dans chaque langue (le contrôle de la CI le refuse).
- **La date d'un événement** (« 5 – 11 octobre 2026 », « 30 janvier – 2 février 2027 ») s'assemble par six textes du catalogue (`agenda-date-…`, `locales/fr/agenda.ftl`) : l'ordre des morceaux change d'une langue à l'autre (« October 5 – 11, 2026 »). `Intl.DateTimeFormat.formatRange` n'est pas utilisé : il écrit « 5–11 octobre 2026 » (tiret court sans espaces), pas le texte d'avant.
- **Les majuscules** : un nom de mois ou de jour garde la casse que la langue lui donne (minuscule en français et en portugais, majuscule en anglais) ; une majuscule demandée (« Lundi », « Février ») passe par `upperFirst`. Ce n'est plus un `toLowerCase` écrit pour le français.
- Un contrôle de lint interdit hors de `ui/src/i18n/` : `new Intl.…`, `localeCompare` avec une langue, `toLocaleUpperCase`/`toLocaleLowerCase` avec une langue, `toLocaleDateString`/`toLocaleString`. Trois fichiers des réglages (`settings-view.ts`, `index-status.ts`, `meaning.ts`) y échappent encore, le temps que le module réglages passe par `numberText` ; ils sont nommés dans `ui/eslint.config.js`.
- **Les fichiers de l'utilisateur ne changent pas.** Les dates que Rust écrit et celles que l'interface passe à Rust restent en `AAAA-MM-JJ` ou dans le format décrit sous `doc/format/` ; leurs textes en français (titre de la note du jour, jour d'une entrée de cahier) relèvent de la tâche des textes écrits dans les fichiers. `entryDayLabel` n'est que le message au-dessus de la zone de saisie. Une exception voulue : la commande « Insérer la date du jour » écrit, comme une frappe de l'utilisateur, la date en toutes lettres dans la langue de l'interface ; ce n'est pas un format documenté.
- **Hors de cette fiche** : la date « JJ/MM/AAAA » du sélecteur de date et du champ de date (`formatDate`, `parseDate`) : format de saisie, lecture et écriture liées, à décider avec l'ordre jour-mois (étape 2) ; le premier jour de la semaine (lundi partout) ; les durées « dans 2 h » (déjà dans le catalogue).

## Décision : noms de pays

**À quoi servent les noms** (mesuré dans le code) :

- *affichage* : le champ « Pays » de la bande d'un événement (liste de 249 pays, filtrée en tapant sur le nom) et le résumé « Lisbonne, Portugal » ;
- *reconnaissance* : la recherche d'un événement (Rust, `agenda_12/event.rs`) lit le nom du pays dans le texte cherché ; la saisie dans le champ se compare au nom en interface ;
- *outils des IA* : `country_name` dans la réponse de l'outil MCP des événements ;
- *jamais dans les fichiers* : un événement ne garde que le code (`pays: DE`, `doc/format/agenda-12.md` § 6.1) ; changer de langue ne touche aucun fichier.

**Ce qu'`Intl.DisplayNames` écrit en français, mesuré** (région, langue `fr`, les 249 noms comparés à ceux du domaine) : 18 noms différents dans Node 22 (ICU 76.1, CLDR 46) et 18 autres, pas les mêmes, dans WebKit de Playwright, par exemple « Birmanie » devient « Myanmar (Birmanie) », « Côte d'Ivoire » prend une apostrophe typographique, « Congo » devient « Congo-Brazzaville », « Chine » devient « Chine continentale » (WebKit), « Hong Kong » devient « R.A.S. chinoise de Hong Kong » (Node). Le français ne serait donc ni identique, ni le même d'un Mac à l'autre.

**Choix** :

- Les 249 noms français restent dans le domaine (`country_names.rs`) : ils servent la recherche de Rust et les outils des IA, et sont la langue de référence.
- L'interface les montre tels quels en français (`ui/src/i18n/countries.ts`, `countryName`) : français à l'identique, sans écart.
- Dans une autre langue, l'interface écrit le nom par `Intl.DisplayNames(langue, { type: "region" })` d'après le code ; un code qu'`Intl` ne connaît pas garde le nom français. La liste se range alors par nom dans la langue (`sortedCountries`, `Intl.Collator`) ; en français elle garde l'ordre de Rust, sans accents.
- Le filtre du champ (tapé et nom comparés sans accent ni majuscule) porte sur le nom affiché.

**Compromis acceptés** :

- Les noms anglais et portugais dépendent de la version d'`Intl` de la fenêtre (le Mac) ; ils ne sont pas dans le catalogue, donc ni relus ni figés. Plutôt que d'écrire 249 × 2 noms à la main, on relit ceux d'`Intl` à l'étape 2 ; si l'un déplaît, il s'écrit dans le catalogue, qui passerait alors avant `Intl`.
- La recherche d'un événement par le nom de son pays reste en français (Rust ne connaît que ce nom) : en anglais, « Germany » ne trouve pas un événement allemand, « Allemagne » oui. À reprendre à l'étape 2 avec la recherche ; non traité ici. **Repris le 29/11 (fiche 0122)** : hors du français, l'interface réécrit le nom du pays de la requête en français avant de chercher.
- Le nom de pays des outils des IA (`country_name`) reste français : un texte pour l'IA passe à l'anglais à l'étape 2, avec les autres.

## Conséquences

- Les tests qui jouaient l'anglais avec un catalogue réduit montrent maintenant la date en anglais (`Nov 23`, `Monday, November 23`), non plus des mois français dans une phrase anglaise : deux expectations changent, dans `crm-catalog.browser.test.ts` et `research-notebook-catalog.browser.test.ts`.
- `frenchLongDate` devient `longDate` (le nom disait une langue) ; `WEEKDAYS` et `MONTH_ABBREVIATIONS` deviennent des fonctions (`weekdayList`, `monthAbbreviations`) : une constante est calculée à l'import, avant que la langue soit choisie.
- Les clés `editeur-mois-…`, `editeur-date-longue` et `editeur-date-premier` sont retirées du catalogue (`Intl` et `commun-jour-du-mois` les remplacent).
