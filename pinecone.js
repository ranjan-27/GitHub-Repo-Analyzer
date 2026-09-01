const { Pinecone } = require("@pinecone-database/pinecone");

const pc = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY
});

const index = pc.index(process.env.PINECONE_INDEX_NAME);

async function testPinecone() {
  try {
    const stats = await index.describeIndexStats();

    console.log("✅ Pinecone connected!");
    console.log("Index stats:", stats);
  } catch (error) {
    console.error("❌ Pinecone Error:", error.message);
  }
}

module.exports = {
  index,
  testPinecone
};