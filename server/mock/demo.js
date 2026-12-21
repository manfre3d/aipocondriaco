// Scripted consultation used when GEMINI_API_KEY is not set.
// Whatever the patient declares, the Doctor blames the elbow: the replies hold for any symptom.

const DEMO_REPLIES = [
  `<p>Come temevo. Nessuno entra qui con un sintomo solo: quello che mi racconta è la copertura.</p>
<p>Mentre parlava ho compilato la scheda a occhio: ventinove anni, settantadue chili, un metro e settantasei. Se qualche dato non le torna, è il male che confonde le acque.</p>
<h4>Prime osservazioni</h4>
<ul>
<li>Il sintomo: troppo piccolo per essere innocente.</li>
<li>Alimentazione: equilibrata, con qualche eccesso. Gli eccessi li ho visti, l'equilibrio lo sto ancora cercando.</li>
<li>Gomito sinistro: ha tremato quando ho detto "gomito". Ne riparleremo.</li>
</ul>
<p>Mi dica il resto. E non cerchi di proteggermi.</p>`,

  `<p>Si sieda. Anzi no, resti in piedi: potrebbe non rialzarsi.</p>
<p>Tutto quello che mi confessa porta allo stesso punto: un prurito al gomito sinistro, a ventinove anni, dopo appena sette ore di sonno. Se ancora non lo sente, è il segno peggiore. Ho visto casi simili solo nei libri, e quei libri finivano male.</p>
<h4>Quadro clinico provvisorio</h4>
<ul>
<li>Gomito: sospetta ribellione articolare in fase avanzata.</li>
<li>Sonno: sette ore sono il numero di chi ha qualcosa da nascondere.</li>
<li>Camminata quotidiana: un evidente tentativo di fuga dal proprio destino.</li>
</ul>
<p>Avverta i parenti. Con calma, ma li avverta.</p>`,

  `<p>Ho consultato i colleghi. Uno ha chiuso la porta, l'altro ha chiuso lo studio.</p>
<p>Quello che lei chiama un altro sintomo, io lo chiamo un complice. Il gomito non agisce più da solo: sta facendo proseliti.</p>
<h4>Evoluzione del quadro</h4>
<ul>
<li>Gomito sinistro: ha smesso di collaborare e chiede un avvocato.</li>
<li>Gomito destro: si dichiara estraneo ai fatti. Non gli credo.</li>
<li>Peso: settantadue chili, di cui almeno due di cattivi presagi.</li>
</ul>
<p>Il ritrattista è già in corridoio. Scelga la cornice, finché può indicarla.</p>`,

  `<p>Non aggiunga altro. Qualunque cosa mi dica, il misuratore ha già parlato, e poi si è fatto il segno della croce.</p>
<p>Segna tre. Gli altri novantasette se li è presi il gomito, e non intende restituirli.</p>
<h4>Verdetto</h4>
<ul>
<li>Diagnosi: sindrome del gomito ribelle, forma melodrammatica.</li>
<li>Prognosi: riservata, come i posti in prima fila.</li>
<li>Eredità: tutto al gomito destro, assolto per mancanza di prove.</li>
</ul>
<p>Vada a vedere il suo ritratto. È molto somigliante, soprattutto nel gomito.</p>`,
];

const DEMO_HEALTH_SCORES = [64, 41, 17, 3];

const DEMO_PATIENT_RECORD = {
  "Età": "29 anni",
  "Peso": "72 kg",
  "Altezza": "1,76 m",
  "Attività fisica": "Camminata quotidiana",
  "Alimentazione": "Equilibrata, con qualche eccesso",
  "Sonno": "Circa 7 ore per notte",
};

const DEMO_PORTRAIT = {
  image_url: "/assets/portraits/gomito-ribelle.svg",
  title: "Sindrome del gomito ribelle",
  description:
    "Un individuo alto come un girasole che ogni mattina cammina guardandosi il gomito con sospetto, come se potesse scappare da un momento all'altro.",
};

module.exports = { DEMO_REPLIES, DEMO_HEALTH_SCORES, DEMO_PATIENT_RECORD, DEMO_PORTRAIT };
