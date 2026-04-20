const Groq = require("groq-sdk");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

async function analyzeRepo(data) {
  const prompt = `
You are a senior software engineer.

Analyze this GitHub repository and return STRICT JSON ONLY.

Repository Data:
Name: ${data.name}
Description: ${data.description}
Stars: ${data.stars}
Language: ${data.language}

README:
${data.readme}

Return ONLY:
{
  "summary": "short summary",
  "tech_stack": ["tech1", "tech2"],
  "improvements": ["suggestion1", "suggestion2"],
  "complexity": "Beginner | Intermediate | Advanced",
  "readme": "Good | Average | Poor"

}
`;

  const response = await groq.chat.completions.create({
    model: "openai/gpt-oss-120b", // 👈 use this if available
    messages: [{ role: "user", content: prompt }],
    temperature: 0.3,
  });

  return response.choices[0].message.content;
}

module.exports = { analyzeRepo };