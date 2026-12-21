const express = require("express");
const {
  GEMINI_MODEL_TEXT,
  GEMINI_MODEL_IMAGE,
  SERIOUS_MARKER,
  SERIOUS_REPLY,
  SERIOUS_FOLLOW_UP,
  SYSTEM_INSTRUCTION,
  HEALTH_SCORE_PROMPT,
  PATIENT_RECORD_PROMPT,
  PORTRAIT_PROMPT,
  PORTRAIT_STYLE,
} = require("../constants.js");
const { DEMO_REPLIES, DEMO_HEALTH_SCORES, DEMO_PATIENT_RECORD, DEMO_PORTRAIT } = require("../mock/demo.js");
const { isSerious } = require("../serious.js");
const { parseJsonReply, cleanPatientRecord } = require("../utils.js");

// Text held back before the first delta: enough to spot the marker even behind stray tags or code fences.
const MARKER_WINDOW = 40;

class SeriousCaseError extends Error {}

/** `genAI` is the Gemini client, or null to run the scripted demo. */
function createPromptsRouter(genAI, { chunkDelay = 18 } = {}) {
  const router = express.Router();
  // sessionId -> { exchanges: [{ message, reply }], suspended, record, score }.
  // A serious reply suspends the comedy until reset; serious exchanges are never recorded.
  const sessions = new Map();

  function getSession(req) {
    const id = req.headers["x-session-id"] || "default";
    if (!sessions.has(id)) sessions.set(id, { exchanges: [], suspended: false, record: null, score: null });
    return sessions.get(id);
  }

  async function* demoReply(session) {
    const text = atStep(DEMO_REPLIES, session.exchanges.length);
    for (const chunk of text.match(/.{1,4}/gs)) {
      yield chunk;
      await new Promise((resolve) => setTimeout(resolve, chunkDelay));
    }
  }

  async function* geminiReply(session, message) {
    const model = genAI.getGenerativeModel({ model: GEMINI_MODEL_TEXT, systemInstruction: SYSTEM_INSTRUCTION });
    const chat = model.startChat({ history: toGeminiHistory(session.exchanges) });
    const { stream } = await chat.sendMessageStream(message);

    let head = "";
    let released = false;
    for await (const chunk of stream) {
      if (released) {
        yield chunk.text();
        continue;
      }
      head += chunk.text();
      if (head.includes(SERIOUS_MARKER)) throw new SeriousCaseError();
      if (head.length >= MARKER_WINDOW) {
        released = true;
        yield head;
      }
    }
    if (!released) yield head;
  }

  /** Asks the text model for JSON about the consultation so far. */
  async function askAboutConsultation(session, prompt) {
    const model = genAI.getGenerativeModel({ model: GEMINI_MODEL_TEXT });
    const { response } = await model.generateContent({
      contents: [...toGeminiHistory(session.exchanges), { role: "user", parts: [{ text: prompt }] }],
    });
    return parseJsonReply(response.text());
  }

  router.post("/stream", async (req, res) => {
    const message = req.body.messagePrompt;
    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ success: false, error: "messagePrompt must be a non-empty string." });
    }

    const session = getSession(req);
    // Sessions live in memory: after a restart only the client still knows that the comedy is over.
    if (req.body.suspended === true) session.suspended = true;
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const send = (event) => res.write(`data: ${JSON.stringify(event)}\n\n`);
    const sendSerious = (text) => {
      session.suspended = true;
      send({ serious: true });
      send({ delta: text });
      res.end("data: [DONE]\n\n");
    };

    if (isSerious(message)) return sendSerious(SERIOUS_REPLY);
    if (session.suspended) return sendSerious(SERIOUS_FOLLOW_UP);

    let reply = "";
    try {
      for await (const delta of genAI ? geminiReply(session, message) : demoReply(session)) {
        if (res.destroyed) return;
        if (!delta) continue;
        reply += delta;
        send({ delta });
      }
      if (!reply) throw new Error("Empty reply from the model");
    } catch (error) {
      if (error instanceof SeriousCaseError) return sendSerious(SERIOUS_REPLY);
      console.error(error);
      send({ error: "Stream failed." });
      return res.end();
    }

    session.exchanges.push({ message, reply });
    res.end("data: [DONE]\n\n");
  });

  router.delete("/conversation", (req, res) => {
    sessions.delete(req.headers["x-session-id"] || "default");
    res.json({ success: true });
  });

  router.get("/healthScore", async (req, res) => {
    const session = getSession(req);
    if (!genAI) {
      const lastStep = Math.max(0, session.exchanges.length - 1);
      return res.json({ success: true, data: { healthScore: atStep(DEMO_HEALTH_SCORES, lastStep) } });
    }

    try {
      const previous = session.score === null ? "" : `\nIl punteggio precedente era ${session.score}.`;
      const score = parseFloat((await askAboutConsultation(session, HEALTH_SCORE_PROMPT + previous)).healthScore);
      if (Number.isNaN(score)) throw new Error("The model returned no score");
      session.score = Math.min(100, Math.max(0, Math.round(score)));
      res.json({ success: true, data: { healthScore: session.score } });
    } catch (error) {
      fail(res, error);
    }
  });

  router.get("/userInfo", async (req, res) => {
    if (!genAI) return res.json({ success: true, data: DEMO_PATIENT_RECORD });

    const session = getSession(req);
    try {
      const previous = session.record ? `\nAggiorna e completa la scheda precedente: ${JSON.stringify(session.record)}` : "";
      session.record = cleanPatientRecord(await askAboutConsultation(session, PATIENT_RECORD_PROMPT + previous));
      res.json({ success: true, data: session.record });
    } catch (error) {
      fail(res, error);
    }
  });

  router.get("/generateImage", async (req, res) => {
    if (!genAI) return res.json({ success: true, data: DEMO_PORTRAIT });

    try {
      const { title, description } = await askAboutConsultation(getSession(req), PORTRAIT_PROMPT);
      if (!title || !description) throw new Error("The model returned an incomplete portrait");

      const imageModel = genAI.getGenerativeModel({ model: GEMINI_MODEL_IMAGE });
      const { response } = await imageModel.generateContent({
        contents: [{ role: "user", parts: [{ text: `${description} ${PORTRAIT_STYLE}` }] }],
        generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
      });
      const image = response.candidates[0].content.parts.find((part) => part.inlineData)?.inlineData;
      if (!image) throw new Error("No image returned from Gemini");

      res.json({
        success: true,
        data: { image_url: `data:${image.mimeType};base64,${image.data}`, title, description },
      });
    } catch (error) {
      fail(res, error);
    }
  });

  return router;
}

function atStep(items, step) {
  return items[Math.min(step, items.length - 1)];
}

function toGeminiHistory(exchanges) {
  return exchanges.flatMap(({ message, reply }) => [
    { role: "user", parts: [{ text: message }] },
    { role: "model", parts: [{ text: reply }] },
  ]);
}

function fail(res, error) {
  console.error(error);
  res.status(500).json({ success: false, error: "There was an issue on the server." });
}

module.exports = createPromptsRouter;
