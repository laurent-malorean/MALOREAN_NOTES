// Lecture des fichiers pour scripts/controle-exceptions.mjs : sépare le code des commentaires et des chaînes (Rust,
// TypeScript et JavaScript), range les commentaires par ligne et dit si un motif est écrit à côté d'une exception.
// Sans dépendance : le contrôle tourne aussi sur un faux dépôt sans `node_modules`.

/** Un motif : au moins deux mots et dix caractères, et pas un mot vide de sens (« nécessaire », « todo »…). */
const HOLLOW = /^(?:c'est |est )?(?:n[ée]cessaire|obligatoire|needed|necessary|temporaire|temporary|todo|tbd|fixme|raison|motif|ok|[àa] voir|voir plus tard|n\/a|none|aucun|test|tests)$/iu;
export function validMotif(text) {
  const motif = (text ?? "").replace(/\*\/\s*$/, "").trim();
  const words = motif.match(/[\p{L}\p{N}]+/gu) ?? [];
  return motif.length >= 10 && words.length >= 2 && !HOLLOW.test(motif.replace(/[.\s]+$/, ""));
}

/** Le texte écrit après `motif :` dans un commentaire, ou null. */
const LABEL = /\bmotif\s*:\s*(\S.*)$/iu;
export function labelledMotif(text) {
  const found = LABEL.exec(text);
  return found ? found[1] : null;
}

const IDENT = /[A-Za-z0-9_$]/;
const REGEX_AFTER_WORD = /^(?:return|typeof|case|of|in|delete|void|throw|new|else|do|yield|await)$/;

/**
 * Sépare le code des commentaires et des chaînes. `code` garde les délimiteurs mais vide (espaces) le contenu des chaînes,
 * des expressions régulières et des commentaires ; `plain` ne vide que les commentaires. Les positions sont celles du texte.
 * `comments` : { start, line, body } (ligne de début, texte sans ses délimiteurs). `language` : "rust" ou "js".
 */
export function scan(text, language) {
  const rust = language === "rust";
  const code = [...text];
  const plain = [...text];
  const comments = [];
  const blank = (view, from, to) => { for (let k = from; k < to; k++) if (view[k] !== "\n") view[k] = " "; };
  let line = 1;
  let i = 0;
  const templates = [];
  let lastSignificant = "";
  let lastWord = "";
  const advanceTo = (end) => { for (; i < end; i++) if (text[i] === "\n") line++; };
  const comment = (from, to, skip) => {
    comments.push({ start: from, line, body: text.slice(from + skip, to) });
    blank(code, from, to); blank(plain, from, to);
    advanceTo(to);
  };
  const string = (from, to) => { blank(code, from + 1, to - 1); advanceTo(to); lastSignificant = '"'; lastWord = ""; };
  const stringEnd = (from, quote) => {
    let k = from + 1;
    while (k < text.length && text[k] !== quote) k += text[k] === "\\" ? 2 : 1;
    return Math.min(k + 1, text.length);
  };
  const rawEnd = (from) => {
    const found = /^b?r(#*)"/.exec(text.slice(from, from + 40));
    if (!found) return -1;
    const close = `"${found[1]}`;
    const at = text.indexOf(close, from + found[0].length);
    return at === -1 ? text.length : at + close.length;
  };
  const blockEnd = (from) => {
    let depth = 1;
    let k = from + 2;
    while (k < text.length && depth > 0) {
      if (text.startsWith("/*", k) && rust) { depth++; k += 2; }
      else if (text.startsWith("*/", k)) { depth--; k += 2; }
      else k++;
    }
    return k;
  };
  const regexEnd = (from) => {
    let k = from + 1;
    let inClass = false;
    while (k < text.length && text[k] !== "\n") {
      if (text[k] === "\\") k++;
      else if (text[k] === "[") inClass = true;
      else if (text[k] === "]") inClass = false;
      else if (text[k] === "/" && !inClass) return k + 1;
      k++;
    }
    return -1;
  };
  while (i < text.length) {
    const c = text[i];
    const rawStart = rust && (c === "r" || (c === "b" && text[i + 1] === "r")) && !IDENT.test(text[i - 1] ?? " ") && /^b?r#*"/.test(text.slice(i, i + 40));
    if (rawStart) { const end = rawEnd(i); const quote = text.indexOf('"', i); string(quote, end); continue; }
    if (c === "/" && text[i + 1] === "/") { const end = text.indexOf("\n", i); comment(i, end === -1 ? text.length : end, 2); continue; }
    if (c === "/" && text[i + 1] === "*") { comment(i, blockEnd(i), 2); continue; }
    if (c === '"' || (!rust && c === "'")) { string(i, stringEnd(i, c)); continue; }
    if (rust && c === "'") {
      const isChar = text[i + 1] === "\\" || text[i + 2] === "'" || text[i + 3] === "'" && text.codePointAt(i + 1) > 0xffff;
      if (isChar) { const end = stringEnd(i, "'"); string(i, end); } else i++;
      continue;
    }
    if (!rust && c === "`") {
      let k = i + 1;
      while (k < text.length && text[k] !== "`" && !(text[k] === "$" && text[k + 1] === "{")) k += text[k] === "\\" ? 2 : 1;
      blank(code, i + 1, k); advanceTo(k);
      if (text[k] === "$") { templates.push(0); i = k + 2; lastSignificant = "{"; } else { i = Math.min(k + 1, text.length); lastSignificant = '"'; }
      continue;
    }
    if (!rust && templates.length > 0 && c === "}" && templates[templates.length - 1] === 0) {
      templates.pop();
      let k = i + 1;
      while (k < text.length && text[k] !== "`" && !(text[k] === "$" && text[k + 1] === "{")) k += text[k] === "\\" ? 2 : 1;
      blank(code, i + 1, k); advanceTo(k);
      if (text[k] === "$") { templates.push(0); i = k + 2; } else i = Math.min(k + 1, text.length);
      lastSignificant = '"';
      continue;
    }
    if (!rust && c === "/") {
      const regexAllowed = lastSignificant === "" || "(,=:[!&|?{};+-*%<>~^".includes(lastSignificant) || (IDENT.test(lastSignificant) && REGEX_AFTER_WORD.test(lastWord));
      const end = regexAllowed ? regexEnd(i) : -1;
      if (end !== -1) { blank(code, i + 1, end - 1); advanceTo(end); lastSignificant = '"'; lastWord = ""; continue; }
    }
    if (!rust && templates.length > 0) {
      if (c === "{") templates[templates.length - 1]++;
      if (c === "}") templates[templates.length - 1]--;
    }
    if (c === "\n") line++;
    if (!/\s/.test(c)) {
      lastSignificant = c;
      lastWord = IDENT.test(c) ? (IDENT.test(text[i - 1] ?? " ") ? lastWord + c : c) : "";
    }
    i++;
  }
  return { code: code.join(""), plain: plain.join(""), comments, text };
}

/** Numéro de ligne (à partir de 1) de la position `index`. */
export function lineOf(text, index) {
  let line = 1;
  for (let k = text.indexOf("\n"); k !== -1 && k < index; k = text.indexOf("\n", k + 1)) line++;
  return line;
}

/**
 * Les commentaires rangés par ligne : `comment[ligne]` (textes écrits sur cette ligne), et `commentOnly[ligne]` (rien que
 * des commentaires sur la ligne). `lines` : les lignes du `code` vidé.
 */
export function commentTable(scanned) {
  const comment = new Map();
  for (const found of scanned.comments) {
    found.body.split("\n").forEach((part, offset) => {
      const text = (offset === 0 ? part : part.replace(/^\s*\*+\s?/, "")).trim();
      comment.set(found.line + offset, [...(comment.get(found.line + offset) ?? []), text]);
    });
  }
  const lines = scanned.code.split("\n");
  return { comment, hasCode: (line) => /\S/.test(lines[line - 1] ?? "") };
}

/** Table des commentaires d'un fichier qui commente par `#` (TOML, shell, ignore) : lignes entières, ou `# motif :` en fin de ligne. */
export function hashTable(text) {
  const lines = text.split("\n");
  const comment = new Map();
  lines.forEach((raw, index) => {
    const whole = /^\s*#+\s?(.*)$/.exec(raw);
    const trailing = /\s#\s*(motif\s*:.*)$/iu.exec(raw);
    if (whole) comment.set(index + 1, [whole[1].trim()]);
    else if (trailing) comment.set(index + 1, [trailing[1].trim()]);
  });
  return { comment, hasCode: (line) => Boolean(lines[line - 1]?.trim()) && !/^\s*#/.test(lines[line - 1]) };
}

/**
 * Le motif écrit à côté de la ligne `line` : un `motif : …` valable dans un commentaire de la ligne elle-même ou dans le
 * bloc de lignes de commentaires collées juste au-dessus (une ligne vide ou du code coupe le bloc).
 */
export function motifNear(table, line) {
  const candidates = [...(table.comment.get(line) ?? [])];
  for (let up = line - 1; up >= 1 && table.comment.has(up) && !table.hasCode(up); up--) candidates.push(...table.comment.get(up));
  for (const text of candidates) if (validMotif(labelledMotif(text))) return true;
  return false;
}

/** Découpe `code[from, to)` aux virgules du premier niveau : les intervalles { from, to } de chaque morceau. */
export function splitArguments(scanned, from, to) {
  const parts = [];
  let depth = 0;
  let start = from;
  for (let k = from; k < to; k++) {
    const c = scanned.code[k];
    if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    else if (c === "," && depth === 0) { parts.push({ from: start, to: k }); start = k + 1; }
  }
  if (scanned.code.slice(start, to).trim() !== "") parts.push({ from: start, to });
  return parts;
}

/** Position du délimiteur fermant qui répond à celui ouvert en `open` (dans le code vidé), ou -1. */
export function closing(scanned, open) {
  const pairs = { "(": ")", "[": "]", "{": "}" };
  let depth = 0;
  for (let k = open; k < scanned.code.length; k++) {
    const c = scanned.code[k];
    if (c === scanned.code[open]) depth++;
    else if (c === pairs[scanned.code[open]] && --depth === 0) return k;
  }
  return -1;
}
