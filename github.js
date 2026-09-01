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

// use github api to get user info and repos



async function getRepoFiles(repoUrl) {
  try {
    const parts = repoUrl.split("/");

    const owner = parts[3];
    let repo = parts[4];

    if (repo.endsWith(".git")) {
      repo = repo.slice(0, -4);
    }

    console.log(`📂 Fetching files from: ${owner}/${repo}`);

    const headers = {
      Accept: "application/vnd.github+json",
    };

    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    // --------------------------------------------------
    // 1. Get repository information
    // --------------------------------------------------

    const repoRes = await axios.get(
      `https://api.github.com/repos/${owner}/${repo}`,
      { headers }
    );

    const defaultBranch = repoRes.data.default_branch;

    console.log(`🌿 Default branch: ${defaultBranch}`);

    // --------------------------------------------------
    // 2. Get complete repository tree
    // --------------------------------------------------

    const treeRes = await axios.get(
      `https://api.github.com/repos/${owner}/${repo}/git/trees/${defaultBranch}?recursive=1`,
      { headers }
    );

    const files = treeRes.data.tree;

    console.log(`🌳 Total tree items: ${files.length}`);

    if (treeRes.data.truncated) {
      console.log("⚠️ GitHub tree was truncated!");
    }

    // --------------------------------------------------
    // 3. Allowed file extensions
    // --------------------------------------------------

    const allowedExtensions = [
      ".js",
      ".jsx",
      ".ts",
      ".tsx",
      ".py",
      ".java",
      ".cpp",
      ".c",
      ".h",
      ".css",
      ".html",
      ".json",
      ".md"
    ];

    // --------------------------------------------------
    // 4. Ignored folders
    // --------------------------------------------------

    const ignoredFolders = [
      "node_modules/",
      ".git/",
      "dist/",
      "build/",
      "coverage/",
      ".next/",
      "vendor/"
    ];

    // --------------------------------------------------
    // 5. Select source files
    // --------------------------------------------------

    const sourceFiles = files.filter((file) => {

      if (file.type !== "blob") {
        return false;
      }

      const path = file.path.toLowerCase();

      const hasAllowedExtension = allowedExtensions.some(
        (ext) => path.endsWith(ext)
      );

      const isIgnored = ignoredFolders.some(
        (folder) => path.includes(folder)
      );

      return hasAllowedExtension && !isIgnored;
    });

    console.log(`📄 Found ${sourceFiles.length} source files`);

    // IMPORTANT:
    // Show backend files specifically
    const backendFiles = sourceFiles.filter((file) =>
      file.path.toLowerCase().startsWith("backend/")
    );

    console.log(`🧠 Backend files found: ${backendFiles.length}`);

    backendFiles.forEach((file) => {
      console.log(`   🔹 ${file.path}`);
    });

    // --------------------------------------------------
    // 6. Fetch file contents
    // --------------------------------------------------

    const repoFiles = [];

    for (const file of sourceFiles) {

      try {

        const blobRes = await axios.get(
          `https://api.github.com/repos/${owner}/${repo}/git/blobs/${file.sha}`,
          { headers }
        );

        const content = Buffer.from(
          blobRes.data.content,
          "base64"
        ).toString("utf-8");

        repoFiles.push({
          path: file.path,
          content: content
        });

      } catch (err) {

        console.log(
          `⚠️ Could not read: ${file.path} → ${err.response?.status || err.message}`
        );

      }
    }

    console.log(
      `✅ Successfully fetched ${repoFiles.length} files`
    );

    // --------------------------------------------------
    // 7. Show backend files successfully fetched
    // --------------------------------------------------

    const fetchedBackendFiles = repoFiles.filter((file) =>
      file.path.toLowerCase().startsWith("backend/")
    );

    console.log(
      `🧠 Backend files successfully fetched: ${fetchedBackendFiles.length}`
    );

    fetchedBackendFiles.forEach((file) => {
      console.log(`   ✅ ${file.path}`);
    });

    return repoFiles;

  } catch (err) {

    console.log(
      "GitHub Files Error:",
      err.response?.data || err.message
    );

    return [];
  }
}

module.exports = {
  getRepoData,
  getRepoFiles
};