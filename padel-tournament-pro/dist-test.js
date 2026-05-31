// test-loop.js
var fs = require("fs");
var code = fs.readFileSync("src/App.tsx", "utf8");
var startIndex = code.indexOf("const getNextPowerOfTwo =");
var endIndex = code.indexOf("// --- Component ---");
var extracted = code.substring(startIndex, endIndex);
var testCode = `
${extracted}

const teams = Array.from({ length: 16 }, (_, i) => ({ 
  id: "d" + i, name: "D" + i, player1: "", player2: "" 
}));

console.log("Testing standard 16");
generateBracket(teams, 0, "barrage", {top:[1], bottom:[2]}, "standard");
console.log("Done standard 16");

console.log("Testing standard 0");
generateBracket([], 0, "barrage", {top:[], bottom:[]}, "standard");
console.log("Done standard 0");

const teams10 = Array.from({ length: 10 }, (_, i) => ({ 
  id: "d" + i, name: "D" + i, player1: "", player2: "" 
}));
console.log("Testing poules 10");
generateBracket(teams10, 0, "barrage", {top:[], bottom:[]}, "poules");
console.log("Done poules 10");

`;
fs.writeFileSync("test-loop.js", testCode);
