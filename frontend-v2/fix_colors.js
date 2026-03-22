const fs = require('fs');
const path = require('path');

function replaceInDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      replaceInDir(fullPath);
    } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts') || fullPath.endsWith('.css') || fullPath.endsWith('tailwind.config.js')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      
      // text replacements
      content = content.replace(/k-cyan/g, 'k-red');
      content = content.replace(/glow-cyan/g, 'glow-red');
      content = content.replace(/glow-cyan-text/g, 'glow-red-text');
      content = content.replace(/cyan/gi, 'red'); // maybe safe for things like from-cyan-500
      
      // If we replaced cyan with red, we should make sure we didn't break React (e.g., if there were variables).
      // Check if it's tailwind.config.js
      if (fullPath.endsWith('tailwind.config.js')) {
        content = content.replace(/'#00e5ff'/g, "'#DB0011'");
        content = content.replace(/'#00b0cc'/g, "'#99000c'"); // dimmer red
        content = content.replace(/0, 229, 255/g, "219, 0, 17"); // rgba
        content = content.replace(/0,229,255/g, "219,0,17"); // rgba
      }

      // Check index.css variables too
      if (fullPath.endsWith('index.css')) {
        content = content.replace(/0, 229, 255/g, "219, 0, 17"); // rgba
        content = content.replace(/0,229,255/g, "219,0,17"); // rgba
      }
      
      fs.writeFileSync(fullPath, content);
      
    }
  }
}

replaceInDir('./src');
