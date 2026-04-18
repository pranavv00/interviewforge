const path = require('path');
const fs = require('fs');

// Mocking matter since I can't easily import it without node_modules/node install issues
// But I can check the items at least

const CONTENT_PATH = process.cwd();

function getAllContent(dir) {
  const fullPath = path.join(CONTENT_PATH, dir);
  if (!fs.existsSync(fullPath)) return [];

  const items = fs.readdirSync(fullPath);

  return items
    .filter((item) => !item.startsWith('.') && !['node_modules', 'public', 'src'].includes(item))
    .map((item) => {
      const itemPath = path.join(fullPath, item);
      const stats = fs.statSync(itemPath);
      const isDirectory = stats.isDirectory();

      if (isDirectory) {
        return {
          title: item,
          slug: item,
          type: 'directory',
          children: getAllContent(path.join(dir, item)),
        };
      }

      return {
        title: item,
        slug: item.replace(/\.md$/, ''),
        type: 'file',
      };
    });
}

const res = getAllContent("system-design");
console.log(JSON.stringify(res, null, 2));
