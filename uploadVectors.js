
require("dotenv").config();

const { getRepoFiles } = require("./github");
const { chunkFiles } = require("./chunker");
const { generateEmbedding } = require("./embeddings");
const { index } = require("./pinecone");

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
// -> ranjan-27/medora
// ==================================================

function getRepoIdentifier(repoUrl) {
  const cleanUrl = normalizeRepoUrl(repoUrl);

  const parts = cleanUrl.split("/");

  const owner = parts[parts.length - 2];
  const repo = parts[parts.length - 1];

  if (!owner || !repo) {
    throw new Error("Invalid GitHub repository URL");
  }

  return `${owner}/${repo}`;
}

// ==================================================
// UPLOAD VECTORS
// ==================================================

async function uploadVectors(repoUrl) {
  try {
    if (!repoUrl || !repoUrl.trim()) {
      throw new Error("Repository URL is required");
    }

    const repoIdentifier = getRepoIdentifier(repoUrl);

    console.log("\n========================================");
    console.log("🚀 Starting Repository Indexing");
    console.log("========================================");

    console.log(`📂 Repository: ${repoUrl}`);
    console.log(`🏷️ Repository ID: ${repoIdentifier}`);

    // ==================================================
    // 1. FETCH REPOSITORY
    // ==================================================

    console.log("\n📥 Fetching repository...");

    const files = await getRepoFiles(repoUrl);

    console.log(`📄 Files fetched: ${files.length}`);

    if (!files.length) {
      throw new Error("No repository files found");
    }

    // ==================================================
    // 2. CREATE CHUNKS
    // ==================================================

    console.log("\n✂️ Creating chunks...");

    const chunks = chunkFiles(files);

    console.log(`✂️ Total chunks: ${chunks.length}`);

    if (!chunks.length) {
      throw new Error("No chunks created");
    }

    // ==================================================
    // 3. GENERATE EMBEDDINGS
    // ==================================================

    const vectors = [];

    for (let i = 0; i < chunks.length; i++) {

      const chunk = chunks[i];

      console.log(
        `🧠 Embedding ${i + 1}/${chunks.length}`
      );

      const textToEmbed =
        chunk.embeddingText || chunk.content;

      const embedding =
        await generateEmbedding(textToEmbed);

      if (!embedding) {

        console.log(
          `⚠️ Skipping chunk ${i + 1}`
        );

        continue;
      }

      vectors.push({

        id: `${repoIdentifier}-chunk-${i}`,

        values: embedding,

        metadata: {

          repo: repoIdentifier,

          path: chunk.path,

          content: chunk.content

        }

      });
    }

    console.log(
      `\n📦 Vectors ready: ${vectors.length}`
    );

    if (!vectors.length) {
      throw new Error("No vectors were generated");
    }

    // ==================================================
    // 4. GET REPOSITORY NAMESPACE
    // ==================================================

    const namespace = index.namespace(repoIdentifier);

    console.log(
      `📁 Pinecone namespace: ${repoIdentifier}`
    );

    // ==================================================
    // 5. UPLOAD TO PINECONE
    // ==================================================

    const BATCH_SIZE = 50;

    for (
      let i = 0;
      i < vectors.length;
      i += BATCH_SIZE
    ) {

      const batch = vectors.slice(
        i,
        i + BATCH_SIZE
      );

      console.log(
        `📤 Uploading ${i + 1}-${i + batch.length} of ${vectors.length}`
      );

       await namespace.upsert({
    records: batch
  });
    }

    // ==================================================
    // DONE
    // ==================================================

    console.log(
      "\n========================================"
    );

    console.log(
      "✅ Repository indexed successfully!"
    );

    console.log(
      "========================================"
    );

    console.log(
      `📂 Repository: ${repoIdentifier}`
    );

    console.log(
      `📦 Vectors: ${vectors.length}`
    );

    return {

      success: true,

      repo: repoIdentifier,

      vectors: vectors.length

    };

  } catch (error) {

    console.error(
      "\n❌ Upload Error:",
      error.message
    );

    throw error;
  }
}

// ==================================================
// EXPORT
// ==================================================

module.exports = {
  uploadVectors,
  getRepoIdentifier
};

