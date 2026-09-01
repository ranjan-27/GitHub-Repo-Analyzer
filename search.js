require("dotenv").config();

const { generateEmbedding } = require("./embeddings");
const { index } = require("./pinecone");

async function searchCode(question) {
  try {
    console.log(`🔎 Question: ${question}`);

    // 1. Generate query embedding
    const queryEmbedding = await generateEmbedding(question);

    if (!queryEmbedding) {
      console.log("❌ Failed to generate query embedding");
      return;
    }

    console.log("🧠 Query embedding generated");

    // 2. Semantic search
    const results = await index.query({
      vector: queryEmbedding,
      topK: 10,
      includeMetadata: true
    });

    // 3. Technical keywords from the question
    const keywords = question
      .toLowerCase()
      .match(
        /groq|groq-sdk|llm|api|apikey|api_key|chat\.completions|completions\.create|openai|gemini|model|generate/
      ) || [];

    // 4. Re-rank semantic results
    const rankedResults = results.matches.map((match) => {
      const path = (match.metadata?.path || "").toLowerCase();
      const content = (match.metadata?.content || "").toLowerCase();

      let bonus = 0;

      for (const keyword of keywords) {
        if (path.includes(keyword)) {
          bonus += 0.15;
        }

        if (content.includes(keyword)) {
          bonus += 0.10;
        }
      }

      return {
        ...match,
        finalScore: match.score + bonus
      };
    });

    rankedResults.sort((a, b) => b.finalScore - a.finalScore);

    console.log("\n📚 Relevant code:\n");

    // 5. Display top results
    rankedResults.slice(0, 5).forEach((match, i) => {
      console.log(`--- Result ${i + 1} ---`);
      console.log(`Semantic Score: ${match.score}`);
      console.log(`Final Score: ${match.finalScore}`);
      console.log(`File: ${match.metadata?.path}`);
      console.log(`Content:\n${match.metadata?.content}\n`);
    });

  } catch (error) {
    console.error("❌ Search Error:", error.message);
  }
}

searchCode(
  "Where is Groq SDK used in the Medora project? Show the file and the code responsible for calling the Groq LLM API."
);