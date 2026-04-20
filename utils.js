function extractJSON(text) {
  try {
    const match = text.match(/\{[\s\S]*\}/);
    return JSON.parse(match[0]);
  } catch {
    return { error: "Invalid AI response", raw: text };
  }
}

module.exports = { extractJSON };