const path = require('path');
const fs = require('fs');

const slug = ['fundamentals', 'latency-vs-throughput'];
const basePath = path.join("system-design", ...slug);
const possiblePaths = [
  basePath + ".md",
  path.join(basePath, "README.md"),
  path.join(basePath, "index.md")
];

console.log('Current CWD:', process.cwd());
possiblePaths.forEach(p => {
  const fullPath = path.join(process.cwd(), p);
  const exists = fs.existsSync(fullPath);
  console.log(`Path: ${p} | FullPath: ${fullPath} | Exists: ${exists}`);
});
