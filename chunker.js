function chunkFiles(files, chunkSize = 1000) {
  const chunks = [];

  for (const file of files) {
    const content = file.content;

    for (let i = 0; i < content.length; i += chunkSize) {
      const chunk = content.slice(i, i + chunkSize);

      chunks.push({
        path: file.path,
        content: chunk,

        // This is what we will actually embed
        embeddingText: `File: ${file.path}\n\n${chunk}`
      });
    }
  }

  return chunks;
}

module.exports = { chunkFiles };