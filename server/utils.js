function parseJsonReply(text) {
  return JSON.parse(text.replace(/```(?:json)?/g, "").trim());
}

/** Keeps the patient record flat and printable: only numbers and non-empty texts that are not links. */
function cleanPatientRecord(record) {
  return Object.fromEntries(
    Object.entries(record).filter(
      ([, value]) =>
        typeof value === "number" || (typeof value === "string" && value.trim() && !/^https?:/i.test(value)),
    ),
  );
}

module.exports = { parseJsonReply, cleanPatientRecord };
