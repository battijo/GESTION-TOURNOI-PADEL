import fs from 'fs';

const content = fs.readFileSync('src/App.tsx', 'utf-8');

const regex = /  \/\/ Search Jump Effect\n  useEffect\(\(\) => \{\n    if \(globalSearch(?:.|\n)*?\}, \[globalSearch, activeTab, matches, teams, finalRanking\]\);\n\n/;

const match = content.match(regex);

if (match) {
    let newContent = content.replace(match[0], "");
    newContent = newContent.replace("  }, [matches]);\n\n", "  }, [matches]);\n\n" + match[0]);
    fs.writeFileSync('src/App.tsx', newContent, 'utf-8');
    console.log("Fixed finalRanking ordering issue.");
} else {
    console.log("Could not find Search Jump Effect pattern.");
}
