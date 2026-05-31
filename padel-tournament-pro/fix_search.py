import re

with open('src/App.tsx', 'r') as f:
    content = f.read()

# Fix bracket search jump effect
old_bracket_jump = """        return !m.isBye && (
          (team1?.name.toLowerCase().includes(globalSearch.toLowerCase())) || 
          (team2?.name.toLowerCase().includes(globalSearch.toLowerCase()))
        );"""
new_bracket_jump = """        return !m.isBye && (isTeamMatch(team1, globalSearch) || isTeamMatch(team2, globalSearch));"""
content = content.replace(old_bracket_jump, new_bracket_jump)

# Fix search summary top bar
old_search_summary = """{teams.filter(t => t.name.toLowerCase().includes(globalSearch.toLowerCase())).length}"""
new_search_summary = """{teams.filter(t => isTeamMatch(t, globalSearch)).length}"""
content = content.replace(old_search_summary, new_search_summary)

# Fix cellMatch isSearched (Gantt)
old_cell_searched = """                             const isSearched = globalSearch && cellMatch && (
                               (team1?.name.toLowerCase().includes(globalSearch.toLowerCase())) || 
                               (team2?.name.toLowerCase().includes(globalSearch.toLowerCase()))
                             );"""
new_cell_searched = """                             const isSearched = !!(globalSearch && cellMatch && (isTeamMatch(team1, globalSearch) || isTeamMatch(team2, globalSearch)));"""
content = content.replace(old_cell_searched, new_cell_searched)

# Fix match isSearched (list) 1
old_is_searched_1 = """                      const isSearched = globalSearch && !isBye && (
                        (team1?.name.toLowerCase().includes(globalSearch.toLowerCase())) || 
                        (team2?.name.toLowerCase().includes(globalSearch.toLowerCase()))
                      );"""
new_is_searched_1 = """                      const isSearched = !!(globalSearch && !isBye && (isTeamMatch(team1, globalSearch) || isTeamMatch(team2, globalSearch)));"""
content = content.replace(old_is_searched_1, new_is_searched_1)

# Fix match isSearched (list) 2
old_is_searched_2 = """                            const isSearched = globalSearch && !isBye && (
                              (team1?.name.toLowerCase().includes(globalSearch.toLowerCase())) || 
                              (team2?.name.toLowerCase().includes(globalSearch.toLowerCase()))
                            );"""
new_is_searched_2 = """                            const isSearched = !!(globalSearch && !isBye && (isTeamMatch(team1, globalSearch) || isTeamMatch(team2, globalSearch)));"""
content = content.replace(old_is_searched_2, new_is_searched_2)

# Fix match isSearched (list) 3
old_is_searched_3 = """                                  const isSearched = globalSearch && !isBye && (
                                    (team1?.name.toLowerCase().includes(globalSearch.toLowerCase())) || 
                                    (team2?.name.toLowerCase().includes(globalSearch.toLowerCase()))
                                  );"""
new_is_searched_3 = """                                  const isSearched = !!(globalSearch && !isBye && (isTeamMatch(team1, globalSearch) || isTeamMatch(team2, globalSearch)));"""
content = content.replace(old_is_searched_3, new_is_searched_3)

# Fix match isSearched (poules) 
old_is_searched_4 = """                            const isSearched = globalSearch && (
                              (team1?.name.toLowerCase().includes(globalSearch.toLowerCase())) || 
                              (team2?.name.toLowerCase().includes(globalSearch.toLowerCase()))
                            );"""
new_is_searched_4 = """                            const isSearched = !!(globalSearch && (isTeamMatch(team1, globalSearch) || isTeamMatch(team2, globalSearch)));"""
content = content.replace(old_is_searched_4, new_is_searched_4)

# Fix ranking isSearched
old_is_searched_ranking = """const isSearched = globalSearch && rank.team?.name.toLowerCase().includes(globalSearch.toLowerCase());"""
new_is_searched_ranking = """const isSearched = !!(globalSearch && isTeamMatch(rank.team, globalSearch));"""
content = content.replace(old_is_searched_ranking, new_is_searched_ranking)

with open('src/App.tsx', 'w') as f:
    f.write(content)
