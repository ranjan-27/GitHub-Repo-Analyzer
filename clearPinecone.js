require("dotenv").config();

const { index } = require("./pinecone");

async function clearIndex() {
  try {
    console.log("🗑️ Deleting existing vectors...");

    await index.deleteAll();

    console.log("✅ Pinecone index cleared!");

  } catch (error) {
    console.error("❌ Delete Error:", error.message);
  }
}

clearIndex();