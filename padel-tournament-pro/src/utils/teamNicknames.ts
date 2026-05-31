import { Team, Match } from '../App';

export interface TeamProfile {
  nickname: string;
  badge: string;
  description: string;
  badgeBg: string; // Tailwind color class
  textColors: string;
}

// Check if a set score represents a comeback or extreme win
function parsePadelScore(scoreStr?: string): { 
  sets: { t1: number; t2: number }[];
  isComeback: boolean;
  hasTieBreak: boolean;
  totalGamesWon: number;
  totalGamesLost: number;
  isExtremelyDominant: boolean;
} {
  const result = {
    sets: [] as { t1: number; t2: number }[],
    isComeback: false,
    hasTieBreak: false,
    totalGamesWon: 0,
    totalGamesLost: 0,
    isExtremelyDominant: false
  };

  if (!scoreStr) return result;

  // Standardize formats like "6-2 6-3" or "6/2 6/3" or "6-2, 6-3"
  const cleanScore = scoreStr.replace(/,/g, ' ').replace(/\//g, '-').trim();
  const setParts = cleanScore.split(/\s+/).filter(p => p.includes('-'));

  if (setParts.length === 0) return result;

  let setsWonByWinner = 0;
  let setsLostByWinner = 0;
  let firstSetWon = false;

  setParts.forEach((part, index) => {
    // Remove any tiebreak details like 7-6(5) -> 7-6
    const corePart = part.replace(/\(\d+\)/g, '');
    const [s1Str, s2Str] = corePart.split('-');
    
    const s1 = parseInt(s1Str, 10);
    const s2 = parseInt(s2Str, 10);

    if (!isNaN(s1) && !isNaN(s2)) {
      result.sets.push({ t1: s1, t2: s2 });
      
      // Determine if there is a tie-break (e.g. 7-6 or 7-5 or super tie-break like 10-8)
      if ((s1 === 7 && s2 === 6) || (s1 === 6 && s2 === 7) || (s1 >= 10 || s2 >= 10)) {
        result.hasTieBreak = true;
      }

      // Check for extremely dominant sets (6-0 or 6-1 or 6-2)
      if ((s1 === 6 && s2 <= 2) || (s1 <= 2 && s2 === 6)) {
        result.isExtremelyDominant = true;
      }

      if (s1 > s2) {
        if (index === 0) firstSetWon = true;
        setsWonByWinner++;
      } else if (s2 > s1) {
        setsLostByWinner++;
      }

      result.totalGamesWon += s1;
      result.totalGamesLost += s2;
    }
  });

  // If they won the match after losing the first set
  if (setsWonByWinner > setsLostByWinner && !firstSetWon && setParts.length >= 2) {
    result.isComeback = true;
  }

  return result;
}

export function generateDeterministicProfile(team: Team, matches: Match[], futStats: any): TeamProfile {
  // Find all matches for this team
  const teamMatches = matches.filter(m => 
    m.matchStatus === 'finished' && 
    (m.team1Id === team.id || m.team2Id === team.id)
  );

  const teamWins = teamMatches.filter(m => m.winnerId === team.id);
  const teamLosses = teamMatches.filter(m => m.winnerId && m.winnerId !== team.id);

  let totalGamesWon = 0;
  let totalGamesLost = 0;
  let comebackWins = 0;
  let tieBreaksPlayed = 0;
  let ultraDominantWins = 0;

  teamMatches.forEach(m => {
    // Is this team Team 1 or Team 2 in the match?
    const isTeam1 = m.team1Id === team.id;
    const stats = parsePadelScore(m.score);

    if (isTeam1) {
      totalGamesWon += stats.totalGamesWon;
      totalGamesLost += stats.totalGamesLost;
    } else {
      totalGamesWon += stats.totalGamesLost;
      totalGamesLost += stats.totalGamesWon;
    }

    if (stats.hasTieBreak) {
      tieBreaksPlayed++;
    }

    if (m.winnerId === team.id) {
      if (stats.isComeback) comebackWins++;
      if (stats.isExtremelyDominant) ultraDominantWins++;
    }
  });

  // Determine Profile based on highest-matching signatures
  if (comebackWins > 0) {
    return {
      nickname: "Le Retour de l'Espace",
      badge: "🚀",
      description: `Menés au score et déclarés cliniquement perdus, ${team.player1.split(' ')[0]} et ${team.player2.split(' ')[0]} ont la fâcheuse habitude de ressusciter. Un mental en titane sculpté dans la roche.`,
      badgeBg: "bg-purple-100 dark:bg-purple-950/50 border-purple-200 dark:border-purple-800",
      textColors: "text-purple-700 dark:text-purple-400"
    };
  }

  if (ultraDominantWins > 0 && teamLosses.length === 0) {
    return {
      nickname: "Le Mur de Verre",
      badge: "🛡️",
      description: `Infranchissable ! Pour ${team.player1.split(' ')[0]} et ${team.player2.split(' ')[0]}, la vitre arrière est un miroir magique. Ils concèdent si peu de jeux que l'affrontement ressemble à un cours particulier.`,
      badgeBg: "bg-emerald-100 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800",
      textColors: "text-emerald-700 dark:text-emerald-400"
    };
  }

  if (tieBreaksPlayed >= 1 && teamWins.length > 0) {
    return {
      nickname: "Les Rois du Suspense",
      badge: "⏳",
      description: `Pourquoi gagner un match en 20 minutes quand on peut infliger une crise cardiaque au public en 1h30 au tie-break du dernier set ? Solides dans l'adversité et rois du suspense.`,
      badgeBg: "bg-amber-100 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800",
      textColors: "text-amber-700 dark:text-amber-500"
    };
  }

  // Fallback to FUT Stats evaluation
  const AMOR = futStats?.AMOR ?? 75;
  const SERV = futStats?.SERV ?? 75;
  const VOLE = futStats?.VOLE ?? 75;
  const PAR4 = futStats?.PAR4 ?? 75;
  const PAR3 = futStats?.PAR3 ?? 75;
  const MENT = futStats?.MENT ?? 75;

  if (PAR4 > 85 || PAR3 > 85) {
    return {
      nickname: "Les Bombardiers",
      badge: "💣",
      description: `Leurs smashs s'écrasent au sol avec la force d'un astéroïde avant de s'envoler à 4 mètres hors des limites. Spectateurs du premier rang, portez un casque !`,
      badgeBg: "bg-red-100 dark:bg-red-950/50 border-red-200 dark:border-red-800",
      textColors: "text-red-700 dark:text-red-400"
    };
  }

  if (AMOR > 85 || VOLE > 85) {
    return {
      nickname: "Les Chirurgiens du Court",
      badge: "🎯",
      description: `Chaque amortie est une œuvre d'art rétrograde, chaque volée caresse les grilles avec une précision chirurgicale. Leurs adversaires courent beaucoup, souvent pour ramasser la balle.`,
      badgeBg: "bg-cyan-100 dark:bg-cyan-950/50 border-cyan-200 dark:border-cyan-800",
      textColors: "text-cyan-700 dark:text-cyan-400"
    };
  }

  if (MENT > 82) {
    return {
      nickname: "Le Mental en Acier",
      badge: "🧠",
      description: `Rien ne perturbe ${team.player1.split(' ')[0]} et ${team.player2.split(' ')[0]}. Ni une double faute sur point décisif, ni un mauvais rebond. Ils jouent froids comme des icebergs de Sibérie.`,
      badgeBg: "bg-blue-100 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800",
      textColors: "text-blue-700 dark:text-blue-400"
    };
  }

  // Name hash based deterministic presets so all teams get standard fun profiles automatically!
  const hash = team.name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const options = [
    {
      nickname: "La Grille Enchantée",
      badge: "🌀",
      description: `Leurs lobs paraboliques tutoyent le vent corsica et retombent pile au millimètre sur la grille. Un soupçon de chance, mais surtout une dextérité insolente !`,
      badgeBg: "bg-teal-100 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800",
      textColors: "text-teal-700 dark:text-teal-400"
    },
    {
      nickname: "Le Laser Bandeja",
      badge: "⚡",
      description: `Une bandeja tellement tranchante qu'elle rase le filet et glisse sur le sol sans rebondir. Le cauchemar ultime de tous les joueurs en fond de court.`,
      badgeBg: "bg-yellow-100 dark:bg-yellow-950/50 border-yellow-200 dark:border-yellow-800",
      textColors: "text-yellow-700 dark:text-yellow-500"
    },
    {
      nickname: "Les Ambianceurs du Club",
      badge: "📣",
      description: `Ils célèbrent chaque point comme une victoire en finale de Coupe du Monde. Leur enthousiasme est contagieux, surtout à la buvette juste après les matchs.`,
      badgeBg: "bg-pink-100 dark:bg-pink-950/50 border-pink-200 dark:border-pink-800",
      textColors: "text-pink-700 dark:text-pink-400"
    },
    {
      nickname: "Les Maîtres de la Vibora",
      badge: "🐍",
      description: `Un effet slicé dévastateur sur chaque coup en cloche, faisant dévier la balle de façon inexplicable au contact de la vitre arrière. Diabolique !`,
      badgeBg: "bg-indigo-100 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800",
      textColors: "text-indigo-700 dark:text-indigo-400"
    }
  ];

  return options[hash % options.length];
}
