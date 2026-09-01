require("dotenv").config();

const { generateEmbedding } = require("./embeddings");

async function test() {
  const embedding = await generateEmbedding(
    "Medora is a MERN application for managing medicines."
  );

  if (!embedding) {
    console.log("❌ Embedding failed");
    return;
  }

  console.log("✅ Gemini embedding generated!");
  console.log("Dimensions:", embedding.length);
  console.log("First 5 values:", embedding.slice(0, 5));
}

test();