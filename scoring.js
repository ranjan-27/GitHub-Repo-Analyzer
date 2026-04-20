function calculateScore(repoData, aiData) {
  let score = 0;

  // ⭐ Popularity
  if (repoData.stars > 5000) score += 2;
  else if (repoData.stars > 500) score += 1;

  // 🔄 Activity
  const lastUpdate = new Date(repoData.updated_at);
  const months = (new Date() - lastUpdate) / (1000 * 60 * 60 * 24 * 30);

  if (months < 3) score += 2;
  else if (months < 12) score += 1;

  // 🐛 Issues
  if (repoData.issues < 20) score += 2;
  else if (repoData.issues < 100) score += 1;

  // 📄 README
  if (repoData.readme.length > 1000) score += 2;
  else if (repoData.readme.length > 300) score += 1;

  // 🧠 AI Complexity
  if (aiData.complexity === "Advanced") score += 2;
  else if (aiData.complexity === "Intermediate") score += 1;

  return score;
}

module.exports = { calculateScore };