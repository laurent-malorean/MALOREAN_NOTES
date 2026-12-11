# Les erreurs que l'utilisateur lit. Clés : `erreurs-…`. Langue de référence : le français (fiches 0110 et 0118).
# Rust ne rédige aucune phrase pour l'écran : il envoie une clé de ce fichier et ses paramètres, l'interface traduit.
# Le texte français est celui que Rust garde pour les outils des IA (`#[error("…")]`) : un test (api, error_catalog_tests) les compare.

## Texte dit tel quel : refus réservé aux outils des IA, cause technique
erreurs-detail = { $detail }

## Noms et chemins refusés
erreurs-nom-de-dossier-invalide = nombre de carpeta no válido: “{ $nom }”
erreurs-nom-de-dossier-illisible = el nombre de la carpeta “{ $chemin }” es ilegible
erreurs-emplacement-d-export-invalide = ubicación de exportación no válida: “{ $emplacement }”
erreurs-empreinte-invalide = huella de nota no válida: “{ $empreinte }”
erreurs-nom-de-note-invalide = nombre de nota no válido: “{ $nom }”
erreurs-aucun-numero-libre = Ningún número libre para “{ $nom }”: los números del 2 al { $dernier } están todos ocupados
erreurs-version-invalide = versión no válida: “{ $version }”
erreurs-jour-invalide = día no válido: “{ $jour }” (se esperaba: AAAA-MM-DD)
erreurs-emplacement-vide = la ubicación del espacio de trabajo está vacía

## Notes, dossiers, pièces jointes
erreurs-aucun-espace-ouvert = no hay ningún espacio de trabajo abierto
erreurs-note-introuvable = la nota “{ $chemin }” no existe
erreurs-nom-pris = el nombre “{ $chemin }” ya está en uso
erreurs-renommage-titre-vide = el título está vacío
erreurs-fiche-renommee-dans-son-ecran = el nombre de una ficha de CRM se cambia en su pantalla
erreurs-note-illisible = la nota “{ $chemin }” no es un texto legible (UTF-8): no se abre, para no dañarla
erreurs-dossier-introuvable = la carpeta “{ $chemin }” no existe
erreurs-dossier-existe = ya existe una carpeta “{ $chemin }”
erreurs-dossier-dans-lui-meme = la carpeta “{ $chemin }” no puede ir dentro de sí misma ni de ninguna de sus subcarpetas
erreurs-dossier-fiches-protege = la carpeta “{ $chemin }” contiene las fichas de un CRM (o los eventos de una agenda 12): sigue a su CRM, que se la lleva cuando se le cambia el nombre, se mueve o se envía a la papelera
erreurs-dossier-fiches-reserve = la carpeta “{ $chemin }” está reservada a las fichas de su CRM (o a los eventos de su agenda 12): ninguna otra nota ni carpeta entra en ella
erreurs-dossier-deja-rempli-crm = una carpeta “{ $nom }” ya contiene notas: elige otro nombre para el CRM
erreurs-dossier-deja-rempli-agenda = una carpeta “{ $nom }” ya contiene notas: elige otro nombre para la agenda 12
erreurs-fiche-reste-avec-son-crm = “{ $chemin }” es una ficha de un CRM (o un evento de una agenda 12): se queda en la carpeta de su CRM
erreurs-racine-fixe = el propio espacio de trabajo no se puede renombrar ni mover
erreurs-racine-pas-a-la-corbeille = el propio espacio de trabajo no se puede mover a la Papelera
erreurs-piece-jointe-refusee = “{ $type }” no se puede adjuntar a una nota: solo imágenes (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG) y PDF
erreurs-piece-jointe-trop-grande = el archivo pesa más de { $limite } MB: no se puede adjuntar a una nota
erreurs-piece-jointe-existe = ya existe un adjunto “{ $nom }”
erreurs-piece-jointe-introuvable = no se encuentra el adjunto “{ $nom }”
erreurs-pas-une-piece-jointe = “{ $lien }” no es un adjunto de la nota
erreurs-piece-jointe-incomplete = el archivo que se iba a adjuntar no se ha recibido completo
erreurs-image-incomplete = la imagen que se iba a guardar no se ha recibido completa
erreurs-version-disparue = la versión del { $version } ya no existe
erreurs-stockage-indisponible = almacenamiento no disponible: { $raison }
erreurs-index-non-ouvert = no se ha podido abrir el índice de búsqueda de este espacio de trabajo (base de datos ocupada, permiso denegado o error del disco). No se ha borrado nada y tus notas están intactas; el espacio no está abierto. Inténtalo de nuevo en un momento abriéndolo otra vez.

## Espaces de travail
erreurs-espace-nom-vide = el nombre del espacio de trabajo está vacío
erreurs-espace-introuvable = ningún espacio de trabajo se llama “{ $nom }”
erreurs-espace-nom-pris = ya hay un espacio de trabajo llamado “{ $nom }”
erreurs-espace-dossier-pris = esta carpeta ya es el espacio de trabajo “{ $nom }”
erreurs-espace-ouvert-a-garder = el espacio de trabajo “{ $nom }” está abierto: cambia a otro antes de quitarlo

## Types de contenu
erreurs-pas-une-carte-mentale = esta nota no es un mapa mental
erreurs-carte-mentale-geste-refuse = { $detail }
erreurs-pas-un-canvas = este archivo no es un canvas
erreurs-canvas-invalide = este archivo no es un canvas válido: { $detail }
erreurs-pas-un-crm = esta nota no es un CRM
erreurs-entree-pas-un-cahier = esta nota no es un cuaderno de investigación
erreurs-entree-vide = la entrada está vacía

## CRM
erreurs-fiche-disparue = Esta ficha ya no existe.
erreurs-reference-invalide = “{ $reference }” no es una referencia válida
erreurs-couleur-inconnue = “{ $couleur }” no es un color de la paleta
erreurs-canal-inconnu = “{ $canal }” no es un canal
erreurs-colonne-inconnue = “{ $colonne }” no es una columna de este CRM
erreurs-nom-vide = El nombre está vacío.
erreurs-nom-sur-une-ligne = El nombre debe ocupar una sola línea.
erreurs-nom-de-fiche-pris = Otra ficha ya tiene este nombre.
erreurs-texte-vide = El texto está vacío.
erreurs-texte-sur-une-ligne = El texto debe ocupar una sola línea.
erreurs-liste-a-cocher-disparue = Esta lista de comprobación ya no existe.
erreurs-element-disparu = Este elemento ya no existe.
erreurs-commentaire-disparu = Este comentario ya no existe.
erreurs-etape-vide = El nombre de la etapa está vacío.
erreurs-etape-sur-une-ligne = El nombre de la etapa debe ocupar una sola línea.
erreurs-etape-trop-longue = El nombre de la etapa puede tener como máximo { $maximum } caracteres.
erreurs-etape-nom-fixe = “{ $todo }”, “{ $done }” y “{ $cancel }” ya son columnas.
erreurs-etape-prise = Otra etapa ya tiene este nombre.
erreurs-etape-inconnue = Esta etapa no existe.

## Favoris
erreurs-favoris-aucune-note = No se ha elegido ninguna nota de favoritos.
erreurs-favoris-pas-une-note-simple = Solo una nota simple puede ser la nota de favoritos.
erreurs-favoris-note-pas-favorite = La nota de favoritos no se añade a sí misma a favoritos.
erreurs-favoris-fiche-sans-etoile = Una ficha del CRM no tiene estrella: solo el CRM completo se añade a favoritos.
erreurs-favoris-evenement-sans-etoile = Un evento de una Agenda 12 no tiene estrella: solo la Agenda 12 completa se añade a favoritos.

## Agenda 12
erreurs-pas-un-agenda-12 = esta nota no es una Agenda 12
erreurs-pas-un-evenement-d-agenda-12 = esta nota no es un evento de una Agenda 12
erreurs-mois-inconnu = “{ $mois }” no es un mes: se espera un número de 1 (enero) a 12 (diciembre).
erreurs-pays-inconnu = “{ $pays }” no es un país conocido: se espera un código de dos letras (FR, DE, US…).
erreurs-colonnes-inconnues = “{ $colonnes }” columnas: la cuadrícula tiene 3, 4 o 6 columnas.
erreurs-evenement-disparu = Este evento ya no existe.
erreurs-evenement-deja-clos = Este evento ya está finalizado.
erreurs-evenement-pas-clos = Este evento no está finalizado.
erreurs-evenement-pas-un-evenement = Este archivo no es un evento de una Agenda 12.
erreurs-evenement-sans-titre = Este evento no tiene título.
erreurs-evenement-sans-mois = Este evento no tiene un mes legible.
erreurs-titre-vide = El título está vacío.
erreurs-titre-sur-une-ligne = El título debe ocupar una sola línea.
erreurs-annee-hors-limites = El año debe estar entre 1 y 9999.
erreurs-jour-inexistant = Este día no existe en este mes.
erreurs-fin-sans-debut = El fin requiere un día de inicio.
erreurs-fin-avant-debut = El fin es anterior al inicio.

## IN/OUT
erreurs-in-out-pas-active = IN/OUT no está activado en este espacio de trabajo.
erreurs-in-out-mois-futur = Se rechaza un mes futuro.
erreurs-in-out-mois-trop-ancien = Se rechaza un mes anterior a { $annee }.
erreurs-in-out-mois-invalide = El mes va de 1 a 12 y el año se escribe con cuatro cifras.
erreurs-in-out-pas-un-in-ou-out = Esta nota no es ni un IN ni un OUT.
erreurs-in-out-disparu = Este IN u OUT ya no existe.

## Inbox
erreurs-inbox-pas-activee = La Inbox no está activada en este espacio de trabajo.
erreurs-inbox-texte-vide = El texto está vacío.
erreurs-inbox-fichier-refuse = «{ $nom }» se rechaza: solo imágenes (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG), PDF y archivos .txt y .md.
erreurs-inbox-pas-un-element = Esta nota no es un elemento de la Inbox.
erreurs-inbox-disparu = Este elemento ya no está en la Inbox.
erreurs-inbox-pas-un-texte = Este elemento no es un texto.
erreurs-inbox-collage-refuse = Este elemento no se puede pegar aquí: se queda en la Inbox. Una imagen o un PDF se pega en una nota.

## Aide à l'écriture
erreurs-selection-trop-longue = la selección supera los { $limite } caracteres: elige un pasaje más corto
erreurs-assistant-refus = el modelo de Apple se ha negado a procesar este texto
erreurs-assistant-echec = el asistente de escritura ha fallado: { $raison }
erreurs-apple-intelligence-materiel = este Mac no puede usar Apple Intelligence
erreurs-apple-intelligence-systeme-trop-ancien = Apple Intelligence requiere macOS 26 o posterior
erreurs-apple-intelligence-desactive = Apple Intelligence no está activado: Ajustes del Sistema, “Apple Intelligence y Siri”
erreurs-apple-intelligence-pas-pret = el modelo de Apple Intelligence aún no está listo (¿descarga en curso?): inténtalo de nuevo más tarde
erreurs-assistant-introuvable = no se encuentra el asistente de escritura: reinstala la aplicación

## Saisie vocale
erreurs-saisie-vocale-systeme-trop-ancien = Entrada de voz: macOS 26 como mínimo
erreurs-saisie-vocale-moteur-introuvable = No se encuentra el motor de la entrada de voz: reinstala la aplicación.
erreurs-saisie-vocale-acces-refuse = La entrada de voz necesita el micrófono y el reconocimiento de voz.
erreurs-saisie-vocale-pas-de-micro = No hay ningún micrófono disponible.
erreurs-saisie-vocale-arretee = La entrada de voz se ha detenido.
erreurs-saisie-vocale-langue-non-prise-en-charge = La entrada de voz no admite este idioma.
erreurs-saisie-vocale-telechargement-de-langue = No se ha podido descargar el modelo del idioma: comprueba la conexión y vuelve a intentarlo.
erreurs-saisie-vocale-deja-en-cours = La entrada de voz ya está en curso.
erreurs-saisie-vocale-langue-verrouillee = Detén la entrada de voz antes de cambiar de idioma.
erreurs-raccourci-sans-ctrl-ni-cmd = Esta tecla escribe texto: añade Ctrl o Cmd (con Opción o Mayús si quieres). Solo una tecla modificadora (Cmd, Opción, Ctrl, Mayús) y F1 a F12 sirven solas.
erreurs-raccourci-sans-touche = Un atajo necesita una tecla además de los modificadores: una letra, un número o F1 a F12. Una tecla modificadora se usa sola, con su lado (izquierdo o derecho).
erreurs-raccourci-touche-inconnue = Esta tecla no puede servir de atajo: elige una tecla modificadora sola, F1 a F12, o Ctrl o Cmd con una letra, un número o F1 a F12.
erreurs-raccourci-trop-de-touches = Un atajo solo lleva una tecla además de los modificadores.
erreurs-raccourci-touche-fn = La tecla Fn no puede servir de atajo: la aplicación no la ve. Elige otra tecla.

## Claude Code
erreurs-claude-introuvable = No se encuentra Claude Code: instálalo y vuelve a abrir la columna de Claude Code
erreurs-claude-occupe = Claude ya está respondiendo: espera a que termine su respuesta o deténla
erreurs-claude-arrete = la respuesta de Claude se ha detenido
erreurs-claude-sans-reponse = Claude Code se ha detenido sin responder: { $raison }
erreurs-claude-deconnexion-echouee = no se ha podido cerrar la sesión: vuelve a intentarlo o escribe “claude auth logout” en el Terminal
erreurs-claude-connexion-echouee = no se ha podido iniciar la sesión: vuelve a intentarlo o escribe “claude auth login” en el Terminal
erreurs-claude-pret = Claude Code está listo, conectado a tu suscripción de Claude
erreurs-claude-pas-installe = Claude Code no está instalado en este Mac: instálalo, escribe “claude auth login” en el Terminal y vuelve a abrir la columna de Claude Code
erreurs-claude-pas-connecte = Claude Code no está conectado a tu suscripción de Claude: haz clic en “Iniciar sesión”, o escribe “claude auth login” en el Terminal y vuelve a abrir la columna de Claude Code
erreurs-claude-incompatible = Claude Code no reconoce { $option }: actualízalo (escribe “claude update” en el Terminal) y vuelve a abrir la columna de Claude Code
erreurs-claude-statut-inconnu = Claude Code no ha podido decir si tiene la sesión iniciada: escribe “claude auth status” en el Terminal para ver qué falla
erreurs-codex-introuvable = No se encuentra Codex: instálalo y vuelve a abrir la columna Codex
erreurs-codex-occupe = Codex ya está respondiendo: espera a que termine su respuesta o detenla
erreurs-codex-arrete = la respuesta de Codex se ha detenido
erreurs-codex-sans-reponse = Codex se ha detenido sin responder: { $raison }
erreurs-codex-deconnexion-echouee = no se ha podido cerrar la sesión: inténtalo de nuevo o escribe “codex logout” en el Terminal
erreurs-codex-connexion-echouee = no se ha podido iniciar la sesión: inténtalo de nuevo o escribe “codex login” en el Terminal
erreurs-codex-pret = Codex está listo, con la sesión iniciada en tu cuenta de ChatGPT
erreurs-codex-pas-installe = Codex no está instalado en este Mac: instala la app ChatGPT o Codex, escribe “codex login” en el Terminal y vuelve a abrir la columna Codex
erreurs-codex-pas-connecte = Codex no tiene la sesión iniciada en tu cuenta de ChatGPT: haz clic en “Iniciar sesión” o escribe “codex login” en el Terminal y vuelve a abrir la columna Codex
erreurs-codex-statut-inconnu = Codex no ha podido decir si tiene la sesión iniciada: actualízalo o escribe “codex login status” en el Terminal para ver qué falla

## Serveurs MCP extérieurs
erreurs-serveurs-mcp-claude-absent = Claude Code no está instalado en este Mac: consulta la columna de Claude Code y haz clic en “Actualizar”.
erreurs-serveurs-mcp-claude-deconnecte = Claude Code no está conectado a tu suscripción de Claude: conéctalo en la columna de Claude Code y haz clic en “Actualizar”.
erreurs-serveurs-mcp-claude-muet = Claude Code no responde como se esperaba: consulta la columna de Claude Code y haz clic en “Actualizar”.
erreurs-serveurs-mcp-liste-echec = Claude Code no ha dado la lista de sus servidores MCP: { $raison }. Haz clic en “Actualizar”.
erreurs-serveurs-mcp-codex-absent = Codex no está instalado en este Mac: mira la columna Codex y luego haz clic en “Actualizar”.
erreurs-serveurs-mcp-codex-deconnecte = Codex no tiene la sesión iniciada en tu cuenta de ChatGPT: iníciala en la columna Codex y luego haz clic en “Actualizar”.
erreurs-serveurs-mcp-codex-muet = Codex no responde como se esperaba: mira la columna Codex y luego haz clic en “Actualizar”.
erreurs-serveurs-mcp-codex-liste-echec = Codex no ha dado la lista de sus servidores MCP: { $raison }. Haz clic en “Actualizar”.
erreurs-conversation-inconnue = la conversación que se quiere continuar es desconocida: empieza una nueva
erreurs-modele-codex-inconnu = este modelo de Codex es desconocido: elige otro
erreurs-nom-de-serveur-invalide = “{ $nom }” no es un nombre de servidor MCP
erreurs-branchement-indisponible = conectar una IA no está disponible

## Recherche par le sens
erreurs-question-vide = la pregunta está vacía: escribe lo que buscas
erreurs-index-indisponible = el índice de significado no está disponible ({ $raison }): reconstrúyelo en los ajustes
erreurs-index-dimensions = un vector de { $trouvees } dimensiones no proviene del modelo “{ $modele }” ({ $attendues } dimensiones)
erreurs-modele-absent = el modelo “{ $modele }” no está descargado: descárgalo en los ajustes
erreurs-modele-telechargement-echoue = la descarga del modelo “{ $modele }” ha fallado ({ $raison }): comprueba la conexión a Internet y el espacio libre en el disco, y vuelve a intentarlo
erreurs-modele-telechargement-interrompu = la descarga del modelo “{ $modele }” se ha interrumpido: reiníciala cuando quieras
erreurs-modele-fichier-refuse = el archivo “{ $fichier }” del modelo “{ $modele }” se ha rechazado (tamaño o suma de comprobación incorrectos): reinicia la descarga
erreurs-modele-suppression-echouee = la eliminación del modelo “{ $modele }” ha fallado ({ $raison }): comprueba los permisos de la carpeta de modelos
erreurs-modele-calcul-echoue = el cálculo del significado ha fallado ({ $raison }): elimina el modelo en los ajustes y descárgalo de nuevo
erreurs-modele-de-sens-inconnu = modelo de significado desconocido: “{ $nom }”; los que existen: “e5-small”, “e5-large”
erreurs-langue-inconnue = idioma de la interfaz desconocido: “{ $nom }”
erreurs-telechargement-deja-en-cours = la descarga del modelo “{ $modele }” ya está en curso: espera a que termine o cancélala
erreurs-suppression-pendant-telechargement = el modelo “{ $modele }” se está descargando: cancela la descarga antes de eliminarlo
erreurs-sens-modele-absent = el modelo “{ $modele }” no está descargado: descárgalo en los ajustes; mientras tanto, solo responde la búsqueda por palabras
erreurs-sens-pas-calcule = el significado de las notas aún no se ha calculado con el modelo “{ $modele }”: espera unos instantes; mientras tanto, solo responde la búsqueda por palabras
erreurs-sens-echec = la búsqueda por significado ha fallado ({ $cause }); mientras tanto, solo responde la búsqueda por palabras

## Export, impression, fenêtre, système
erreurs-export-indisponible = la exportación no está disponible
erreurs-export-non-choisi = la ubicación “{ $emplacement }” no se eligió en la ventana de guardado: no se escribe nada
erreurs-presse-papiers-indisponible = el portapapeles no está disponible
erreurs-pdf-echec = no se ha podido escribir el PDF: { $raison }
erreurs-impression-echec = no se ha podido iniciar la impresión: { $raison }
erreurs-menu-echec = no se ha podido construir la barra de menús: { $raison }
erreurs-pas-une-adresse-web = “{ $texte }” no es una dirección web
erreurs-reglages-macos-pas-ouverts = los ajustes de macOS no se han abierto: { $raison }
erreurs-interne = error interno: { $raison }
erreurs-journal-technique-indisponible = el registro técnico no está disponible
