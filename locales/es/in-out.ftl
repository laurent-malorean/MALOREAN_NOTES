# IN/OUT: la entrada de la barra lateral, la pantalla, la ventana para añadir y modificar, los ajustes. Claves: `in-out-…`.
# «IN/OUT», «IN», «OUT», «SMALL», «MEDIUM» y «LARGE» se escriben así en todos los idiomas.

# Entrada de la barra lateral
in-out-entree-aide = Equilibrar lo que se aprende y lo que se produce

# Banda de la pantalla
in-out-periode = Periodo
in-out-annee = Año
in-out-mois-glissants = { $nombre } meses
in-out-ajouter-in = + IN
in-out-ajouter-out = + OUT
in-out-ajouter-in-aide = Añadir un IN (lo que se aprende)
in-out-ajouter-out-aide = Añadir un OUT (lo que se produce)
in-out-plage-annee = De enero a diciembre de { $annee }
in-out-plage-mois = De { $debut } a { $fin } (mes en curso incluido)

# Cifras
in-out-points-in = Puntos IN
in-out-points-out = Puntos OUT
in-out-nombres = { $small } SMALL · { $medium } MEDIUM · { $large } LARGE
in-out-equilibre = Equilibrio del periodo
in-out-part-in = { $pourcent } % IN
in-out-part-out = { $pourcent } % OUT
in-out-points =
    { $nombre ->
        [one] { $nombre } pt
       *[other] { $nombre } pts
    }

# Gráficos
in-out-legende-in = % IN
in-out-legende-out = % OUT
in-out-courbe-titre = % IN y % OUT, mes a mes
in-out-barres-titre = Puntos IN y puntos OUT, mes a mes
in-out-courbe-vide = Mes sin IN ni OUT: ningún punto
in-out-barres-vide = Mes sin IN ni OUT: ninguna barra
in-out-bulle = { $mois }: { $valeur }

# Lista
in-out-liste-titre = Los IN y los OUT del periodo
in-out-filtre = Filtro de la lista
in-out-filtre-tous = Todos
in-out-mois-in = IN { $points }
in-out-mois-out = OUT { $points }
in-out-mois-parts = { $in } % · { $out } %
in-out-a-un-lien = Tiene un enlace a una nota
in-out-vide = Ningún IN ni OUT en este periodo.
in-out-vide-rappel = Un IN es lo que se aprende; un OUT, lo que se produce.

# Archivos ilegibles
in-out-illisibles =
    { $nombre ->
        [one] 1 archivo ilegible
       *[other] { $nombre } archivos ilegibles
    }, fuera de las cifras:
in-out-illisible = { $chemin }: { $raison }
in-out-raison-title = falta el título
in-out-raison-size = tamaño ausente o no válido
in-out-raison-month = mes ausente o no válido
in-out-raison-year = año ausente o no válido
in-out-raison-future = mes futuro

# Ventana para añadir y modificar
in-out-titre-ajouter-in = Añadir un IN
in-out-titre-ajouter-out = Añadir un OUT
in-out-titre-modifier-in = Modificar un IN
in-out-titre-modifier-out = Modificar un OUT
in-out-sorte = IN u OUT
in-out-sorte-in = lo que se aprende
in-out-sorte-out = lo que se produce
in-out-titre-exemple-in = Leer…
in-out-titre-exemple-out = Realizar…, Escribir…, Publicar…
in-out-titre-obligatoire = El título es obligatorio.
in-out-taille = Tamaño
in-out-exemples-in = SMALL: un artículo · MEDIUM: una parte de un libro · LARGE: un libro
in-out-exemples-out = SMALL: un artículo · MEDIUM: una función · LARGE: una aplicación
in-out-mois-aide = El mes en curso o un mes pasado; los meses futuros no se proponen.
in-out-lien = Enlace a una nota
in-out-facultatif = (opcional)
in-out-aucune-note = Ninguna nota
in-out-choisir-une-note = Elegir una nota…
in-out-retirer-le-lien = Quitar el enlace
in-out-texte = Texto
in-out-supprime = «{ $titre }» movido a la papelera

# Ajustes
in-out-activer = Activar el IN/OUT
in-out-activer-aide = Añade la pantalla IN/OUT a este espacio de trabajo. Desactivarlo no elimina ningún IN ni OUT.
in-out-poids = Peso de { $taille }
in-out-poids-aide = Los puntos de un IN o de un OUT de este tamaño. Cambiarlo lo recalcula todo, pasado incluido.
in-out-poids-invalide = Un número entero de 1 a 100.
