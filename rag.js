
require("dotenv").config();

const { getRepoFiles } = require("./github");
const { generateEmbedding } = require("./embeddings");
const { index } = require("./pinecone");
const Groq = require("groq-sdk");

// ==================================================
// GROQ CLIENT
// ==================================================

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

// ==================================================
// STOP WORDS
// ==================================================

const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "is",
  "are",
  "was",
  "were",
  "where",
  "what",
  "when",
  "which",
  "who",
  "why",
  "how",
  "does",
  "do",
  "did",
  "can",
  "could",
  "would",
  "should",
  "will",
  "about",
  "from",
  "into",
  "with",
  "without",
  "for",
  "and",
  "or",
  "but",
  "not",
  "this",
  "that",
  "these",
  "those",
  "in",
  "on",
  "at",
  "to",
  "of",
  "by",
  "my",
  "your",
  "their",
  "its",
  "me",
  "you",
  "we",
  "they",
  "it",
  "be",
  "been",
  "being",
  "used",
  "use",
  "using",
  "implemented",
  "implementation",
  "work",
  "works",
  "working",
  "show",
  "find",
  "explain",
  "tell",
  "give",
  "project",
  "repository",
  "repo",
  "code",
  "file",
  "files",
  "source",
  "related",
  "please",
  "tell",
  "me",
]);

// ==================================================
// EXTRACT KEYWORDS
// ==================================================

function extractKeywords(question) {
  const cleaned = question
    .toLowerCase()
    .replace(/[`"'()[\]{}:;,!?]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const words = cleaned
    .split(" ")
    .filter(Boolean);

  const keywords = [];

  for (const word of words) {
    if (STOP_WORDS.has(word)) {
      continue;
    }

    if (word.length < 3) {
      continue;
    }

    keywords.push(word);
  }

  return [...new Set(keywords)];
}

// ==================================================
// NORMALIZE REPOSITORY URL
// ==================================================

function normalizeRepoUrl(repoUrl) {
  return repoUrl
    .trim()
    .replace(/\.git$/, "")
    .replace(/\/$/, "")
    .toLowerCase();
}

// ==================================================
// GET REPOSITORY IDENTIFIER
// Example:
// https://github.com/ranjan-27/Medora
// becomes:
// ranjan-27/medora
// ==================================================

function getRepoIdentifier(repoUrl) {
  const cleanUrl = normalizeRepoUrl(repoUrl);

  const parts = cleanUrl.split("/");

  const owner = parts[parts.length - 2];
  const repo = parts[parts.length - 1];

  return `${owner}/${repo}`;
}

// ==================================================
// EXACT CODE SEARCH
// ==================================================

function exactCodeSearch(files, question) {
  const keywords = extractKeywords(question);

  console.log("\n🔑 Extracted keywords:");
  console.log(
    keywords.length
      ? keywords.join(", ")
      : "No strong keywords found"
  );

  const results = [];

  for (const file of files) {
    const content = file.content || "";

    const lowerContent = content.toLowerCase();
    const lowerPath = file.path.toLowerCase();

    let score = 0;

    const matchedTerms = [];

    // --------------------------------------------------
    // Filename/path match
    // --------------------------------------------------

    for (const keyword of keywords) {
      if (lowerPath.includes(keyword)) {
        score += 10;

        matchedTerms.push(
          `${keyword} [filename]`
        );
      }
    }

    // --------------------------------------------------
    // Source-code keyword match
    // --------------------------------------------------

    for (const keyword of keywords) {
      if (lowerContent.includes(keyword)) {
        score += 3;

        matchedTerms.push(keyword);
      }
    }

    // --------------------------------------------------
    // Import / require detection
    // --------------------------------------------------

    if (
      lowerContent.includes("import ") ||
      lowerContent.includes("require(")
    ) {
      score += 1;
    }

    // --------------------------------------------------
    // Function detection
    // --------------------------------------------------

    if (
      lowerContent.includes("function ") ||
      lowerContent.includes("=>")
    ) {
      score += 1;
    }

    // --------------------------------------------------
    // API detection
    // --------------------------------------------------

    if (
      lowerContent.includes("fetch(") ||
      lowerContent.includes("axios.") ||
      lowerContent.includes("axios(") ||
      lowerContent.includes("http://") ||
      lowerContent.includes("https://") ||
      lowerContent.includes(".post(") ||
      lowerContent.includes(".get(")
    ) {
      score += 2;
    }

    // --------------------------------------------------
    // Environment variable detection
    // --------------------------------------------------

    if (
      lowerContent.includes("process.env.") ||
      lowerContent.includes("import.meta.env")
    ) {
      score += 2;
    }

    // --------------------------------------------------
    // Add relevant file
    // --------------------------------------------------

    if (score > 0) {
      results.push({
        path: file.path,
        content: content,
        score: score,
        matchedTerms: [
          ...new Set(matchedTerms),
        ],
      });
    }
  }

  // Highest score first

  results.sort(
    (a, b) => b.score - a.score
  );

  return results;
}

// ==================================================
// BUILD CONTEXT
// ==================================================

function buildContext(exactResults, semanticResults) {
  const combined = [];

  // --------------------------------------------------
  // Exact matches first
  // --------------------------------------------------

  exactResults
    .slice(0, 7)
    .forEach((file) => {
      combined.push({
        path: file.path,
        content: file.content,
        source: "exact",
        score: file.score,
      });
    });

  // --------------------------------------------------
  // Semantic matches
  // --------------------------------------------------

  semanticResults.matches.forEach((match) => {
    const path =
      match.metadata?.path;

    const content =
      match.metadata?.content;

    if (!path || !content) {
      return;
    }

    const alreadyExists =
      combined.some(
        (item) => item.path === path
      );

    if (!alreadyExists) {
      combined.push({
        path,
        content,
        source: "semantic",
        score: match.score,
      });
    }
  });

  // --------------------------------------------------
  // Limit context
  // --------------------------------------------------

  return combined.slice(0, 10);
}

// ==================================================
// MAIN RAG FUNCTION
// ==================================================

async function rag(repoUrl, question) {
  try {
    // ==================================================
    // VALIDATION
    // ==================================================

    if (!repoUrl || !question) {
      return "Repository URL and question are required.";
    }

    console.log(
      `\n🔎 Question: ${question}`
    );

    console.log(
      `📂 Repository: ${repoUrl}`
    );

    const repoIdentifier =
      getRepoIdentifier(repoUrl);

    console.log(
      `🏷️ Repository ID: ${repoIdentifier}`
    );

    // ==================================================
    // 1. FETCH REPOSITORY
    // ==================================================

    console.log(
      "\n📥 Fetching repository..."
    );

    const files =
      await getRepoFiles(repoUrl);

    console.log(
      `📄 Files fetched: ${files.length}`
    );

    if (!files.length) {
      return "I couldn't find any source files in the repository.";
    }

    // ==================================================
    // SHOW FILES
    // ==================================================

    console.log(
      "\n📋 Files received:"
    );

    files.forEach((file) => {
      console.log(`- ${file.path}`);
    });

    // ==================================================
    // 2. GENERATE QUESTION EMBEDDING
    // ==================================================

    console.log(
      "\n🧠 Generating query embedding..."
    );

    const queryEmbedding =
      await generateEmbedding(question);

    if (!queryEmbedding) {
      return "Failed to generate the question embedding.";
    }

    console.log(
      "🧠 Query embedding generated"
    );

    // ==================================================
    // 3. PINECONE SEMANTIC SEARCH
    // ==================================================

    const semanticResults =
      await index.query({
        vector: queryEmbedding,

        topK: 8,

        includeMetadata: true,

        // Search only vectors belonging
        // to this repository.
        filter: {
          repo: {
            $eq: repoIdentifier,
          },
        },
      });

    console.log(
      `📚 Semantic results: ${
        semanticResults.matches.length
      }`
    );

    // ==================================================
    // 4. EXACT CODE SEARCH
    // ==================================================

    const exactResults =
      exactCodeSearch(
        files,
        question
      );

    console.log(
      `🎯 Exact/code matches: ${
        exactResults.length
      }`
    );

    // --------------------------------------------------
    // Show exact matches
    // --------------------------------------------------

    exactResults
      .slice(0, 10)
      .forEach((result, i) => {
        console.log(
          `   ${i + 1}. ${result.path} → score ${result.score}`
        );

        console.log(
          `      matched: ${
            result.matchedTerms.join(", ")
          }`
        );
      });

    // ==================================================
    // 5. COMBINE RETRIEVAL RESULTS
    // ==================================================

    const finalContext =
      buildContext(
        exactResults,
        semanticResults
      );

    console.log(
      `🧩 Combined context: ${
        finalContext.length
      } chunks`
    );

    // ==================================================
    // 6. BUILD LLM CONTEXT
    // ==================================================

    const context =
      finalContext
        .map((item, index) => {
          return `
--- FILE ${index + 1} ---

Path: ${item.path}

Retrieval source: ${item.source}

Score: ${item.score}

SOURCE CODE:

${item.content}
`;
        })
        .join("\n\n");

    // ==================================================
    // 7. CREATE GENERIC PROMPT
    // ==================================================

    const prompt = `
You are a senior software engineer analyzing a GitHub repository.

Answer the user's question using ONLY the repository source code provided below.

IMPORTANT RULES:

1. Never invent files, functions, classes, APIs, dependencies, endpoints, or implementations.

2. Use actual source code as the primary evidence.

3. If the relevant implementation exists:
   - Give the exact file path.
   - Identify the relevant function, component, class, route, or section.
   - Explain what it does.
   - Show the important code responsible for the functionality.

4. If multiple files participate in the functionality:
   - Explain how the files are connected.
   - Clearly distinguish frontend and backend when applicable.

5. If a frontend file calls a backend API but the backend implementation is not present:
   - Say that the frontend API call is present.
   - Say that the backend implementation is not present in the provided repository.

6. Do not assume a technology is being used merely because it appears in documentation.

7. Prefer actual source code over README descriptions.

8. If the question asks about a library, SDK, API, framework, database, authentication mechanism, or other technology:
   - Look for imports.
   - Look for require statements.
   - Look for actual function calls.
   - Look for configuration.
   - Look for environment variables.
   - Look for API endpoints.
   - Explain the complete chain when available.

9. If the exact answer cannot be supported by the provided source code, say:

"I couldn't find enough information in the repository."

10. Do not mention:
   - Pinecone
   - embeddings
   - semantic search
   - retrieval
   - RAG
   - context construction

unless the user specifically asks about those systems.

USER QUESTION:

${question}

REPOSITORY:

${repoIdentifier}

REPOSITORY SOURCE CODE:

${context}
`;

    // ==================================================
    // 8. ASK GROQ
    // ==================================================

    console.log(
      "\n🤖 Asking Groq...\n"
    );

    const response =
      await groq.chat.completions.create({
        model: "openai/gpt-oss-20b",

        messages: [
          {
            role: "system",

            content:
              "You are a precise GitHub codebase analyzer. Answer only from the provided repository source code. Never hallucinate.",
          },

          {
            role: "user",

            content: prompt,
          },
        ],

        temperature: 0.1,
      });

    // ==================================================
    // 9. GET ANSWER
    // ==================================================

    const answer =
      response.choices?.[0]?.message?.content;

    console.log(
      "🤖 ANSWER:\n"
    );

    console.log(
      answer || "No answer generated."
    );

    // IMPORTANT FOR DEPLOYMENT:
    // Return the answer to the API/controller.

    return (
      answer ||
      "No answer generated."
    );

  } catch (error) {
    console.error(
      "\n❌ RAG Error:",
      error.response?.data ||
        error.message
    );

    return (
      "Sorry, I couldn't analyze the repository right now."
    );
  }
}

// ==================================================
// EXPORT
// ==================================================

// DO NOT hardcode any repository here.
// Your API will provide repoUrl and question.

module.exports = {
  rag,
};

