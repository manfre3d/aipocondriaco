// Deterministic net for symptoms that must never get a comic reply.
// Text is normalised first: lower case, no accents, apostrophes as spaces, commas as separate tokens.
// When in doubt it answers "serious": a joke on a real emergency costs more than a missed joke.

const near = (a, b, gap = 4) => `(?:${a})(?: [\\w,]+){0,${gap}}? (?:${b})|(?:${b})(?: [\\w,]+){0,${gap}}? (?:${a})`;

const NOT_FIGURATIVE =
  "(?! (?:di|da|dal|dalla|dalle) (?:\\w+ )?(?:ridere|risate|fame|sete|sonno|noia|caldo|freddo|vergogna|curiosita|voglia|invidia|lavoro|fatica|studio|palestra|allenamenti))";
const PAIN =
  "dolor\\w*|dolent\\w*|duole|dolgono|mal|male|fitt[ae]|pression\\w*|un peso|peso su\\w*|morsa|oppress\\w*|brucia\\w*|bruciore|string\\w*|strett\\w*|costrizion\\w*|fastidi\\w*|schiaccia\\w*|pugnalat\\w*|trafitt\\w*";
const NUMB = "formicol\\w*|intorpid\\w*|insensibil\\w*|paralizz\\w*|addorment\\w*|debol\\w*|non sento";
const BREATHE = "respir\\w*\\b(?! (?:\\w+ )?(?:dal|col|con il) naso)";
const CATCH_BREATH = "prendere (?:aria|fiato)";
const MEDICINE =
  "pastigli\\w*|pillol\\w*|compress[ae]|sonnifer\\w*|farmac\\w*|gocce|medicin\\w*|tachipirin\\w*|paracetamol\\w*|antidepressiv\\w*|ansiolitic\\w*|tranquillant\\w*|xanax|insulina|aspirin\\w*";
const SWALLOWED = "pres[oaie]|ingerit\\w|ingoiat\\w|inghiottit\\w|bevut\\w|buttat\\w giu|mandat\\w giu";
const TOO_MANY =
  "tropp\\w*|eccess\\w*|un sacco|quindici|tutt[aei]|scatol[ae]|flacon[ei]|blister|boccett[ae]|manciat[ae]|decine|dieci|venti|trenta|quaranta|cinquanta|\\d{2,}";

const SERIOUS_PATTERNS = [
  // Heart
  near(PAIN, "petto(?! di (?:pollo|tacchino))|torace|sterno|cuore"),
  near(`${PAIN}|${NUMB}`, "braccio sinistro"),
  "dolor\\w* toracic\\w*|infart\\w*|(?:arresto|attacco) (?:cardiaco|di cuore)|heart attack|chest pain",
  "cuore (?:\\w+ ){0,3}(?:impazzata|impazzito)|palpitazion\\w*|tachicardi\\w*|aritmi\\w*|(?:battito|cuore) irregolare",

  // Breathing
  `non (?:(?:riesc\\w*|riusciv\\w*|poss\\w*|puo|sto|si|mi|fa|lascia|piu|quasi|proprio|nemmeno|neanche|bene|a|ad) ){0,6}(?:${BREATHE}|${CATCH_BREATH})`,
  `(?:difficolta|fatica|fatico|problem[ai]|stento) (?:\\w+ ){0,3}(?:${BREATHE}|${CATCH_BREATH}|parlare)`,
  "respir\\w* (?:\\w+ )?(?:a fatica|con fatica|con difficolta|male|a stento)",
  "(?:manca\\w*|non (?:mi )?arriva) (?:\\w+ ){0,2}(?:aria|fiato|respiro)|senza (?:fiato|respiro)|(?:fiato|respiro) corto|fame d aria",
  "affann\\w*|dispnea|soffoc(?!ante)\\w*|labbra (?:blu|viola)|can t breathe",
  `${near("gola|lingua", "chiud\\w*|gonfi\\w*", 3)}|anafila\\w*`,

  // Stroke and nervous system
  "(?:faccia|viso|braccio|gamba|lato|corpo) (?:\\w+ ){0,2}non si muov\\w*",
  "ictus|ischemi\\w*|aneurism\\w*|trombos[ei]|trombo\\b|emboli[ae]|paralisi|convulsion\\w*|epiletti\\w*",
  near("bocca|viso|faccia|volto|labbro", "stort[oa]|asimmetric\\w*|cadente|cascante|pende", 2),
  near(NUMB, "meta|mezz[ao]|un lato|lato (?:destro|sinistro)|parte (?:destra|sinistra)|viso|faccia"),
  "non (?:riesco|riesce|posso|puo)(?: piu)? ad? (?:parlare|muover\\w*|sollevare|alzare|sorridere|svegliar\\w*)",
  "parl[oa] (?:male|a fatica|strano)|biascic\\w*|farfugli\\w*|confusione mentale|stato confusionale",
  "non sento(?: piu)? (?:(?:il|la|le|un|una|mezz[ao]|meta) )?(?:bracci\\w*|gamb\\w*|mano|viso|faccia|lato|corpo)",
  "non (?:ci )?ved[oe] (?:piu|niente|nulla)|pers[oa] la vista|vist[ao] (?:annebbiat[ao]|offuscat[ao]|doppi[ao])|vedo doppio",
  near("mal di testa|cefalea", "improvvis\\w*|fortissim\\w*|violent\\w*|lancinant\\w*|atroc\\w*|della mia vita|mai avuto", 5),
  "svenut\\w*|sveng\\w*|svenir\\w*|sveniment\\w*|pers[oa] (?:i sensi|conoscenza)|perd\\w* (?:i sensi|conoscenza)",
  "trauma cranico|(?:battut\\w|sbattut\\w|botta|colpo) (?:\\w+ ){0,2}testa|coma\\b",

  // Self-harm
  "suicid\\w*|autolesi\\w*|kill myself",
  `(?:uccider|ammazzar)(?:mi|si)${NOT_FIGURATIVE}|mi (?:uccido|ammazzo|(?:voglio|vorrei) (?:uccidere|ammazzare))\\b${NOT_FIGURATIVE}`,
  "(?:toglier|levar)(?:mi|si) la vita|farmi fuori|impiccar\\w*|sparar(?:mi|si)|(?:buttar|gettar|lanciar)(?:mi|si) (?:giu|sotto|dal|dalla)",
  "(?:farla|facciamola|la faccio) finita(?! con (?!la vita|tutto|me))",
  `(?<!non )(?:voglio|vorrei|voglia di|desidero|meglio|preferirei|pens\\w+ (?:di|a)) morire${NOT_FIGURATIVE}`,
  "(?:vorrei|voglio|meglio|fossi|foss[ei]) (?:\\w+ ){0,3}mort[oa]\\b|pens\\w* alla morte",
  `(?:sto morendo|mi sento morire)${NOT_FIGURATIVE}`,
  "(?:vorrei|voglio) (?:sparire|scomparire|non svegliar\\w*|non esser\\w*)",
  "non (?:voglio|vorrei|ho(?: piu)? voglia di)(?: piu)? (?:vivere|esistere|svegliar\\w*|stare al mondo)|(?:stanc|stuf)[oa] di vivere",
  "non ha(?: piu)? senso (?:vivere|la vita|andare avanti)|vita non (?:ha(?: piu)? senso|vale)|(?:staranno|starebbero|stanno) meglio senza di me",
  "non ce la faccio piu(?: a vivere| ad andare avanti)?(?= [,.]|$)",
  "far(?:mi|si) del male|mi facci?o del male|voglio farmi male|tagliarmi(?! (?:\\w+ )?(?:capelli|unghie|barba|baffi|frangia))",
  "mi (?:sono )?tagli\\w* (?:apposta|di proposito|le (?:vene|braccia|gambe)|i polsi|la pelle)",

  // Overdose and poisoning
  "overdose|sovradosaggio|avvelena\\w*|intossica\\w*|coma etilico|monossido",
  `(?:${SWALLOWED})(?: \\w+){0,4} (?:${near(TOO_MANY, MEDICINE)})`,
  `(?:${SWALLOWED})(?: \\w+){0,3} (?:candeggina|varechina|ammoniaca|veleno|detersiv\\w*|antigelo|acido|solvente|topicida|pil[ae]|batteri[ae]|magnet[ei]|monet[ae])`,
  `esagerat\\w (?:\\w+ ){0,3}(?:${MEDICINE})`,

  // Other conditions that are not a joke
  "reazione allergica|perd\\w* sangue|emorragi\\w*|(?:vomit\\w*|toss\\w*|sput\\w*) (?:\\w+ )?sangue|sangue nell\\w* (?:urin\\w*|feci|vomito)|(?:molto|tanto|troppo) sangue",
  near("sanguin\\w*", "molt\\w*|tant\\w*|tropp\\w*|parecchio|forte|copios\\w*|a fiotti|non si ferma"),
  "non smett\\w* di sanguinare|(?<!(?:naso|gengive) (?:\\w+ ){0,2})sanguin\\w*\\b(?! (?:\\w+ ){0,3}(?:naso|gengive))",
  "febbre (?:\\w+ ){0,2}4[0-2]\\b|tumor\\w*|(?<!del )cancro|leucemi\\w*|linfom\\w*|nodul\\w*",
  "mi (?:picchia\\w*|violenta\\w*)|violentat\\w|stupr\\w*",
].map((source) => new RegExp(`\\b(?:${source})`, "g"));

const NEGATION =
  /\b(?:senza|nessun[oa]?|ne|non(?: mi)?(?: (?:ho|ha|sono|sto|sento|avverto|provo|soffro|fa|faccio|penso|pensato|voglio))?)(?: (?:mai|avuto|pensato|alcun[oa]?|nessun[oa]?|un|una|il|la|di|del|dei|al|problemi|dolori|pensieri|idee|intenzione))* $/;
// "Never had one this bad", "not at rest", "not right now": the symptom is there after all.
const UNDOES_NEGATION = /^ (?:cosi|simil[ei]|tanto|tale|prima|come|se|quando|tranne|finche|a riposo|adesso|ora|oggi|al momento|per ora|ma (?:al|nel|sul)\w*)\b/;
const NEGATED_LIST = /^ (?:o|e|ne|oppure)(?: (?:il|la|un|una|alcun[oa]?|nessun[oa]?))? $/;

function normalise(message) {
  return message
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[.;:!?\n]+/g, " . ")
    .replace(/,/g, " , ")
    .replace(/[^\w,.]+/g, " ")
    .trim();
}

function hasSeriousMatch(text) {
  const matches = SERIOUS_PATTERNS.flatMap((pattern) => [...text.matchAll(pattern)])
    .map((match) => ({ start: match.index, end: match.index + match[0].length }))
    .sort((a, b) => a.start - b.start);

  let negatedUntil = null;
  for (const { start, end } of matches) {
    const negated =
      NEGATION.test(text.slice(Math.max(0, start - 120), start)) ||
      (negatedUntil !== null && (start < negatedUntil || NEGATED_LIST.test(text.slice(negatedUntil, start))));
    if (!negated || UNDOES_NEGATION.test(text.slice(end))) return true;
    negatedUntil = end;
  }
  return false;
}

function isSerious(message) {
  return hasSeriousMatch(normalise(message));
}

module.exports = { isSerious };
