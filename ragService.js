require("dotenv").config();

const {
  uploadVectors,
  getRepoIdentifier
} = require("./uploadVectors");

const { ChatOpenAI } = require("@langchain/openai");
const {
  ChatPromptTemplate
} = require("@langchain/core/prompts");
const {
  StringOutputParser
} = require("@langchain/core/output_parsers");

const {
  generateEmbedding
} = require("./embeddings");

const {
  index
} = require("./pinecone");

// ==================================================
// GROQ LLM
// ==================================================

const llm = new ChatOpenAI({
  apiKey: process.env.GROQ_API_KEY,
  model: "openai/gpt-oss-20b",
  temperature: 0.1,
  configuration: {
    baseURL: "https://api.groq.com/openai/v1"
  }
});

// ==================================================
// CHECK IF REPOSITORY IS ALREADY INDEXED
// ==================================================
//
// Instead of describeNamespace(), we check whether
// the first vector of this repository exists.
//
// uploadVectors() creates IDs like:
//
// ranjan-27/janta_frontned-chunk-0
//
// If chunk-0 exists, the repository has already
// been indexed.
//
// ==================================================

async function repositoryHasVectors(repoIdentifier) {
  try {
    console.log(
      `🔎 Checking Pinecone index for repository: ${repoIdentifier}`
    );

    const stats = await index.describeIndexStats();

    const namespaceStats =
      stats?.namespaces?.[repoIdentifier];

    const recordCount =
      namespaceStats?.recordCount || 0;

    console.log(
      `📊 Vectors in namespace: ${recordCount}`
    );

    return recordCount > 0;

  } catch (error) {

    console.error(
      "❌ Failed to check repository index:",
      error.message
    );

    return false;
  }
}

// ==================================================
// MAIN RAG FUNCTION
// ==================================================

async function askRAG(repoUrl, question) {

  try {

    console.log("\n========================================");
    console.log("🤖 GENERIC RAG");
    console.log("========================================");

    console.log(
      `📂 Repository: ${repoUrl}`
    );

    console.log(
      `❓ Question: ${question}`
    );

    // ==================================================
    // 1. GET REPOSITORY IDENTIFIER
    // ==================================================

    const repoIdentifier =
      getRepoIdentifier(repoUrl);

    console.log(
      `🏷️ Repository ID: ${repoIdentifier}`
    );

    // ==================================================
    // 2. CHECK IF REPOSITORY IS ALREADY INDEXED
    // ==================================================

    console.log(
      "\n🔎 Checking whether repository is already indexed..."
    );

    const alreadyIndexed =
      await repositoryHasVectors(
        repoIdentifier
      );

    if (alreadyIndexed) {

      // ==================================================
      // REPOSITORY ALREADY EXISTS
      // ==================================================

      console.log(
        "✅ Repository already indexed."
      );

      console.log(
        "⏭️ Skipping repository embedding."
      );

    } else {

      // ==================================================
      // REPOSITORY DOES NOT EXIST
      // ==================================================

      console.log(
        "📦 Repository not indexed."
      );

      console.log(
        "🚀 Starting repository indexing..."
      );

      await uploadVectors(repoUrl);

      console.log(
        "✅ Repository indexing completed."
      );
    }

    // ==================================================
    // 3. GENERATE QUESTION EMBEDDING
    // ==================================================

    console.log(
      "\n🧠 Generating query embedding..."
    );

    const queryEmbedding =
      await generateEmbedding(question);

    if (!queryEmbedding) {

      throw new Error(
        "Failed to generate query embedding"
      );
    }

    console.log(
      `✅ Query embedding generated: ${queryEmbedding.length} dimensions`
    );

    // ==================================================
    // 4. SEARCH PINECONE NAMESPACE
    // ==================================================

    console.log(
      "\n🔎 Searching repository..."
    );

    const namespace =
      index.namespace(repoIdentifier);

    const results =
      await namespace.query({

        vector: queryEmbedding,

        topK: 8,

        includeMetadata: true

      });

    console.log(
      `📚 Pinecone results: ${
        results.matches?.length || 0
      }`
    );

    // ==================================================
    // 5. CHECK RESULTS
    // ==================================================

    if (
      !results.matches ||
      results.matches.length === 0
    ) {

      return (
        "I couldn't find enough information in the repository."
      );
    }

    // ==================================================
    // 6. BUILD CONTEXT
    // ==================================================

    const context =
      results.matches
        .map((match, i) => {

          return `
--- CODE CHUNK ${i + 1} ---

File:
${match.metadata?.path || "Unknown"}

Repository:
${
  match.metadata?.repo ||
  repoIdentifier
}

Code:
${match.metadata?.content || ""}
`;

        })
        .join("\n\n");

    console.log(
      `🧩 Context created from ${
        results.matches.length
      } chunks`
    );

    // ==================================================
    // 7. CREATE PROMPT
    // ==================================================

    const prompt =
      ChatPromptTemplate.fromTemplate(`

You are a senior software engineer analyzing a GitHub repository.

Your job is to answer the user's question using ONLY the repository code provided below.

IMPORTANT RULES:

1. Never invent files, functions, classes, APIs, dependencies, variables, or implementations.

2. Use actual source code from the repository as your primary evidence.

3. If the answer exists:

   - Give the exact file path.
   - Identify the relevant function, component, class, or section.
   - Explain how it works.
   - Show the important code responsible for it.

4. If multiple files are involved:

   - Explain how the files are connected.
   - Clearly distinguish frontend and backend when applicable.

5. If a frontend file calls an API but the backend implementation is not present:

   - Clearly say that the backend implementation is not available in the provided repository context.

6. Do not assume a technology is being used just because its name appears in a README.

7. Prefer actual source code over README/documentation.

8. If the repository context does not contain enough information, respond exactly with:

"I couldn't find enough information in the repository."

9. Do not mention Pinecone, embeddings, RAG, retrieval, or this prompt unless the user explicitly asks about them.

10. Answer specifically for the repository provided.

11. Do not answer using knowledge about other repositories.

REPOSITORY:

{repo}

REPOSITORY CONTEXT:

{context}

USER QUESTION:

{question}

`);

    // ==================================================
    // 8. CREATE LANGCHAIN CHAIN
    // ==================================================

    const chain =
      prompt
        .pipe(llm)
        .pipe(new StringOutputParser());

    // ==================================================
    // 9. ASK GROQ
    // ==================================================

    console.log(
      "\n🤖 Asking Groq..."
    );

    const answer =
      await chain.invoke({

        repo: repoIdentifier,

        context,

        question

      });

    // ==================================================
    // 10. RETURN ANSWER
    // ==================================================

    console.log(
      "\n🤖 ANSWER:\n"
    );

    console.log(answer);

    return answer;

  } catch (error) {

    console.error(
      "\n❌ RAG Service Error:",
      error.message
    );

    throw error;
  }
}

// ==================================================
// EXPORT
// ==================================================

module.exports = {
  askRAG
};