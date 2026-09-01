
const express = require("express");
const { askRAG } = require("../ragService");

const router = express.Router();

// ==================================================
// POST /api/rag/ask
// ==================================================
//
// Request body:
//
// {
//   "repoUrl": "https://github.com/user/repository",
//   "question": "Where is authentication implemented?"
// }
//
// ==================================================

router.post("/ask", async (req, res) => {
  try {
    const { repoUrl, question } = req.body;

    // ==================================================
    // VALIDATE REPOSITORY URL
    // ==================================================

    if (!repoUrl || !repoUrl.trim()) {
      return res.status(400).json({
        error: "Repository URL is required"
      });
    }

    // ==================================================
    // VALIDATE QUESTION
    // ==================================================

    if (!question || !question.trim()) {
      return res.status(400).json({
        error: "Question is required"
      });
    }

    console.log("\n========================================");
    console.log("🔎 RAG REQUEST");
    console.log("========================================");

    console.log(`📂 Repository: ${repoUrl}`);
    console.log(`❓ Question: ${question}`);

    // ==================================================
    // CALL GENERIC RAG
    // ==================================================

    const answer = await askRAG(
      repoUrl.trim(),
      question.trim()
    );

    // ==================================================
    // RESPONSE
    // ==================================================

    res.json({
      success: true,
      repoUrl: repoUrl.trim(),
      question: question.trim(),
      answer
    });

  } catch (error) {

    console.error(
      "❌ RAG API Error:",
      error.message
    );

    res.status(500).json({
      success: false,
      error: "Failed to generate answer"
    });
  }
});

module.exports = router;
