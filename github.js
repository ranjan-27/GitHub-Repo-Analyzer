// use github api to get user info and repos
const axios = require('axios');
async function getRepoData(repoUrl) {
  try {
    const parts = repoUrl.split("/");
    const owner = parts[3];
    let repo = parts[4];
    
    // Clean repo name (remove .git if present)
    if (repo.endsWith(".git")) {
      repo = repo.slice(0, -4);
    }

    console.log(`🔍 Fetching GitHub data for: ${owner}/${repo}`);

    const headers = {};
    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `token ${process.env.GITHUB_TOKEN}`;
    }

    const repoRes = await axios.get(
      `https://api.github.com/repos/${owner}/${repo}`,
      { headers }
    );

    let readme = "No README found";

    try{
         const readmeRes = await axios.get(
      `https://api.github.com/repos/${owner}/${repo}/readme`,
      {
        headers: { 
          Accept: "application/vnd.github.v3.raw",
          ...(process.env.GITHUB_TOKEN ? { Authorization: `token ${process.env.GITHUB_TOKEN}` } : {})
        },
      }
      
    );
    readme = readmeRes.data;
    }
    catch(err){
      console.log("No README found for this repo.");
    }

    return {
      name: repoRes.data.name,
      description: repoRes.data.description,
      stars: repoRes.data.stargazers_count,
      forks: repoRes.data.forks_count,
      issues: repoRes.data.open_issues_count,
      language: repoRes.data.language,
      updated_at: repoRes.data.updated_at,
      readme: readme.slice(0, 3000)
    };
  } catch (err) {
    console.log("GitHub Error:", err.message);
    return null;
  }
}

module.exports = { getRepoData}