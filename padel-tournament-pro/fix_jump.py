import re

with open('src/App.tsx', 'r') as f:
    content = f.read()

# Pattern for the Search Jump Effect block
pattern = r"  // Search Jump Effect\n  useEffect\(\(\) => \{\n    if \(globalSearch.*?\}, \[globalSearch, activeTab, matches, teams, finalRanking\]\);\n\n"
jump_block = re.search(pattern, content, re.DOTALL)

if jump_block:
    # Remove from original location
    content = content.replace(jump_block.group(0), "")
    
    # Insert after `}, [matches]);\n\n` (around line 4690)
    insert_pattern = r"  \}, \[matches\]\);\n\n"
    content = re.sub(insert_pattern, lambda m: m.group(0) + jump_block.group(0), content, count=1)
    
    with open('src/App.tsx', 'w') as f:
        f.write(content)
    print("Fixed finalRanking ordering issue.")
else:
    print("Could not find Search Jump Effect pattern.")
