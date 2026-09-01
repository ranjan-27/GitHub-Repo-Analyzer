require("dotenv").config();

console.log(
  "GitHub token loaded:",
  process.env.GITHUB_TOKEN ? "YES" : "NO"
);
const { getRepoFiles } = require("./github");
const { chunkFiles } = require("./chunker");

async function test() {
  const files = await getRepoFiles(
    "https://github.com/ranjan-27/Medora"
  );

  const chunks = chunkFiles(files);

  console.log("Total files:", files.length);
  console.log("Total chunks:", chunks.length);

  console.log("\nFirst chunk:");
  console.log(chunks[0]);
}

test();