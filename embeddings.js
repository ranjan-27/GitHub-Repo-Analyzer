require("dotenv").config();

const axios = require("axios");

async function generateEmbedding(text) {
  try {
    const response = await axios.post(
      "https://api.jina.ai/v1/embeddings",
      {
        model: "jina-embeddings-v3",
        input: [text],
        dimensions: 1024,
        task: "retrieval.query"
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.JINA_API_KEY}`,
          "Content-Type": "application/json"
        }
      }
    );

    const embedding = response.data.data[0].embedding;

    console.log("Embedding dimensions:", embedding.length);

    return embedding;

  } catch (error) {
    console.error(
      "Jina Embedding Error:",
      error.response?.data || error.message
    );

    return null;
  }
}

module.exports = { generateEmbedding };