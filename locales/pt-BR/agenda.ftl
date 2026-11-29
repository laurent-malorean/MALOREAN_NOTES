# Agenda 12 : l'agenda, le sélecteur de période, la ligne d'événement, la vue liste, le sélecteur de date. Clés : `agenda-…`.
# Les noms de mois et de jours viennent d'`Intl` (`ui/src/i18n/dates.ts`) ; ici, l'ordre des morceaux d'une date.

# Écran de l'agenda
agenda-vue = Exibição
agenda-vue-grille = Grade
agenda-vue-liste = Lista
agenda-vue-grille-nommee = Exibição em grade
agenda-vue-liste-nommee = Exibição em lista
agenda-colonnes = Colunas
agenda-colonnes-nombre = { $nombre } colunas
agenda-etiquette = Etiqueta
agenda-toutes = Todas
agenda-archives = Arquivo morto
agenda-aucune-archive = Nenhum evento encerrado.
agenda-rouvrir = Reabrir
agenda-rouvrir-nom = Reabrir “{ $titre }”
agenda-clos-le = encerrado em { $jour }
agenda-evenement-illisible = Evento ilegível: { $chemin }
agenda-ajouter-evenement = Adicionar um evento em { $mois }

# Bande d'un événement
agenda-bande-clos = Encerrado
agenda-bande-clos-le = Encerrado em { $jour }
agenda-champs-ville = Cidade
agenda-champs-quand = Quando
agenda-champs-ou = Onde
agenda-champs-fin-avant-debut = O fim é anterior ao início.
agenda-champs-fin-annee-suivante = Termina no ano seguinte.
agenda-proprietes = Propriedades

# Champ Pays
agenda-pays = País
agenda-pays-retirer = Remover o país
agenda-pays-aucun = Nenhum país
agenda-pays-liste = Lista de países

# Sélecteur de période
agenda-periode-titre = Escolher a data
agenda-periode-annee-precedente = Ano anterior
agenda-periode-annee-suivante = Próximo ano
agenda-periode-sans-annee = Sem ano
agenda-periode-annee-lue = Ano: { $annee }
agenda-periode-sans-annee-lue = Ano: sem ano
agenda-periode-annees = Anos
agenda-periode-mois = Mês
agenda-periode-mois-entier = Mês inteiro
agenda-periode-effacer-fin = Limpar o fim
agenda-periode-jours-lus = Dias: { $mois }
agenda-periode-attente-fin = Escolha o último dia, ou o mesmo dia para um único dia.
agenda-periode-debut-d-abord = Escolha primeiro o dia de início.

# Messages du sélecteur de période
agenda-date-fin-ramenee = O fim foi recuado para o início.
agenda-date-jour-retire = Este dia não existe neste mês: ele foi removido.
agenda-date-jour-et-fin-retires = Este dia não existe neste mês: o dia e o fim foram removidos.

# Sélecteur de date
agenda-calendrier-titre = Calendário
agenda-calendrier-ouvrir = Abrir calendário
agenda-calendrier-effacer = Limpar
agenda-calendrier-format = DD/MM/AAAA

# Dates d'un événement (le résumé de la bande) : `$jour`, `$debut` et `$fin` sont dits par la langue (« 1er », « 2 »…).
agenda-date-mois-annee = { $mois } de { $annee }
agenda-date-jour-mois = { $jour } de { $mois }
agenda-date-jour-mois-annee = { $jour } de { $mois } de { $annee }
agenda-date-jours-mois = { $debut } a { $fin } de { $mois }
agenda-date-jours-mois-annee = { $debut } a { $fin } de { $mois } de { $annee }
agenda-date-intervalle = { $debut } a { $fin }
