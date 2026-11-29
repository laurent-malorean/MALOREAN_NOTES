# Application multilingue

Spécification fonctionnelle rédigée le 28/11, **à valider par l'utilisateur**. Ce document se lit seul. Décisions d'architecture : `doc/decisions/0110-catalogue-de-textes.md`.

## 1. Idée

L'application parle aujourd'hui français, partout, et uniquement français. Elle devient multilingue en trois temps :

1. **Français, à l'identique** : tout texte que voit l'utilisateur sort d'un catalogue de textes au lieu d'être écrit dans le code. L'utilisateur ne voit aucune différence.
2. **Anglais** : un réglage « Langue » apparaît, avec l'anglais.
3. **Portugais du Brésil**.

Ajouter une langue ensuite ne demande aucun changement de code : un dossier de textes en plus.

## 2. Vocabulaire

- **Langue de l'interface** : la langue dans laquelle l'application parle à l'utilisateur.
- **Catalogue de textes** : l'ensemble des textes de l'application, rangés par langue puis par module.
- **Clé de texte** : le nom court d'un texte dans le catalogue (par exemple `reglages-titre`), identique dans toutes les langues.
- **Langue automatique** : la langue de l'interface suit celle du Mac.
- **Résumé d'un outil** : la phrase courte, dans la langue de l'interface, qui dit à l'utilisateur à quoi sert un outil offert aux IA (§ 7).

Ces mots entrent dans `doc/ontology.md` avant le code.

## 3. Décisions déjà prises

- Langues, dans cet ordre : français (`fr`), anglais (`en`), portugais du Brésil (`pt-BR`).
- Le catalogue est le même pour tout le produit : un seul format, un seul dossier, les mêmes clés pour Rust et pour l'interface.
- Les textes sont découpés par module, comme l'interface (réglages, cahier de recherche, carte mentale, CRM, agenda, recherche, menus, erreurs, etc.), plus un fichier de mots communs (Annuler, Enregistrer, Fermer).
- Étape 1 « à l'identique » : les tests existants, qui vérifient des textes français, passent sans être modifiés. C'est la preuve que rien n'a changé.

## 4. Ce que l'utilisateur voit

### 4.1 Le réglage « Langue »

- Dans les Réglages, onglet « Affichage », partie « Langue ». Les choix sont écrits **dans leur propre langue** pour qu'on les reconnaisse sans comprendre la langue actuelle : « Automatique » (dans la langue en cours), « Français », « English », « Português (Brasil) ».
- Par défaut : **Automatique**. L'application prend la première des langues préférées du Mac qu'elle sait parler ; sinon l'anglais.
- Changer de langue enregistre d'abord ce qui est tapé, puis **recharge la fenêtre** dans la nouvelle langue. L'espace de travail, les onglets et les colonnes sont retrouvés.
- Le choix est gardé d'un lancement à l'autre, pour toute l'application (pas par espace de travail) : dans les préférences de l'application (`preferences.json`), avec une copie dans l'interface lue avant tout au démarrage (fiche 0122).
- Le changement est refusé, avec un message, pendant une saisie vocale ou le téléchargement d'un modèle.
- Le réglage a été ajouté à l'étape 2 ; à l'étape 1, une seule langue.

### 4.2 Ce qui est traduit

- Tous les libellés : boutons, menus et barre des menus, palette de commandes, info-bulles, textes pour les lecteurs d'écran, titres et textes d'aide des réglages, boîtes de dialogue, notifications.
- Les messages d'erreur : un message d'erreur est écrit dans la langue de l'interface, avec les mêmes valeurs (nom de note, nombre) que dans la version française.
- Les noms par défaut que l'application donne à ce qu'elle crée : « Sans titre » devient « Untitled » ou « Sem título ». Le nom est choisi **à la création** ; ensuite le fichier ne change plus de nom ni de contenu si la langue change.
- Les dates et les nombres : jours, mois, séparateurs, ordre (« 28 nov. 2026 », « Nov 28, 2026 », « 28 de nov. de 2026 »), suivant la langue, par `Intl` ; le jour du mois (« 1er », « 1st », « 1º ») vient du catalogue (fiche 0120). Les dates qui entrent dans les fichiers restent indépendantes de la langue.
- Les noms de pays de l'agenda 12 : dans la langue de l'interface (le français de la norme tel quel, `Intl.DisplayNames` dans les autres langues ; la recherche d'un événement par le nom de son pays marche avec le nom affiché : « Germany » trouve un événement allemand, fiche 0122).
- Les pluriels : « 1 note », « 2 notes » ; chaque langue applique ses propres règles.

### 4.3 Ce qui n'est jamais traduit

- Ce que l'utilisateur écrit : notes, titres, étiquettes, noms de dossiers, contenu des fiches.
- Le format des fichiers (`doc/format/`) : en-têtes, clés, ordre, marques. Un fichier écrit en anglais et le même écrit en français sont identiques octet pour octet, hormis le texte que l'utilisateur y a mis.
- Les noms des outils MCP et leurs descriptions pour les IA (§ 7) : en anglais, partout.
- Les journaux de l'application et la documentation du projet (`doc/`).

### 4.4 Reconnaître une note sans titre

L'application reconnaît une note « neuve » à son nom (`sans-titre`, `sans-titre-2`…). Elle doit reconnaître les noms de **toutes** les langues (`untitled`, `sem-titulo`), pour qu'une note créée en anglais reste « sans titre » après un passage en français, et inversement.

## 5. Quand un texte manque

- Dans une langue, une clé absente affiche le texte **français** (la langue de référence) : jamais une clé nue ni un blanc.
- Cette situation ne doit pas arriver en livraison : la CI refuse une langue incomplète (§ 8).

## 6. Rechargement et état

- Le rechargement de la fenêtre ne perd rien : ce qui est tapé est enregistré avant, la disposition (colonnes, onglets, dossiers pliés) est celle déjà gardée par l'interface.
- Une saisie vocale ou un téléchargement de modèle en cours : le changement de langue est refusé avec un message tant qu'ils durent.

## 7. Les outils offerts aux IA

Le serveur MCP offre 73 outils (`doc/mcp/`). Deux lecteurs, deux textes :

- **Pour l'IA** : la description de chaque outil est en **anglais**, précise et technique (paramètres, règles). Elle n'est pas traduite : le comportement de l'IA ne dépend pas de la langue de l'interface.
- **Pour l'humain** : un **résumé** d'une phrase par outil, dans le catalogue, dans chaque langue. Il dit à quoi sert l'outil, sans reprendre la description de l'IA.
- Un écran « Ce que les IA peuvent faire » montre ces résumés, regroupés par partie comme `doc/mcp/`. Il se trouve dans l'onglet « Brancher une IA » des Réglages, sous le bloc de la clé de branchement (spécification : `doc/specs/brancher-une-ia.md`). La liste entière est repliée au départ sous un titre « Voir les outils (N) » ; chaque partie est repliable (toutes repliées) ; chaque outil montre son nom, qui ne change pas avec la langue, et son résumé. L'écran se lit seulement.
- Les parties sont : espaces de travail et écran, recherche, notes, dossiers, étiquettes et épingles, favoris, historique des versions, modèles de note, pièces jointes, cahier de recherche, carte mentale, canvas, CRM, agenda 12. Leurs titres sont dans le catalogue (`reglages.ftl`).
- Les refus qui viennent de l'application (un cas d'usage) restent des textes d'erreur du catalogue, dans la langue de l'utilisateur ; les refus propres à un outil (paramètre manquant ou mal formé, lecture coupée, refus du canvas ou de la carte mentale) sont en anglais, comme la description de l'outil.
- Les textes que la colonne Claude envoie à Claude lui-même (autoriser les modifications retenues par le garde-fou du web, début de la liste des notes jointes) sont des textes du catalogue, dans la langue de travail, comme les consignes de l'aide à l'écriture : ce sont des instructions, pas des libellés, mais ils suivent la langue de l'utilisateur et non celle des outils.
- Un outil sans résumé dans chaque langue fait échouer la CI, comme un résumé qui ne correspond à aucun outil (`scripts/controle-textes.mjs`).

## 8. Contrôles

La CI refuse :

- une clé présente dans une langue et absente d'une autre ;
- une clé utilisée dans le code et absente du catalogue, ou présente et jamais utilisée ;
- un texte à paramètres dont les paramètres ne sont pas les mêmes dans toutes les langues ;
- un outil MCP sans résumé dans chaque langue ;
- un texte en dur dans le code de l'interface (écrit hors du catalogue) : à l'étape 1, un compte qui ne peut que baisser, jusqu'à zéro.

## 9. Étapes et critères

- **Étape 1 — français à l'identique (terminée le 29/11/2026)** : tous les textes viennent du catalogue `fr` ; les tests existants et les parcours passent sans changement de texte ; aucun texte en dur ; essai de l'application réelle sans différence visible. État de clôture : 0 texte en dur dans `ui/src` (`scripts/textes-en-dur.json` à zéro partout, contrôle `--serre`), aucun texte lu à l'import d'un module (le choix de la langue peut précéder le chargement), les noms par défaut écrits dans les fichiers (« Sans titre », « Journal ») lus par Rust dans la langue de travail. Restent à l'étape 2 : le réglage « Langue » et le catalogue `en`.
- **Étape 2 — anglais (terminée le 29/11/2026, à relire par l'utilisateur)** : le réglage « Langue » (fiche 0122) ; le catalogue `en` complet (mêmes 1 156 clés et mêmes paramètres que `fr`, contrôlé par la CI) ; les descriptions d'outils en anglais ; les résumés d'outils et leur écran ; les noms par défaut anglais (`Untitled`) reconnus avec les français ; le jour du mois (« 1st ») ; la recherche d'un événement par le nom anglais de son pays ; les parcours rejoués en anglais (`ui/e2e/english.spec.ts`, qui échoue si un texte français du catalogue `fr` reste à l'écran). La table de correspondance des mots est au § 11.
- **Étape 3 — portugais du Brésil (terminée le 29/11/2026, à relire par l'utilisateur)** : le catalogue `pt-BR` complet (mêmes 1 157 clés et mêmes paramètres que `fr` et `en`, pluriels `[one]` pour 0 et 1, contrôlé par la CI) ; le choix « Português (Brasil) » dans le réglage « Langue », que la langue automatique donne à un Mac en `pt-BR` ou en `pt-*` ; les noms par défaut `Sem título` et `Diário` reconnus avec les autres ; le jour du mois « 1º » ; la recherche d'un événement par le nom portugais de son pays ; les parcours rejoués en portugais (`ui/e2e/portuguese.spec.ts`, qui échoue si un texte français ou anglais du catalogue reste à l'écran) ; un contrôle que les textes plus longs ne sont ni coupés ni débordants (`ui/e2e/portuguese-layout.spec.ts`, à 900, 1 100 et 1 500 points). Fiche 0123. La table du § 11 a sa colonne portugaise, à relire.

La traduction est rédigée par l'agent puis **relue par l'utilisateur** avant chaque livraison de langue.

## 10. Hors de cette spécification

- Langues qui s'écrivent de droite à gauche.
- Traduction du contenu de l'utilisateur.
- Documentation du projet (`doc/`) en plusieurs langues.
- Changement de langue sans recharger la fenêtre.

## 11. Table de correspondance français → anglais → portugais du Brésil (à relire)

Un seul mot par notion dans chaque catalogue (`en`, `pt-BR`). Le français reste la langue de référence ; cette table est celle à relire avant la livraison de chaque langue. Chaque entrée s'écrit « français = anglais / portugais du Brésil » ; en portugais, le vocabulaire est celui d'une application Mac brésilienne (« Ajustes » pour les réglages, comme le Mac).

- **Contenus et rangement** : espace de travail = Workspace / Espaço de trabalho ; dossier = Folder / Pasta ; racine = Root / Raiz ; note = Note / Nota ; contenu = Content / Conteúdo ; type de contenu = Content type / Tipo de conteúdo ; titre = Title / Título ; pièce jointe = Attachment / Anexo ; joindre = Attach / Anexar ; épinglée = Pinned / Fixada ; étiquette = Tag / Etiqueta ; corbeille = Trash / Lixeira ; placer dans la corbeille = Move to Trash / Mover para a Lixeira ; restaurer = Restore / Restaurar ; récentes = Recent / Recentes ; favori = Favorite / Favorito ; modèle de note = Template / Modelo ; journal = Journal / Diário ; note du jour = Daily note / Nota do dia.
- **Recherche** : recherche = Search / Busca ; résultat = Result / Resultado ; extrait = Excerpt / Trecho ; index = Index / Índice ; reconstruire l'index = Rebuild the index / Reconstruir o índice ; recherche par le sens = Search by meaning / Busca por significado ; modèle de sens = Meaning model / Modelo de significado ; index de sens = Meaning index / Índice de significado ; notes proches = Related notes / Notas relacionadas ; recherche dans la note = Search in the note / Buscar na nota (suivant = Next / Próximo, précédent = Previous / Anterior, tout = All / Tudo, respecter la casse = Match case / Diferenciar maiúsculas, expression régulière = Regular expression / Expressão regular, mot entier = Whole word / Palavra inteira, remplacer = Replace / Substituir, tout remplacer = Replace all / Substituir tudo).
- **Fenêtre et écrans** : réglages = Settings / Ajustes ; affichage (onglet) = View / Exibição ; écriture (onglet) = Writing / Escrita ; onglet = Tab / Aba ; colonne = Column / Coluna ; panneaux latéraux = Side Panels / Painéis laterais ; liste des dossiers = Folder list / Lista de pastas ; liste des notes = Note list / Lista de notas ; plan = Outline / Estrutura ; mode focus = Focus / Foco ; machine à écrire = Typewriter / Máquina de escrever ; plein écran = Full Screen / Tela inteira ; palette de commandes = Command palette / Paleta de comandos ; barre de mise en forme = Formatting / Formatação ; barre des menus = menu bar / barra de menus ; lien = Link / Link ; liens entrants = Backlinks / Links recebidos ; conflit = Conflict / Conflito ; historique = History / Histórico ; version = Version / Versão ; différences = Differences / Diferenças.
- **Actions** : annuler (renoncer) = Cancel / Cancelar ; annuler (défaire) = Undo / Desfazer ; supprimer = Delete / Excluir ; fermer = Close / Fechar ; créer = Create / Criar ; enregistrer = Save / Salvar ; renommer = Rename / Renomear ; remplacer = Replace / Substituir ; ajouter = Add / Adicionar ; retirer = Remove / Remover ; modifier = Edit / Editar ; copier = Copy / Copiar ; réessayer = Try again / Tentar novamente ; exporter = Export / Exportar ; imprimer = Print / Imprimir ; se connecter = Sign In / Entrar ; se déconnecter = Sign Out / Sair ; actualiser = Refresh / Atualizar ; Maj (touche) = Shift / Shift.
- **Saisie vocale** : saisie vocale = Voice Input / Entrada de voz ; dictée = Dictation / Ditado ; écoute = Listening / Escuta ; raccourci = Shortcut / Atalho ; bip = Beep / Bipe ; prête = ready / pronto ; à télécharger = to download / para baixar.
- **Cahier de recherche, carte mentale, canvas** : cahier de recherche = Research Notebook / Caderno de pesquisa ; entrée = Entry / Entrada ; carte mentale = Mind Map / Mapa mental ; nœud = Node / Nó ; nœud racine = Root node / Nó raiz ; enfant = Child / Filho ; frère = Sibling / Irmão ; branche = Branch / Ramo ; plier, déplier = Collapse, Expand / Recolher, Expandir ; détail = Detail / Detalhe ; canvas = Canvas / Canvas ; carte (du canvas) = Card / Cartão ; flèche = Arrow / Seta ; groupe = Group / Grupo ; connexion = Connection / Conexão ; étiquette d'une connexion = Label / Rótulo (« Etiqueta » est réservé aux notes).
- **CRM** : fiche = Record / Ficha ; entreprise = Company / Empresa ; personne = Person / Pessoa ; action = Action / Ação ; projet = Project / Projeto ; canal = Channel / Canal (courrier = letter / carta, salon = trade show / feira, réseau social = social media / rede social, e-mail = email / e-mail) ; statut = Status / Status ; étape = Stage / Etapa ; retard = Overdue / Atrasadas ; à faire aujourd'hui = Due today / Para hoje ; checklist = Checklist / Checklist ; anciennes personnes = Former people / Ex-integrantes (personnes qui ont quitté l'entreprise) ; Ma semaine = My Week / Minha semana ; fonction = Role / Cargo ; secteur = Industry / Setor ; site = Website / Site ; parcours (d'une personne) = Career / Trajetória ; ouvertes, terminées = Open, Completed / Abertas, Concluídas.
- **Agenda 12** : agenda 12 = Agenda 12 / Agenda 12 ; événement = Event / Evento ; case = Cell / Célula ; mois = Month / Mês ; pays = Country / País ; archives = Archive / Arquivo morto ; clore = Close out (clos = closed out) / Encerrar (encerrado) ; rouvrir = Reopen / Reabrir ; quand, où, ville = When, Where, City / Quando, Onde, Cidade ; propriétés = Properties / Propriedades.
- **Claude et les IA** : colonne Claude Code = Claude Code / Claude Code ; conversation = Conversation / Conversa ; tour = Turn / Turno ; sous-agent = Subagent / Subagente ; carte des agents = Agent map / Mapa de agentes ; jetons = Tokens / Tokens ; limite d'utilisation = Usage limit / Limite de uso ; remise à zéro = reset / redefinição ; brancher une IA = Connect an AI / Conectar uma IA ; clé de branchement = Connection key / Chave de conexão ; outils de l'application = App tools / Ferramentas do app ; serveur MCP = MCP server / Servidor MCP ; à connecter = Not connected / Não conectado ; en échec = Failed / Com falha ; introuvable = Not found / Não encontrado ; autorisations = Permissions / Permissões ; modification retenue = held back / retida.
- **Aide à l'écriture** : aide à l'écriture = Writing assistant / Assistente de escrita ; corriger = Proofread / Corrigir ; reformuler = Rephrase / Reformular ; résumer = Summarize / Resumir ; proposition = Suggestion / Sugestão ; consigne = Instruction / Instrução.
- **Noms par défaut** : Sans titre = Untitled / Sem título (fichier `untitled.md` / `sem-titulo.md`) ; Journal = Journal / Diário (dossier `diario`).
- **Barre des menus du Mac** : Fichier = File / Arquivo ; Édition = Edit / Editar ; Présentation = View / Visualizar ; Fenêtre = Window / Janela ; Réduire, Agrandir = Minimize, Zoom / Minimizar, Zoom ; Tout ramener au premier plan = Bring All to Front / Trazer Tudo para a Frente ; Réglages Système = System Settings / Ajustes do Sistema.
- **Style** : le portugais s'adresse à l'utilisateur par l'impératif de « você » (« Escolha », « Digite »), jamais « tu » ni « vós » ; comme le Mac en portugais du Brésil, un libellé de menu ou de bouton prend une majuscule à la première lettre seulement (« Nova nota », « Mover para a Lixeira » : les noms propres du Mac, Lixeira et Dock, gardent la leur).
