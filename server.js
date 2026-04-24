const express = require("express");
const cors = require("cors");
require("dotenv").config();
const port = process.env.PORT || 5000;
const { getRepoData } = require("./github");
const { analyzeRepo } = require("./ai");
const { extractJSON } = require("./utils");
const { calculateScore } = require("./scoring");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("🚀 Git AI Backend is running!");
});

app.post("/analyze", async (req, res) => {
  try {
    const { repoUrl } = req.body;

    if (!repoUrl) {
      return res.status(400).json({ error: "Repo URL required" });
    }

    const repoData = await getRepoData(repoUrl);
    if (!repoData) {
      return res.status(400).json({ error: "Invalid repo" });
    }

    const aiText = await analyzeRepo(repoData);
    const aiData = extractJSON(aiText);

    if (aiData.error) {
      console.error("AI Extraction Error:", aiData.error);
      return res.status(500).json({ error: "AI failed to process data" });
    }

    const score = calculateScore(repoData, aiData);

    res.json({
      success: true,
      data: {
        ...aiData,
        score,
      },
    });

  } catch (err) {
    console.error("Server Error Details:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

app.listen(port, () => {
  console.log(`🚀 Server running at ${port}`);
});