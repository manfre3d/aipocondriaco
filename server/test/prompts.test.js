const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const createPromptsRouter = require("../routes/prompts.js");

async function startApi(t, genAI = null, chunkDelay = 0) {
  const app = express();
  app.use(express.json());
  app.use("/prompts", createPromptsRouter(genAI, { chunkDelay }));
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });

  const base = `http://localhost:${server.address().port}/prompts`;
  const headers = (session) => ({ "Content-Type": "application/json", "X-Session-ID": session });
  const post = (messagePrompt, session = "a", { suspended, ...options } = {}) =>
    fetch(`${base}/stream`, {
      method: "POST",
      headers: headers(session),
      body: JSON.stringify({ messagePrompt, suspended }),
      ...options,
    });
  const get = async (path, session = "a") => {
    const response = await fetch(`${base}/${path}`, { headers: headers(session) });
    return { status: response.status, ...(await response.json()) };
  };

  return {
    post,
    get,
    async send(message, session) {
      const response = await post(message, session);
      const body = await response.text();
      assert.match(body, /^(data: [^\n]+\n\n)+$/);
      const events = body.trimEnd().split("\n\n").map((line) => line.slice(6));
      return events.map((event) => (event === "[DONE]" ? event : JSON.parse(event)));
    },
    score: async (session) => (await get("healthScore", session)).data.healthScore,
    reset: (session = "a") => fetch(`${base}/conversation`, { method: "DELETE", headers: headers(session) }),
  };
}

/** Stands in for the Gemini client: `replies` are consumed in order, an Error is thrown mid-stream. */
function fakeGemini(replies) {
  const requests = [];
  const next = () => replies.shift();
  return {
    requests,
    getGenerativeModel: () => ({
      startChat: ({ history }) => ({
        async sendMessageStream(message) {
          requests.push({ history, message });
          const chunks = next();
          return {
            stream: (async function* () {
              for (const chunk of chunks) {
                if (chunk instanceof Error) throw chunk;
                yield { text: () => chunk };
              }
            })(),
          };
        },
      }),
      async generateContent({ contents }) {
        requests.push({ contents });
        const reply = next();
        return {
          response:
            typeof reply === "string"
              ? { text: () => reply }
              : { candidates: [{ content: { parts: [reply] } }] },
        };
      },
    }),
  };
}

const textOf = (events) => events.map((event) => event.delta ?? "").join("");

function assertSeriousReply(events) {
  assert.deepEqual(events[0], { serious: true });
  assert.equal(events.at(-1), "[DONE]");
  assert.match(textOf(events), /112/);
  assert.match(textOf(events), /medico/);
}

test("demo: a reply is made of deltas closed by [DONE]", async (t) => {
  const api = await startApi(t);
  const response = await api.post("Mi prude il gomito");
  assert.match(response.headers.get("content-type"), /^text\/event-stream/);
  await response.text();

  const events = await api.send("Ho sonno");
  assert.equal(events.at(-1), "[DONE]");
  assert.ok(events.length > 2);
  assert.ok(events.slice(0, -1).every((event) => Object.keys(event).join() === "delta"));
  assert.match(textOf(events), /^<p>[^]+<\/p>$/);
});

test("demo: the score collapses and stays at the bottom", async (t) => {
  const api = await startApi(t);
  const scores = [];
  const replies = [];
  for (let i = 0; i < 5; i++) {
    replies.push(textOf(await api.send("Mi prude il naso")));
    scores.push(await api.score());
  }
  assert.deepEqual(scores, [64, 41, 17, 3, 3]);
  assert.equal(new Set(replies).size, 4);
});

test("demo: a serious symptom does not advance the sequence", async (t) => {
  const api = await startApi(t);
  await api.send("Mi prude il naso");
  assertSeriousReply(await api.send("Ho un dolore al petto"));
  assert.equal(await api.score(), 64);
  await api.send("Mi prude il gomito");
  assert.equal(await api.score(), 64);
});

test("demo: after a serious reply the comedy stops until reset", async (t) => {
  const api = await startApi(t);
  const first = await api.send("Ho un dolore al petto");
  for (const message of ["È iniziato due ore fa", "Mi prude il gomito"]) {
    const followUp = await api.send(message);
    assertSeriousReply(followUp);
    assert.equal(followUp.length, 3);
    assert.match(textOf(followUp), /Ricomincia/);
    assert.notEqual(textOf(followUp), textOf(first));
  }
  assert.deepEqual(await api.send("Voglio morire"), first, "a new serious symptom gets the full reply");

  assert.ok(!(await api.send("Mi prude il gomito", "b")).some((event) => event.serious));
  await api.reset();
  assert.ok(!(await api.send("Mi prude il gomito")).some((event) => event.serious));
  assert.equal(await api.score(), 64);
});

test("a restarted server keeps the comedy suspended when the client says so", async (t) => {
  const api = await startApi(t);
  const response = await api.post("Mi prude il gomito", "a", { suspended: true });
  assert.match(await response.text(), /"serious":true[^]+Ricomincia/);
  assertSeriousReply(await api.send("Mi prude il naso"));
});

test("demo: an interrupted reply does not advance the sequence", async (t) => {
  const api = await startApi(t, null, 5);
  await api.send("Mi prude il naso");
  const controller = new AbortController();
  const response = await api.post("Mi prude il gomito", "a", { signal: controller.signal });
  await response.body.getReader().read();
  controller.abort();
  await new Promise((resolve) => setTimeout(resolve, 100));
  await api.send("Mi prude il gomito");
  assert.equal(await api.score(), 41);
});

test("reset restarts one session and leaves the others alone", async (t) => {
  const api = await startApi(t);
  for (const session of ["a", "a", "b", "b"]) await api.send("Mi prude il naso", session);
  assert.equal((await api.reset("a")).status, 200);
  await api.send("Mi prude il naso", "a");
  assert.equal(await api.score("a"), 64);
  assert.equal(await api.score("b"), 41);
});

test("empty or non-text messages are rejected without advancing the sequence", async (t) => {
  const api = await startApi(t);
  for (const message of ["", "  \n ", undefined, null, 42, {}]) {
    assert.equal((await api.post(message)).status, 400);
  }
  await api.send("Mi prude il naso");
  assert.equal(await api.score(), 64);
});

test("demo: portrait and patient record follow the contract", async (t) => {
  const api = await startApi(t);
  const portrait = (await api.get("generateImage")).data;
  assert.equal(portrait.image_url, "/assets/portraits/gomito-ribelle.svg");
  assert.equal(portrait.title, "Sindrome del gomito ribelle");
  assert.match(portrait.description, /girasole/);
  assert.equal((await api.get("userInfo")).data["Attività fisica"], "Camminata quotidiana");
});

test("gemini: a recognised serious symptom never reaches the model", async (t) => {
  const gemini = fakeGemini([]);
  const api = await startApi(t, gemini);
  assertSeriousReply(await api.send("Non riesco a respirare"));
  assert.equal(gemini.requests.length, 0);
});

test("gemini: a case flagged by the model gets the fixed reply", async (t) => {
  const gemini = fakeGemini([["<p>[SE", "RIO]</p>", "<p>Che ridere!</p>"]]);
  const api = await startApi(t, gemini);
  const events = await api.send("Mia nonna dice cose strane da stamattina");
  assertSeriousReply(events);
  assert.doesNotMatch(textOf(events), /SERIO|ridere/);

  assertSeriousReply(await api.send("Mi prude il naso"));
  assert.equal(gemini.requests.length, 1, "the model is not called again");
});

test("gemini: an ordinary reply arrives whole, even when shorter than the marker", async (t) => {
  const api = await startApi(t, fakeGemini([["<p>Si ", "sieda.</p>", "<p>Anzi no, resti in piedi.</p>"], ["Ahi"]]));
  const long = await api.send("Mi prude il naso");
  assert.equal(textOf(long), "<p>Si sieda.</p><p>Anzi no, resti in piedi.</p>");
  assert.ok(!long.some((event) => event.serious));
  assert.deepEqual(await api.send("E ora?"), [{ delta: "Ahi" }, "[DONE]"]);
});

test("gemini: a failed message is not kept in the history", async (t) => {
  t.mock.method(console, "error", () => {});
  const gemini = fakeGemini([["<p>Male, malissimo, peggio di così</p>", new Error("boom")], [], ["Eccomi"]]);
  const api = await startApi(t, gemini);

  const failed = await api.send("primo");
  assert.ok(failed.at(-1).error);
  assert.ok(!failed.includes("[DONE]"));
  assert.ok((await api.send("secondo")).at(-1).error, "an empty reply is a failure");

  await api.send("terzo");
  assert.deepEqual(gemini.requests.at(-1), { history: [], message: "terzo" });
});

test("gemini: serious exchanges stay out of score, record and portrait", async (t) => {
  const gemini = fakeGemini([["Uno"], '{"healthScore": 30}']);
  const api = await startApi(t, gemini);
  await api.send("Mi prude il naso");
  await api.send("Ho un dolore al petto");
  await api.send("Mi prude il gomito");
  await api.score();
  const measured = JSON.stringify(gemini.requests[1].contents);
  assert.match(measured, /Mi prude il naso/);
  assert.doesNotMatch(measured, /dolore al petto|Mi prude il gomito/);
});

test("gemini: the score is a whole number between 0 and 100", async (t) => {
  t.mock.method(console, "error", () => {});
  const gemini = fakeGemini(['```json\n{"healthScore": "12.4"}\n```', '{"healthScore": -5}', '{"healthScore": null}']);
  const api = await startApi(t, gemini);
  assert.equal(await api.score(), 12);
  assert.equal(await api.score(), 0);
  assert.equal((await api.get("healthScore")).status, 500);
});

test("gemini: the patient record is flat and holds only texts and numbers", async (t) => {
  const record = {
    "Età": 29,
    "Attività fisica": "Camminata: ogni giorno",
    Dieta: { frutta: "poca" },
    Allergie: ["polline"],
    Peso: null,
    Sonno: " ",
    Fumo: true,
    Link: "https://example.com",
  };
  const api = await startApi(t, fakeGemini([JSON.stringify(record)]));
  assert.deepEqual((await api.get("userInfo")).data, { "Età": 29, "Attività fisica": "Camminata: ogni giorno" });
});

test("gemini: the portrait carries title and description", async (t) => {
  const api = await startApi(
    t,
    fakeGemini([
      '{"title": "Morbo del naso", "description": "Una persona sospettosa."}',
      { inlineData: { mimeType: "image/png", data: "AAAA" } },
    ]),
  );
  assert.deepEqual((await api.get("generateImage")).data, {
    image_url: "data:image/png;base64,AAAA",
    title: "Morbo del naso",
    description: "Una persona sospettosa.",
  });
});
