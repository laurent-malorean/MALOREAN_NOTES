# Inbox: la entrada de la barra lateral y su contador, la pantalla, la ventana de un texto, la vista ampliada, los ajustes.
# Claves: `inbox-…`. «Inbox» se escribe así en todos los idiomas (`commun-type-inbox`).

# Entrada de la barra lateral
inbox-entree-aide = Dejar rápido un texto, una dirección web, una imagen o un PDF
inbox-entree-nom =
    { $nombre ->
        [0] Inbox
        [one] Inbox, 1 elemento
       *[other] Inbox, { $nombre } elementos
    }

# Pantalla
inbox-elements =
    { $nombre ->
        [one] 1 elemento
       *[other] { $nombre } elementos
    }
inbox-ecrire = Escribir o pegar: un texto, una dirección web, una imagen, un PDF…
inbox-ecrire-nom = Escribir en la Inbox
inbox-ecrire-aide = O arrastre aquí imágenes, PDF, archivos .txt o .md.
inbox-ajouter-aide = Añadir el texto a la Inbox
inbox-vide = La Inbox está vacía.
inbox-vide-rappel = Escriba o pegue arriba un texto, una dirección web, una imagen o un PDF, o arrastre archivos a esta pantalla.
inbox-semaine = Semana { $numero }
inbox-cette-semaine = esta semana
inbox-aujourd-hui = hoy, { $heure }
inbox-hier = ayer, { $heure }
inbox-moment = { $date }, { $heure }

# Tarjeta de un elemento
inbox-sorte-texte = Texto
inbox-sorte-adresse-web = Dirección web
inbox-sorte-image = Imagen
inbox-sorte-pdf = PDF
inbox-apercu-indisponible = Vista previa no disponible: el sitio no se dejó leer.
inbox-ouvrir-aide = Abrir (Intro)
inbox-supprimer-aide = Eliminar (⌫)
inbox-supprime = «{ $nom }» movido a la papelera

# Cortar y pegar
inbox-couper-aide = Cortar (⌘X)
inbox-coupe = Cortado: péguelo en una nota (⌘V)
inbox-colle = Pegado desde la Inbox.
inbox-colle-reste =
    { $nombre ->
        [0] Pegado desde la Inbox. La Inbox está vacía.
        [one] Pegado desde la Inbox. Queda 1 elemento.
       *[other] Pegado desde la Inbox. Quedan { $nombre } elementos.
    }

# Soltar archivos
inbox-deposer = Soltar en la Inbox
inbox-deposer-detail =
    { $nombre ->
        [one] 1 archivo · imágenes, PDF, archivos .txt y .md
       *[other] { $nombre } archivos · imágenes, PDF, archivos .txt y .md
    }
inbox-autres-ajoutes =
    { $nombre ->
        [one] El otro archivo se ha añadido.
       *[other] Los otros { $nombre } archivos se han añadido.
    }

# Elementos ilegibles
inbox-illisibles =
    { $nombre ->
        [one] 1 elemento ilegible, dejado aparte:
       *[other] { $nombre } elementos ilegibles, dejados aparte:
    }
inbox-raison-kind = tipo ausente o desconocido
inbox-raison-added = momento de llegada ausente o erróneo
inbox-raison-address = dirección ausente
inbox-raison-file = archivo ausente o de otro tipo

# Vista ampliada
inbox-vue-en-grand = { $nom }, ampliado

# Ajustes
inbox-activer = Activar la Inbox
inbox-activer-aide = Deje rápido un texto, una dirección web, una imagen o un PDF, y luego guarde cada elemento en una nota cortándolo y pegándolo. Desactivar la Inbox no elimina ningún elemento.
inbox-dossier = Carpeta
inbox-dossier-aide = en la raíz del espacio de trabajo, no modificable
