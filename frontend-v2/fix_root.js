const fs = require('fs');
const path = require('path');

let twConfig = fs.readFileSync('tailwind.config.js', 'utf8');

twConfig = twConfig.replace(/k-cyan/g, 'k-red');
twConfig = twConfig.replace(/cyan/gi, 'red');

twConfig = twConfig.replace(/'#00e5ff'/g, "'#DB0011'");
twConfig = twConfig.replace(/'#00b0cc'/g, "'#99000c'");
twConfig = twConfig.replace(/0, 229, 255/g, "219, 0, 17");
twConfig = twConfig.replace(/0,229,255/g, "219,0,17");

fs.writeFileSync('tailwind.config.js', twConfig);

let indexCss = fs.readFileSync('src/index.css', 'utf8');
indexCss = indexCss.replace(/0, 229, 255/g, "219, 0, 17");
indexCss = indexCss.replace(/0,229,255/g, "219,0,17");
indexCss = indexCss.replace(/0 229 255/g, "219 0 17"); // just in case
indexCss = indexCss.replace(/#00e5ff/g, "#DB0011");
indexCss = indexCss.replace(/glow-cyan/g, "glow-red");
indexCss = indexCss.replace(/glow-cyan-text/g, "glow-red-text");
fs.writeFileSync('src/index.css', indexCss);
