# Colonne Claude Code : son état, sa conversation, sa barre de saisie, ses réglages (serveurs MCP, clé de branchement). Clés : `claude-…`.
# Ce que l'application envoie à Claude (consignes, invites) n'est pas ici : ce ne sont pas des textes vus de l'utilisateur.

## La colonne
claude-colonne-masquer = Ocultar la columna de Claude Code
claude-nouvelle-conversation = Nueva conversación
claude-nouvelle-conversation-aide = Nueva conversación: abrir una pestaña de conversación vacía; las demás conversaciones se quedan en sus pestañas
claude-message-placeholder = Tu mensaje para Claude
claude-message-etiquette = Mensaje para Claude
claude-saisie-hauteur = Altura del campo de mensaje
claude-arreter = Detener
claude-arreter-aide = Detener la respuesta
claude-envoyer = Enviar
claude-envoyer-aide = Enviar (Intro)
claude-verification = Comprobando Claude Code…
claude-travaille = Claude está trabajando…
claude-reponse-arretee = Respuesta detenida
claude-autre-onglet-repond = Claude está respondiendo en otra pestaña de conversación: espera a que termine su respuesta, o deténla desde esa pestaña, para enviar un mensaje aquí.
claude-vide = Pide a Claude que lea, cree o modifique las notas de este espacio de trabajo.
claude-echec = Claude no ha podido responder: { $raison }
claude-notes-jointes-message = Notas adjuntas: { $notes }
# Les deux textes qui suivent sont envoyés à Claude, pas montrés comme une étiquette : comme les consignes de l'aide à
# l'écriture, ils suivent la langue de travail (fiche 0110).
claude-consigne-notes-jointes = Notas adjuntas (rutas desde el espacio de trabajo):
claude-consigne-autoriser-modifications = Autorizo las modificaciones retenidas tras la lectura de la web, solo para esta respuesta: hazlas ahora.
claude-note-modifiee = Nota modificada:{ " " }
claude-note-ouvrir = Abrir la nota
claude-garde-fou-web = Claude ha leído la web durante esta respuesta: sus modificaciones de notas se han retenido, por si una página web le hubiera colado instrucciones. ¿Autorizar sus modificaciones?
claude-garde-fou-autoriser = Autorizar sus modificaciones
claude-garde-fou-autoriser-aide = Claude rehace las modificaciones retenidas, solo para esta respuesta

## Les onglets de conversation
claude-onglets-etiquette = Pestañas de conversación
claude-onglets-defiler-gauche = Desplazar las pestañas hacia la izquierda
claude-onglets-defiler-droite = Desplazar las pestañas hacia la derecha
claude-onglet-repond = Claude está respondiendo
claude-onglet-titre-repond = { $titre } · Claude está respondiendo
claude-onglet-fermer-arreter-aide = Detener la respuesta y cerrar la pestaña de conversación
claude-onglet-fermer-aide = Cerrar la pestaña de conversación
claude-onglet-fermer-nomme = Cerrar la pestaña de conversación “{ $titre }”

## Le compte Claude
claude-compte-titre-verification = Cuenta de Claude · comprobando…
claude-compte-titre-non-connecte = Cuenta de Claude · sin sesión iniciada
claude-compte-titre-connecte = Cuenta de Claude · sesión iniciada
claude-compte-titre-nom = Cuenta de Claude · { $nom }
claude-compte-partout = La cuenta vale para todo el Mac: cambiarla aquí también la cambia para Claude Code en el Terminal y en VS Code.
claude-compte-connecte = Sesión iniciada: Claude Code usa esta cuenta, también en el Terminal y en VS Code.
claude-compte-deconnecte = Sesión cerrada: Claude Code ya no tiene cuenta, tampoco en el Terminal ni en VS Code.
claude-compte-connexion-annulee = Inicio de sesión cancelado.
claude-compte-deconnexion-en-cours = Cerrando la sesión de Claude Code…
claude-compte-changement-navigateur = Cambio de cuenta: inicia sesión con la nueva cuenta en el navegador que se acaba de abrir…
claude-compte-connexion-navigateur = Inicio de sesión: termínalo en el navegador que se acaba de abrir…
claude-compte-changement-en-cours = Cambiando la cuenta de Claude…
claude-compte-pendant-tour = No es posible mientras Claude responde
claude-compte-changer = Cambiar de cuenta
claude-compte-changer-aide = Cerrar sesión y luego iniciarla con otra cuenta de Claude
claude-compte-deconnecter = Cerrar sesión
claude-compte-deconnecter-aide = Cerrar la sesión de Claude Code con esta cuenta de Claude
claude-compte-connecter = Iniciar sesión
claude-compte-connecter-aide = Iniciar sesión en Claude Code con una cuenta de Claude, en el navegador
claude-compte-menu-aide = Cuenta de Claude: cambiar de cuenta, cerrar sesión o iniciar sesión
claude-compte-navigateur-ferme = ¿El navegador no se ha abierto? Abre esta dirección:
claude-compte-copier-lien = Copiar el enlace
claude-compte-annuler = Cancelar el inicio de sesión

## La carte des agents
claude-carte-agents-titre = Mapa de agentes
claude-carte-agents-vide = Ningún subagente iniciado en esta conversación.
claude-agents-resume =
    { $nombre ->
        [one] { $nombre } subagente
       *[other] { $nombre } subagentes
    }
claude-agents-resume-actifs =
    { $nombre ->
        [one] { $nombre } subagente
       *[other] { $nombre } subagentes
    } · { $actifs } en curso
claude-agent-etat-en-cours = en curso
claude-agent-etat-termine = terminado
claude-agent-etat-en-erreur = con error
claude-agent-etat-interrompu = interrumpido
claude-agent-actions =
    { $nombre ->
        [one] { $nombre } acción
       *[other] { $nombre } acciones
    }
claude-sous-agent = Subagente

## Ce que fait Claude : la sorte d'action, puis l'état d'une action
claude-action-lecture = Lectura
claude-action-recherche = Búsqueda
claude-action-ecriture = Escritura
claude-action-modification = Modificación
claude-action-recherche-web = Búsqueda en la web
claude-action-page-web = Página web
claude-action-artifact = Artifact
claude-action-outil-application = Herramienta de la app
claude-action-outil = Herramienta
claude-action-etat-en-erreur = con error
claude-action-etat-refusee = rechazada
claude-action-etat-retenue = retenida

## Ce que fait chaque outil de l'application
claude-outil-list-workspaces = Espacios de trabajo
claude-outil-search-notes = Búsqueda en el índice
claude-outil-search-by-meaning = Búsqueda por significado
claude-outil-list-tags = Etiquetas
claude-outil-list-folders = Carpetas
claude-outil-linking-notes = Enlaces entrantes
claude-outil-read-note = Lectura de una nota
claude-outil-read-canvas = Lectura de un canvas
claude-outil-list-templates = Plantillas
claude-outil-list-versions = Historial
claude-outil-read-version = Lectura de una versión
claude-outil-create-note = Nueva nota
claude-outil-create-folder = Nueva carpeta
claude-outil-rename-folder = Cambio de nombre de una carpeta
claude-outil-move-folder = Movimiento de una carpeta
claude-outil-trash-folder = Carpeta a la Papelera
claude-outil-create-note-from-template = Nota desde una plantilla
claude-outil-trash-note = Movida a la Papelera
claude-outil-rename-note = Cambio de nombre
claude-outil-move-note = Movimiento
claude-outil-restore-version = Restauración de una versión
claude-outil-replace-in-note = Modificación del texto
claude-outil-create-canvas = Creación de un canvas
claude-outil-add-canvas-card = Nueva tarjeta de canvas
claude-outil-change-canvas-card = Cambio de una tarjeta de canvas
claude-outil-move-canvas-card = Movimiento de una tarjeta de canvas
claude-outil-resize-canvas-card = Cambio de tamaño de una tarjeta de canvas
claude-outil-remove-canvas-card = Tarjeta de canvas quitada
claude-outil-add-canvas-arrow = Nueva flecha de canvas
claude-outil-change-canvas-arrow = Cambio de una flecha de canvas
claude-outil-remove-canvas-arrow = Flecha de canvas quitada
claude-outil-add-canvas-group = Nuevo grupo de canvas
claude-outil-change-canvas-group = Cambio de un grupo de canvas
claude-outil-add-tags = Adición de etiquetas
claude-outil-remove-tags = Eliminación de etiquetas
claude-outil-pin-note = Fijación
claude-outil-unpin-note = Desfijación
claude-outil-add-favorite = Adición a favoritos
claude-outil-remove-favorite = Eliminación de favoritos
claude-outil-list-favorites = Lectura de favoritos
claude-outil-add-attachment = Adjunto
claude-outil-create-research-notebook = Creación de un cuaderno de investigación
claude-outil-add-entry = Adición al cuaderno
claude-outil-create-mind-map = Creación de un mapa mental
claude-outil-read-mind-map = Lectura de un mapa mental
claude-outil-add-mind-map-child = Adición de un nodo hijo
claude-outil-add-mind-map-sibling = Adición de un nodo hermano
claude-outil-add-mind-map-root = Adición de un nodo raíz
claude-outil-edit-mind-map-node = Modificación de un nodo
claude-outil-color-mind-map-node = Color de un nodo
claude-outil-move-mind-map-node = Movimiento de un nodo
claude-outil-delete-mind-map-node = Eliminación de un nodo
claude-outil-create-crm = Creación de un CRM
claude-outil-read-crm = Lectura de un CRM
claude-outil-create-crm-action = Nueva acción de CRM
claude-outil-change-crm-action = Cambio de una acción de CRM
claude-outil-move-crm-action = Movimiento de una acción de CRM
claude-outil-delete-crm-action = Acción de CRM a la Papelera
claude-outil-create-crm-person = Nueva persona de CRM
claude-outil-change-crm-person = Cambio de una persona de CRM
claude-outil-delete-crm-person = Persona de CRM a la Papelera
claude-outil-create-crm-company = Nueva empresa de CRM
claude-outil-change-crm-company = Cambio de una empresa de CRM
claude-outil-delete-crm-company = Empresa de CRM a la Papelera
claude-outil-create-crm-project = Nuevo proyecto de CRM
claude-outil-change-crm-project = Cambio de un proyecto de CRM
claude-outil-delete-crm-project = Proyecto de CRM a la Papelera
claude-outil-change-crm-stages = Cambio de las etapas de un CRM
claude-outil-viewed-note = Nota vista
claude-outil-show-note = Nota mostrada

## Durées et bilans
claude-duree-secondes = { $secondes } s
claude-duree-minutes = { $minutes } min { $secondes } s
claude-jetons =
    { $nombre ->
        [one] { $nombre } token
       *[other] { $nombre } tokens
    }
claude-bilan = { $duree } · { $jetons }

## La barre de saisie : réglages du tour
claude-reglages-aide = Elegir el modelo de Claude y el nivel de esfuerzo
claude-reglages-defaut = Predeterminado
claude-reglages-modele = Modelo
claude-reglages-effort = Esfuerzo
claude-modele-defaut = Modelo predeterminado
claude-modele-haiku = Haiku
claude-modele-sonnet = Sonnet
claude-modele-opus = Opus
claude-modele-fable = Fable
claude-effort-low = Bajo
claude-effort-medium = Medio
claude-effort-high = Alto
claude-effort-extra-high = Muy alto
claude-effort-max = Máximo

## La barre de saisie : pastilles
claude-agents-pastille =
    { $nombre ->
        [one] ● { $nombre } agente
       *[other] ● { $nombre } agentes
    }
claude-agents-carte-montrer = Mostrar el mapa de agentes
claude-duree-reponse = Duración de la respuesta
claude-joindre-note = Adjuntar una nota
claude-note-jointe-etiquette = Nota adjunta:{ " " }
claude-note-retirer = Quitar “{ $titre }” del mensaje

## La charge : contexte et limite d'utilisation
claude-contexte-pastille = Contexto { $pourcent } %
claude-contexte-bulle =
    Contexto de la conversación lleno al { $pourcent } %: { $utilise } de { $taille } tokens al final de la última respuesta.
    Cuanto más lleno está, más límite de uso consume cada mensaje; “Nueva conversación” parte de un contexto vacío.
claude-delai-minutes = { $minutes } min
claude-delai-heures = { $heures } h { $minutes }
claude-delai-jours = { $jours } d { $heures } h
claude-limite-expliquee = Límite de uso de tu suscripción a Claude, que Claude Code anuncia en cada respuesta.
claude-limite-proche = Se acerca el límite: al superarlo, Claude deja de responder hasta el restablecimiento.
claude-limite-atteinte-aide = Límite alcanzado: Claude deja de responder hasta el restablecimiento.
claude-limite-atteinte = Límite alcanzado
claude-limite-atteinte-delai = Límite alcanzado · { $delai }
claude-limite-session = Sesión { $pourcent } %
claude-limite-session-delai = Sesión { $pourcent } % · { $delai }
claude-limite-semaine = Semana { $pourcent } %
claude-limite-semaine-delai = Semana { $pourcent } % · { $delai }
claude-limite-session-remise = Sesión (5 horas): restablecida desde la última respuesta.
claude-limite-session-utilisee = Sesión (5 horas): { $pourcent } % usado, restablecimiento en { $delai }.
claude-limite-semaine-remise = Semana (7 días): restablecida desde la última respuesta.
claude-limite-semaine-utilisee = Semana (7 días): { $pourcent } % usado, restablecimiento en { $delai }.

## Réglages : serveurs MCP
claude-serveurs-intro = Los servicios que Claude puede usar en la columna de Claude Code, además de las herramientas de la aplicación. Solo se le abren los servidores marcados.
claude-serveurs-lecture = Leyendo los servidores de Claude Code…
claude-serveurs-actualiser = Actualizar
claude-serveurs-vide = Claude Code no conoce ningún servidor MCP externo.
claude-serveurs-case-aide = Claude podrá usar todas las herramientas de este servidor, incluidas las que escriben en el servicio (enviar un mensaje de Slack, crear una página de Notion…), sin pedir nada.
claude-serveurs-etat-connecte = Conectado
claude-serveurs-etat-a-connecter = No conectado
claude-serveurs-etat-en-echec = Fallido
claude-serveurs-etat-introuvable = No encontrado
claude-serveurs-groupe-connectes = Conectados
claude-serveurs-groupe-a-connecter = No conectados
claude-serveurs-groupe-en-echec = Fallidos
claude-serveurs-groupe-introuvables = No encontrados
claude-serveurs-aide-connecteurs = Conéctalos en los ajustes de los conectores de claude.ai y luego haz clic en “Actualizar”.
claude-serveurs-aide-terminal = Conéctalos en el Terminal: escribe { $claude }, luego { $mcp } y luego haz clic en “Actualizar”.
claude-serveurs-nombre =
    { $nombre ->
        [1] { $nombre } servidor
       *[other] { $nombre } servidores
    }
claude-serveurs-deplier =
    { $nombre ->
        [1] Mostrar el servidor no marcado
       *[other] Mostrar los { $nombre } servidores no marcados
    }
claude-serveurs-replier = Ocultar los servidores no marcados

## Réglages : clé de branchement
claude-revocation-question = ¿Revocar la clave de conexión? Las IA conectadas se cortan de inmediato; una clave nueva no tendrá nada que ver con esta.
