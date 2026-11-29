# 0121 — Les états rendus par les DTO portent une clé de texte, comme les erreurs

Date : 29/11/2026. Suite de la fiche 0118 (erreurs par clé de texte) ; spécification : `doc/specs/multilingue.md`.

## Contexte

Cinq états que l'interface lit n'étaient pas des `ApiError` mais portaient encore une phrase française écrite par Rust : l'état de Claude Code (`ClaudeStatusItem::Unavailable`), l'état de l'aide à l'écriture (`AssistantStatus::Unavailable`), la liste des serveurs MCP (`McpServersItem::Unavailable`), le sens d'une recherche (`MeaningUseItem`) avec les échecs du calcul et du téléchargement d'un modèle (`MeaningProgressItem::Failed`, `ModelDownloadItem::Failed`), et la saisie vocale (`VoiceInputStatusItem::Unavailable`, `VoiceEventItem::Failed` et `Silence`).

## Décision

- **Ces textes sont des raisons d'empêchement, pas du texte d'interface** : ils prennent le même mécanisme que les erreurs (fiche 0118), leurs clés sont dans `locales/fr/erreurs.ftl` (préfixes `erreurs-claude-…`, `erreurs-serveurs-mcp-…`, `erreurs-sens-…`) ; un seul contrôle (`scripts/controle-textes.mjs`) et un seul test de contrat (`crates/api/src/error_catalog_tests.rs`, qui compare le texte du catalogue à la phrase française de Rust) les couvrent.
- **Le DTO porte un `ApiError`** (`key`, `params`, la phrase française de Rust restant hors de l'envoi) dans un champ `text` (`error` pour la saisie vocale, où `text` désigne déjà le texte dicté) ; l'interface le traduit par `errorMessage`, comme une erreur. Une cause venue du système ou de Claude Code est insérée telle quelle dans le texte traduit (`{ $raison }`, `{ $cause }`).
- **Nouveaux types** : `ClaudeStatus` et `Unavailability` ont leur `HasErrorText` (`ClaudeStatus::Ready` a aussi une clé, jamais envoyée, pour que le `match` reste sans cas par défaut) ; `VoiceFailure` envoie sa clé existante ; la liste des serveurs MCP rend `ServersUnavailable` (au lieu d'une `String`) ; `MeaningUse::reason_text` donne le texte de la raison du sens.
- **Le silence n'est pas une erreur** : l'événement `silence` ne porte plus de message ; l'interface dit « Saisie vocale arrêtée : silence » par `saisie-vocale-silence` (`SILENCE_MESSAGE` disparaît du domaine).
- **Un état sans texte venu de Rust** (le moteur ne répond pas, erreur de l'interface) se dit par `erreurs-detail` (`detailText` du pont) : le message tel quel.
- Les outils MCP des IA gardent la phrase française de Rust (`text.message`) : rien à changer côté `doc/mcp/`.

## Dates écrites par Rust

- **Une date n'est plus écrite en français par Rust pour l'interface** : `VersionItem` ne porte plus que son `id` (`2026-11-18 14h30`, et ` (2)` pour la deuxième de la même minute), `IndexOverviewItem.rebuilt` porte ce même moment, et le texte d'erreur `erreurs-version-disparue` envoie le paramètre `version` (l'identifiant). L'interface les écrit par `momentText` (`ui/src/i18n/dates.ts`, `Intl`, texte `commun-date-heure`), et `errorMessage` met `momentText` sur le paramètre `version` de cette erreur.
- L'outil `list_versions` des IA garde `id` et `label` (date en français) : `doc/mcp/historique.md` ne change pas.
