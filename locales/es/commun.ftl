# Mots communs à plusieurs modules. Clés : `commun-…`. Langue de référence : le français (fiche 0110).
commun-reessayer = Reintentar
# Un jour du mois, comme on le dit : « 1er », puis « 2 », « 3 »… `$categorie` est la catégorie d'ordinal du jour dans la
# langue (`one`, `two`, `few`, `other` : Fluent ne sait pas choisir par ordinal), chaque langue écrit la sienne.
commun-jour-du-mois = { $categorie ->
   *[other] { $jour }
  }

# Une date et une heure ensemble : « 18 novembre 2026 à 14:30 ».
commun-date-heure = { $date } a las { $heure }

# La touche Majuscule dans un raccourci (`Cmd+Maj+N`) : seul nom de touche qui change avec la langue.
commun-touche-maj = Mayús

# Le choix de la langue qui suit le Mac, et le mot « Langue ».
commun-automatique = Automático
commun-langue = Idioma

# Boutons et actions : le même mot partout
commun-ajouter = Añadir
commun-aide = Ayuda
commun-annuler = Cancelar
# « Annuler » au sens de défaire la dernière modification (Cmd+Z), à ne pas confondre avec renoncer (`commun-annuler`) : d'autres langues les écrivent autrement.
commun-defaire = Deshacer
commun-clore = Finalizar
commun-creer = Crear
commun-enregistrer = Guardar
commun-fermer = Cerrar
commun-modifier = Editar
commun-remplacer = Reemplazar
commun-renommer = Renombrar
commun-restaurer = Restaurar
commun-retirer = Quitar
commun-supprimer = Eliminar
commun-annuler-le-telechargement = Cancelar la descarga
commun-diviser-la-colonne = Dividir la columna
commun-exporter-en-image = Exportar como imagen
commun-lier-une-note = Enlazar una nota
commun-revoquer-la-cle = Revocar la clave

# Menu Édition et réserve de la saisie vocale : les mots du système
commun-coller = Pegar
commun-copier = Copiar
commun-couper = Cortar
commun-retablir = Rehacer
commun-tout-selectionner = Seleccionar todo
commun-masquer-les-autres = Ocultar otros
commun-placer-dans-le-dock = Mantener en el Dock

# Les types de contenu : leur nom, partout où on le montre
commun-type-note = Nota
commun-type-cahier-de-recherche = Cuaderno de investigación
commun-type-carte-mentale = Mapa mental
commun-type-canvas = Canvas
commun-type-crm = CRM
commun-type-agenda-12 = Agenda 12
commun-type-entreprise = Empresa
commun-type-personne = Persona
commun-type-projet = Proyecto
commun-type-action = Acción
commun-type-reporting = Informe semanal
commun-type-in-out = IN/OUT
commun-type-in = IN
commun-type-out = OUT
commun-type-inbox = Inbox

# Commandes et menus : le même libellé pour la même action
commun-reglages = Ajustes
commun-corbeille = Papelera
commun-placer-dans-la-corbeille = Mover a la Papelera
commun-recentes = Recientes
commun-etiquettes = Etiquetas
commun-liens-entrants = Enlaces entrantes
commun-notes-proches = Notas relacionadas
commun-imprimer-ellipse = Imprimir…
commun-exporter-ellipse = Exportar…
commun-historique-ellipse = Historial…
commun-plein-ecran = Pantalla completa
commun-nouveau-dossier = Nueva carpeta
commun-dossiers = Carpetas
commun-toutes-les-notes = Todas las notas
commun-nouvelle-note = Nueva nota
commun-nouveau-crm = Nuevo CRM
commun-nouvel-agenda-12 = Nueva Agenda 12
commun-nouvelle-carte-mentale = Nuevo mapa mental
commun-nouveau-cahier-de-recherche = Nuevo cuaderno de investigación
commun-nouvelle-note-depuis-un-modele = Nueva nota desde una plantilla
commun-changer-d-espace-de-travail = Cambiar de espacio de trabajo
commun-retirer-un-espace-de-travail = Quitar un espacio de trabajo
commun-renommer-l-espace-de-travail-ellipse = Renombrar espacio de trabajo…
commun-ajouter-un-espace-de-travail-ellipse = Añadir espacio de trabajo…
commun-plan-de-la-note = Esquema de la nota
commun-rechercher-dans-toutes-les-notes = Buscar en notas
commun-a-propos = Acerca de MALOREAN Notes
commun-nom-application = MALOREAN Notes
commun-fermer-l-onglet = Cerrar pestaña
commun-copier-en-markdown = Copiar como Markdown
commun-copier-en-texte-mis-en-forme = Copiar como texto con formato
commun-trier-par = Ordenar por
commun-trier-la-liste = Ordenar la lista
commun-reconstruire-l-index = Reconstruir el índice
commun-saisie-vocale = Entrada de voz
commun-aucune-note-ne-correspond = Ninguna nota coincide
commun-titre-de-la-note = Título de la nota
commun-claude-code = Claude Code
commun-codex = Codex
commun-serveurs-mcp = Servidores MCP
commun-racine = Raíz
commun-exportee-dans = “{ $titre }” exportada en { $chemin }

# Agenda, CRM et réglages : mots partagés
commun-aujourdhui = Hoy
commun-mois-precedent = Mes anterior
commun-mois-suivant = Mes siguiente
commun-date = Fecha
commun-titre = Título
commun-couleur = Color
commun-sans-couleur = Sin color
commun-affichage = Pantalla
commun-favoris = Favoritos

# La barre de contrôles de la vue (carte mentale, canvas) : le nom de la barre, de ses boutons et du niveau de zoom
commun-controles-de-la-vue = Controles de la vista
commun-zoom-arriere = Alejar
commun-zoom-avant = Acercar
commun-niveau-de-zoom = Nivel de zoom
commun-tout-afficher = Mostrar todo
commun-mois = Mes
commun-mois-annee = { $mois } de { $annee }

# Un fichier illisible et sa raison, dans les encadrés des éléments laissés de côté (IN/OUT, Inbox)
commun-fichier-illisible = { $chemin }: { $raison }

# La bulle d'aide d'une poignée de hauteur (arborescence des dossiers, zone du message de Claude Code et de Codex, zone de saisie du cahier)
commun-hauteur-aide = Arrastra para cambiar la altura; doble clic: altura predeterminada
