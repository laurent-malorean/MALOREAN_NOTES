# Réglages : l'écran des réglages, ses catégories et ses parties (affichage, écriture, modèles, journal, index, sens,
# favoris, branchement des IA). Clés : `reglages-…`. Les mots communs (Annuler, Fermer…) sont écrits ici aussi, sous
# des clés du module, en attendant la mise en commun dans `commun.ftl`.

# L'écran
reglages-vue-categories = Categorías de los ajustes
reglages-vue-nombre-invalide = Un número entero entre { $min } y { $max }.

# Le groupe « Intelligence » de la colonne des catégories
reglages-section-intelligence = Inteligencia

# L'aperçu de l'affichage : un extrait de note (le mot entre ** est en gras)
reglages-apercu-titre = Vista previa
reglages-apercu-note-titre = Plan de lanzamiento
reglages-apercu-note-texte = Objetivo: sacar la **beta cerrada** antes de finales de enero.

# Les catégories (leur identifiant, gardé d'un lancement à l'autre, ne change pas avec la langue)
reglages-categorie-ecriture = Escritura
reglages-categorie-claude = Claude
reglages-categorie-index = Índice
reglages-categorie-branchement = Conectar una IA

# Les titres des parties : lus par la catégorie qui les range et par la partie qui les montre
reglages-groupe-modeles = Plantillas
reglages-groupe-journal = Diario
reglages-groupe-sens = Búsqueda por significado

# Les réglages d'affichage, d'écriture et de Claude
reglages-caracteres-etiquette = Caracteres por página
reglages-caracteres-aide = Para el número de páginas de la barra, espacios incluidos. Una cuartilla: 1500.
reglages-police-etiquette = Tipo de letra
reglages-police-aide = Para el texto de las notas.
reglages-police-serif = Con serifa
reglages-police-sans = Sin serifa
reglages-police-mono = Ancho fijo
reglages-taille-etiquette = Tamaño del texto
reglages-taille-aide = Para el texto de las notas.
reglages-taille-petite = Pequeño
reglages-taille-moyenne = Mediano
reglages-taille-grande = Grande
reglages-taille-tres-grande = Muy grande
reglages-largeur-etiquette = Ancho del texto
reglages-largeur-aide = Ancho de la columna de texto en la ventana.
reglages-largeur-etroite = Estrecho
reglages-largeur-moyenne = Medio
reglages-largeur-large = Ancho
reglages-largeur-tres-large = Muy ancho
reglages-apparence-etiquette = Apariencia
reglages-apparence-aide = Sistema: claro u oscuro, como el Mac.
reglages-apparence-claire = Claro
reglages-apparence-sombre = Oscuro
reglages-apparence-systeme = Sistema
reglages-claude-modifications-etiquette = Después de leer una página web, ¿debe Claude pedir permiso antes de modificar mis notas?
reglages-claude-modifications-aide = Una página web puede ocultar instrucciones escritas para una IA (por ejemplo “borra mis notas”). Con “Sí”, en cuanto Claude lee una página web durante su respuesta, cada una de sus modificaciones espera tu permiso.
reglages-claude-modifications-autoriser = No, las modifica
reglages-claude-modifications-demander = Sí, pide mi permiso
reglages-codex-modifications-etiquette = Después de leer una página web, ¿debe Codex pedir permiso antes de modificar mis notas?
reglages-codex-modifications-aide = Una página web puede ocultar instrucciones escritas para una IA (por ejemplo “borra mis notas”). Con “Sí”, en cuanto Codex lee una página web durante su respuesta, cada una de sus modificaciones espera tu permiso.
reglages-codex-modifications-autoriser = No, las modifica
reglages-codex-modifications-demander = Sí, pide mi permiso

# Les modèles de note
reglages-modeles-dossier-etiquette = Carpeta de plantillas
reglages-modeles-dossier-aide = Cada nota de esta carpeta es una plantilla, para “Nueva nota desde una plantilla”.
reglages-modeles-aucun = Ninguna
reglages-modeles-dossier-absent = Ninguna carpeta de plantillas: elige una en los ajustes.
reglages-modeles-dossier-vide = La carpeta de plantillas “{ $dossier }” no contiene ninguna nota.
reglages-modeles-titre = Título de la plantilla
reglages-modeles-aucun-resultat = Ninguna plantilla coincide

# Le journal
reglages-journal-dossier-etiquette = Carpeta del diario
reglages-journal-dossier-aide = Se crea si hace falta. La nota del día se guarda en ella con su fecha, para “Nota del día”.
reglages-journal-au-lancement = Crear la nota del día al abrir

# Le reporting de la semaine
reglages-reporting-dossier-etiquette = Carpeta de los informes semanales
reglages-reporting-dossier-aide = Se crea cuando hace falta, con una subcarpeta por año. Cambiarla no mueve ningún informe semanal existente.
reglages-reporting-premier-jour-etiquette = Primer día de la semana
reglages-reporting-premier-jour-aide = Fija el primer y el último día de cada informe semanal, y su número de semana. No cambia ningún informe semanal existente.
reglages-reporting-jours-actifs-etiquette = Días activos
reglages-reporting-dernier-jour = Al menos un día sigue activo: esta casilla no se puede desmarcar.

# L'index de mots
reglages-index-lecture = Leyendo el estado del índice…
reglages-index-barre = Índice de notas
reglages-index-notes-indexees = { $nombre ->
    [one] { $affiche } nota indexada
   *[other] { $affiche } notas indexadas
  }
reglages-index-derniere-reconstruction = Última reconstrucción: { $quand }
reglages-index-jamais-reconstruit = Última reconstrucción: ninguna desde que se abrió
reglages-index-ecrit = { $fait } de { $total }, { $pourcentage } %

# La recherche par le sens
reglages-sens-lecture = Leyendo el estado del significado…
reglages-sens-reconstruire = Reconstruir el índice de significado
reglages-sens-barre = Índice de significado
reglages-sens-telecharger = Descargar
reglages-sens-utilise = en uso
reglages-sens-telecharge = descargado
reglages-sens-non-telecharge = sin descargar
reglages-sens-action-nom = { $action } “{ $modele }”
reglages-sens-taille = { $nombre } MB
reglages-sens-progression = { $fait } de { $total } ({ $pourcentage } %)
reglages-sens-calcul = Cálculo del significado: { $fait } / { $total } segmentos
reglages-sens-notes = Notas: { $nombre }
reglages-sens-notes-sans-texte = Notas: { $nombre } ({ $sans } sin texto)
reglages-sens-segments = Segmentos: { $nombre }
reglages-sens-segments-calcules = Segmentos calculados: { $fait } de { $total }
reglages-sens-attente = El cálculo del significado está en espera: el modelo “{ $modele }” no está descargado. Haz clic en “Descargar” más arriba.
reglages-sens-reconstruction-annoncee = Índice de significado por reconstruir: el cálculo se reanuda.

# Les favoris
reglages-favoris-aucune = Ninguna
reglages-favoris-note-etiquette = Nota de favoritos
reglages-favoris-note-aide = Los favoritos caben en una sola nota, que organizas como quieras. La estrella de un contenido añade o quita un enlace en ella.
reglages-favoris-nom-etiquette = Nombre de la nota
reglages-favoris-nom-propose = Favoritos
reglages-favoris-dossier-etiquette = Carpeta
reglages-favoris-dossier-aide = La nota se crea en esta carpeta.
reglages-favoris-choisir = Elegir una nota
reglages-favoris-creer-la-note = Crear la nota de favoritos
reglages-favoris-arreter = Dejar de usar una nota de favoritos
reglages-favoris-ajoute = Añadido a favoritos
reglages-favoris-retire = Quitado de favoritos
reglages-etoile-nom = Estrella
reglages-etoile-ajouter = Añadir a favoritos
reglages-etoile-retirer = Quitar de favoritos

# Brancher une IA
reglages-branchement-lecture = Leyendo la clave de conexión…
reglages-branchement-objet = Da las herramientas de MALOREAN Notes a una IA externa, como la extensión de Claude para VS Code o Codex. No se abre ningún puerto de red: la IA solo se escucha mientras la aplicación está abierta.
reglages-branchement-espaces-titre = Espacios de trabajo abiertos a las IA
reglages-branchement-espaces-aide = Las IA conectadas solo ven los espacios marcados; al principio no hay ninguno marcado.
reglages-branchement-web = Una IA conectada desde fuera lee la web con sus propias herramientas: la aplicación no puede verlo ni retener sus cambios en las notas, como hace con la columna de Claude. Las casillas de arriba son el único límite: abre un espacio de trabajo solo a IA y espacios de confianza.
reglages-branchement-espaces-lecture = Leyendo los espacios de trabajo…
reglages-branchement-espaces-vide = Ningún espacio de trabajo: añade uno desde el selector de espacio de trabajo.
reglages-branchement-coller-claude = Pega este bloque tal cual en el archivo { $fichier }, en la raíz de la carpeta abierta en el editor. Si el archivo ya existe, añade la entrada del bloque en “mcpServers”.
reglages-branchement-coller-codex = Pega este bloque tal cual al final del archivo { $fichier }.
reglages-branchement-copie = ✓ Copiado
reglages-branchement-copier-nom = Copiar: { $titre }
reglages-branchement-copie-nom = Copiado: { $titre }
reglages-branchement-cle-creee = Clave de conexión creada el { $date }.
reglages-branchement-cle = Clave de conexión
reglages-branchement-config-claude = Configuración para Claude (extensión de VS Code, Claude Code fuera de la aplicación)
reglages-branchement-config-codex = Configuración para Codex
reglages-branchement-creer = Crear una clave de conexión

# Brancher une IA : ce que les IA peuvent faire (les résumés des outils sont dans outils-mcp.ftl)
reglages-groupe-outils-ia = Lo que las IA pueden hacer
reglages-outils-ia-objet = Las herramientas de MALOREAN Notes que las IA conectadas pueden usar, por sección. Solo las usan en los espacios de trabajo marcados más arriba.
reglages-outils-ia-lecture = Leyendo las herramientas…
reglages-outils-ia-voir = Ver las herramientas ({ $nombre })
reglages-outils-ia-compte = { $nombre ->
    [one] { $nombre } herramienta
   *[other] { $nombre } herramientas
  }
reglages-outils-ia-partie-espaces-et-ecran = Espacios de trabajo y pantalla
reglages-outils-ia-partie-recherche = Búsqueda
reglages-outils-ia-partie-notes = Notas
reglages-outils-ia-partie-dossiers = Carpetas
reglages-outils-ia-partie-etiquettes-et-epingles = Etiquetas y notas fijadas
reglages-outils-ia-partie-historique = Historial de versiones
reglages-outils-ia-partie-modeles = Plantillas de nota
reglages-outils-ia-partie-pieces-jointes = Adjuntos
reglages-outils-ia-partie-cahier-de-recherche = Cuaderno de investigación

# La langue de l'interface (fiche 0122) : chaque langue est écrite dans sa propre langue, pour qu'on la reconnaisse
# sans comprendre la langue actuelle ; ce sont des noms de langue, les mêmes dans toutes les langues du catalogue.
reglages-langue-etiquette = Idioma de la interfaz
reglages-langue-aide = “Automático” sigue el idioma del Mac. Cambiar de idioma guarda lo que estás escribiendo y luego recarga la ventana. Tus notas no cambian.
reglages-langue-francais = Français
reglages-langue-anglais = English
reglages-langue-portugues-do-brasil = Português (Brasil)
reglages-langue-italiano = Italiano
reglages-langue-espanol = Español
reglages-langue-deutsch = Deutsch
reglages-langue-refus-saisie-vocale = Termina la entrada de voz antes de cambiar de idioma.
reglages-langue-refus-telechargement = Espera a que termine la descarga del modelo antes de cambiar de idioma.

# Le journal technique (fiche 0153)
reglages-categorie-journal-technique = Registro técnico
reglages-journal-technique-objet = Lo que la aplicación cuenta de sí misma para entender un incidente después: una línea por evento, con la operación, su resultado y un código de error. Nunca el contenido de las notas, de las conversaciones con Claude ni los secretos. Nada sale de este Mac y los archivos más antiguos se eliminan automáticamente.
reglages-journal-technique-dossier = Carpeta del registro técnico
reglages-journal-technique-lecture = Leyendo la carpeta del registro técnico…
reglages-journal-technique-ouvrir = Mostrar en el Finder
reglages-journal-technique-ouvrir-aide = Abre la carpeta del registro técnico en el Finder
reglages-journal-technique-version = Versión de la aplicación
reglages-journal-technique-commit = Commit de la versión
reglages-journal-technique-commit-inconnu = desconocido
reglages-journal-technique-commit-modifie = { $commit } (cambios sin commit)
reglages-journal-technique-version-lecture = Leyendo la versión de la aplicación…

# L'état des composants et le diagnostic local (fiche 0169)
reglages-composants-titre = Estado de los componentes
reglages-composants-objet = Cada componente se comprueba a petición, al abrir esta categoría o al pulsar «Comprobar»: nada se ejecuta en segundo plano y no se escribe nada en tus notas. «Desconocido» significa que no se pudo obtener ninguna prueba.
reglages-composants-verifier = Comprobar
reglages-composants-verifier-aide = Comprueba ahora el estado de cada componente
reglages-composants-lecture = Comprobando…
reglages-composants-liste = Componentes de la aplicación
reglages-composant-workspace = Espacio de trabajo abierto
reglages-composant-notes-index = Índice de notas
reglages-composant-meaning-search = Búsqueda por significado
reglages-composant-app-tools = Servidor de herramientas de IA
reglages-composant-technical-log = Registro técnico
reglages-composant-preferences = Preferencias
reglages-etat-operational = Operativo
reglages-etat-degraded = Degradado
reglages-etat-unavailable = No disponible
reglages-etat-unknown = Desconocido
reglages-raison-no-workspace-open = No hay ningún espacio de trabajo abierto: nada que comprobar.
reglages-raison-workspace-readable = La carpeta del espacio de trabajo se puede leer.
reglages-raison-workspace-unreadable = La carpeta del espacio de trabajo no se puede leer.
reglages-raison-index-answers = El índice responde y sigue las notas.
reglages-raison-index-to-rebuild = El índice no pudo seguir un cambio: reconstrúyelo en la categoría Índice.
reglages-raison-index-unreadable = El índice no responde.
reglages-raison-meaning-model-missing = El modelo de significado elegido no está descargado: la búsqueda usa solo palabras.
reglages-raison-meaning-ready = El modelo está descargado y cada segmento tiene su vector.
reglages-raison-meaning-vectors-incomplete = El cálculo de los vectores de significado no ha terminado: la búsqueda por significado es parcial.
reglages-raison-meaning-unreadable = No se puede leer el modelo elegido ni el índice de significado.
reglages-raison-tools-listening = El socket local de las herramientas responde.
reglages-raison-tools-closed = El socket local de las herramientas no responde: las IA no pueden conectarse.
reglages-raison-log-writable = La carpeta del registro existe y se puede escribir.
reglages-raison-log-mute = El registro no tiene carpeta: está mudo.
reglages-raison-log-folder-unusable = La carpeta del registro ha desaparecido o ya no se puede escribir en ella.
reglages-raison-preferences-readable = Las preferencias se pueden leer.
reglages-raison-preferences-set-aside = Se apartaron unas preferencias ilegibles: los ajustes vuelven a sus valores predeterminados.
reglages-raison-preferences-unreadable = Las preferencias no se pueden leer.
reglages-raison-not-checkable = Esta comprobación no está disponible en esta aplicación.
reglages-diagnostic-titre = Diagnóstico local
reglages-diagnostic-objet = Un archivo de texto para leer antes de pasárselo a quien te ayuda: versión y commit de la aplicación, estado de los componentes, ajustes no sensibles y extractos recientes del registro técnico. No contiene títulos ni contenido de notas, nombres de carpetas, rutas ni tokens. No se envía nada: lo guardas donde quieras.
reglages-diagnostic-plantages = Si la aplicación se cerró bruscamente, macOS guarda su informe de fallo en ~/Library/Logs/DiagnosticReports. El diagnóstico no lo lee.
reglages-diagnostic-preparer = Preparar el diagnóstico
reglages-diagnostic-preparer-aide = Prepara el diagnóstico y lo muestra aquí, sin guardar nada
reglages-diagnostic-lecture = Preparando el diagnóstico…
reglages-diagnostic-apercu = Contenido del diagnóstico
reglages-diagnostic-enregistrer = Guardar como…
reglages-diagnostic-enregistrer-aide = Guarda este texto en el archivo que elijas
reglages-diagnostic-enregistre = Diagnóstico guardado en { $chemin }
