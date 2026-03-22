const fs = require('fs');
const path = require('path');

function replaceInFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let original = content;

  // Class names matching what's defined in tailwind configs and logic
  content = content.replace(/k-cyan/g, 'k-red');
  content = content.replace(/glow-cyan/g, 'glow-red');
  content = content.replace(/glow-cyan-text/g, 'glow-red-text');
  content = content.replace(/text-k-cyan/g, 'text-k-red');
  content = content.replace(/bg-k-cyan/g, 'bg-k-red');
  content = content.replace(/border-k-cyan/g, 'border-k-red');
  content = content.replace(/hover:bg-k-cyan-dim/g, 'hover:bg-k-red-dim');
  content = content.replace(/to-k-cyan/g, 'to-k-red');
  content = content.replace(/from-k-cyan/g, 'from-k-red');
  
  // Just in case it's missed
  content = content.replace(/cyan/gi, 'red');

  fs.writeFileSync(filePath, content);
}

function processDir(dir) {
  const items = fs.readdirSync(dir);
  for(const item of items) {
    const fullPath = path.join(dir, item);
    if(fs.statSync(fullPath).isDirectory()) {
      processDir(fullPath);
    } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts') || fullPath.endsWith('.css')) {
      replaceInFile(fullPath);
    }
  }
}

processDir(path.join(__dirname, 'src'));
