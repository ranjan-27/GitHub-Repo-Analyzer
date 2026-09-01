require("dotenv").config();

async function testHF() {
  try {
    const response = await fetch(
      "https://router.huggingface.co/hf-inference/models/sentence-transformers/all-MiniLM-L6-v2",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.HF_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          inputs: {
            source_sentence: "How does JWT authentication work?",
            sentences: [
              "JWT is used for authentication.",
              "The application sends an email notification."
            ]
          }
        })
      }
    );

    const data = await response.json();

    console.log("Status:", response.status);
    console.log("Response:", data);

  } catch (error) {
    console.log("HF Error:", error.message);
  }
}

testHF();