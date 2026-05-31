/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp, increment, collection, query, where, getDocs, deleteDoc, addDoc, orderBy, limit } from 'firebase/firestore';
import { signInWithPopup, GoogleAuthProvider, onAuthStateChanged, signOut } from 'firebase/auth';
import { db, auth } from './firebase';
import { 
  Users, 
  Settings, 
  ArrowUp,
  ArrowDown,
  RefreshCcw,
  ChevronRight, 
  LayoutGrid, 
  ListOrdered, 
  Plus, 
  GripHorizontal,
  Palette,
  Trash2, 
  Play, 
  Medal,
  Info,
  Printer,
  Moon,
  Sun,
  X,
  Check,
  ClipboardCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Upload,
  Trophy,
  AlertCircle,
  Camera,
  MonitorPlay,
  Share2,
  LogOut,
  Cloud,
  MapPin,
  Search,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ArrowRight,
  ArrowLeft,
  Menu,
  ArrowLeftRight,
  Pencil,
  Eye,
  Smartphone,
  ExternalLink,
  Bell,
  BellRing,
  BookOpen,
  HelpCircle,
  ShieldAlert,
  EyeOff,
  RefreshCw,
  Mic,
  Star,
  Download,
  Newspaper,
  Zap,
  Sparkles,
  Volume2,
  VolumeX,
  Lock,
  Flame,
  Target,
  Copy
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateDeterministicProfile } from './utils/teamNicknames';
import confetti from 'canvas-confetti';
import { toPng } from 'html-to-image';
import Markdown from 'react-markdown';

// const io = null; // socket.io-client removed for troubleshooting

const PadelRackets = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    {/* Racket 1 (Top Right to Bottom Left) */}
    <circle cx="17" cy="7" r="5" />
    <line x1="13.5" y1="10.5" x2="6" y2="18" strokeWidth="3" />
    {/* Racket 2 (Top Left to Bottom Right) */}
    <circle cx="7" cy="7" r="5" />
    <line x1="10.5" y1="10.5" x2="18" y2="18" strokeWidth="3" />
    {/* Holes Racket 1 */}
    <circle cx="17" cy="7" r="0.5" fill="currentColor" />
    <circle cx="15.5" cy="5.5" r="0.5" fill="currentColor" />
    <circle cx="18.5" cy="8.5" r="0.5" fill="currentColor" />
    {/* Holes Racket 2 */}
    <circle cx="7" cy="7" r="0.5" fill="currentColor" />
    <circle cx="5.5" cy="5.5" r="0.5" fill="currentColor" />
    <circle cx="8.5" cy="8.5" r="0.5" fill="currentColor" />
  </svg>
);

const TennisBall = ({ className }: { className?: string }) => (
  <img 
    src="https://i.postimg.cc/1zCSzw7y/20260324-103457.png" 
    alt="Tennis Ball" 
    className={className} 
    referrerPolicy="no-referrer" 
    crossOrigin="anonymous"
  />
);

const getPublicOrigin = () => {
  return window.location.origin.replace('ais-dev-', 'ais-pre-');
};

const getTournamentUrl = (id: string | null, params: Record<string, string> = {}) => {
  const origin = getPublicOrigin();
  // Force path to '/' to avoid internal AI Studio iframe paths breaking the URL
  const path = window.location.pathname.startsWith('/r/applet/') ? '/' : '/';
  const baseUrl = origin + path;
  const searchParams = new URLSearchParams();
  if (id) searchParams.set('t', id);
  Object.entries(params).forEach(([k, v]) => searchParams.set(k, v));
  const search = searchParams.toString();
  return baseUrl + (search ? '?' + search : '');
};

const getInternalTournamentUrl = (id: string | null, params: Record<string, string> = {}) => {
  const baseUrl = window.location.origin + '/';
  const searchParams = new URLSearchParams();
  if (id) searchParams.set('t', id);
  Object.entries(params).forEach(([k, v]) => searchParams.set(k, v));
  const search = searchParams.toString();
  return baseUrl + (search ? '?' + search : '');
};

// --- Types ---

type TournamentType = '' | 'P25' | 'P50' | 'P100' | 'P250';
type Category = '' | 'Masculin' | 'Féminin' | 'Mixte';

export interface Team {
  id: string;
  name: string;
  player1: string;
  player2: string;
  photoUrl?: string;
  seed?: number;
  preferredHalf?: 'top' | 'bottom';
  isReal?: boolean;
}

interface LiveScore {
  team1: { sets: number, games: number, points: string };
  team2: { sets: number, games: number, points: string };
}

const isTeamMatch = (team: Team | undefined, query: string) => {
  if (!team || !query) return false;
  const q = query.toLowerCase();
  return team.name.toLowerCase().includes(q) || team.player1.toLowerCase().includes(q) || team.player2.toLowerCase().includes(q);
};

export interface Match {
  id: string;
  team1Id?: string;
  team2Id?: string;
  winnerId?: string;
  score?: string;
  liveScore?: LiveScore;
  time?: string;
  court?: string;
  matchStatus?: 'waiting' | 'called' | 'warming_up' | 'in_progress' | 'finished';
  round: number;
  position: number;
  type: 'main' | 'consolation' | 'poule';
  classificationRank?: string;
  startRank?: number;
  endRank?: number;
  isClassification?: boolean;
  sourceMatchIds?: [string, string];
  // New fields for easier propagation
  winnerTargetId?: string;
  winnerTargetSlot?: 1 | 2;
  loserTargetId?: string;
  loserTargetSlot?: 1 | 2;
  winnerTargetPouleId?: string;
  loserTargetPouleId?: string;
  pouleId?: string;
  isLive?: boolean;
  isBye?: boolean;
  sourcePouleA?: string;
  sourceRankA?: number;
  sourcePouleB?: string;
  sourceRankB?: number;
  winnerRank?: number;
  loserRank?: number;
  // For grouping into separate brackets
  treeId?: string;
  treeName?: string;
  // For UI rendering of future BYEs
  isReal?: boolean;
  t1Real?: boolean;
  t2Real?: boolean;
  isCollapsed?: boolean;
}

export interface Poule {
  id: string;
  name: string;
  startRank: number;
  endRank: number;
  teamIds: string[];
}

// --- Constants ---

const DEFAULT_NUM_TEAMS = 16;
const DEFAULT_NUM_SEEDS = 4;

// --- Helper Functions ---

const getNextPowerOfTwo = (n: number) => {
  let power = 1;
  while (power < n) power *= 2;
  return power;
};

const generateBracket = (teams: Team[], numSeeds: number, consolationFormat: 'poule' | 'barrage', seedPlacement: {top: number[], bottom: number[]}, bracketFormat: 'standard' | 'staggered_16' | 'poules' | 'staggered_10' = 'standard'): { matches: Match[], poules: Poule[] } => {
  const n = teams.length;
  const isStaggered16 = bracketFormat === 'staggered_16' && n === 16;
  const isStaggered10 = bracketFormat === 'staggered_10' && n === 10;
  const isPoules = bracketFormat === 'poules' && n <= 10;
  
  const bracketSize = isStaggered16 ? 32 : (isStaggered10 ? 16 : getNextPowerOfTwo(n));
  const tournamentSize = isStaggered16 ? 16 : (isStaggered10 ? 10 : bracketSize);
  const numRounds = Math.log2(bracketSize);
  const matches: Match[] = [];
  const poules: Poule[] = [];

  if (isPoules) {
    const nA = Math.ceil(n / 2);
    const nB = Math.floor(n / 2);
    if (n <= 5) {
      const pouleId = 'poule-1';
      poules.push({ id: pouleId, name: 'Poule Unique', startRank: 1, endRank: n, teamIds: [] });
      const numMatches = (n * (n - 1)) / 2;
      for (let i = 0; i < numMatches; i++) {
        matches.push({
          id: `${pouleId}-m${i}`, round: 0, position: i, type: 'poule', pouleId,
          treeId: 'tree-1', treeName: 'Poule Unique', startRank: 1, endRank: n, isClassification: false
        });
      }
    } else {
      poules.push({ id: 'poule-a', name: 'Poule A', startRank: 1, endRank: nA, teamIds: [] });
      poules.push({ id: 'poule-b', name: 'Poule B', startRank: nA + 1, endRank: n, teamIds: [] });
      
      for (let i = 0; i < (nA * (nA - 1)) / 2; i++) {
        matches.push({ id: `poule-a-m${i}`, round: 0, position: i, type: 'poule', pouleId: 'poule-a', treeId: 'tree-poule-a', treeName: 'Poule A', startRank: 1, endRank: nA, isClassification: false });
      }
      for (let i = 0; i < (nB * (nB - 1)) / 2; i++) {
        matches.push({ id: `poule-b-m${i}`, round: 0, position: i, type: 'poule', pouleId: 'poule-b', treeId: 'tree-poule-b', treeName: 'Poule B', startRank: nA + 1, endRank: n, isClassification: false });
      }
    }

    // Assign initial teams to poules taking seeds into account
    // For n<=5: all in poule-1
    // For 2 poules: S1->A, S2->B, S3->B, S4->A, rest alternating
    let tA: string[] = [];
    let tB: string[] = [];
    if (n > 5) {
      teams.forEach((t, i) => {
        if (t.seed === 1) tA.push(t.id);
        else if (t.seed === 2) tB.push(t.id);
        else if (t.seed === 3) tB.push(t.id);
        else if (t.seed === 4) tA.push(t.id);
        else {
          if (tA.length <= tB.length) tA.push(t.id);
          else tB.push(t.id);
        }
      });
      // Ensure sizes are correct
      while (tA.length > nA) tB.push(tA.pop()!);
      while (tB.length > nB) tA.push(tB.pop()!);
      
      poules[0].teamIds = tA;
      poules[1].teamIds = tB;
    } else {
      poules[0].teamIds = teams.map(t => t.id);
    }
    
    // Auto generate matches for those poules
    poules.forEach(p => {
        const pouleMatches = matches.filter(m => m.pouleId === p.id).sort((a, b) => a.position - b.position);
        const pn = p.teamIds.length;
        let pairings: [number, number][] = [];
        for (let i = 0; i < pn; i++) {
          for (let j = i + 1; j < pn; j++) {
            pairings.push([i, j]);
          }
        }

        pairings.forEach(([i, j], idx) => {
          if (pouleMatches[idx]) {
            pouleMatches[idx].team1Id = p.teamIds[i];
            pouleMatches[idx].team2Id = p.teamIds[j];
          }
        });
    });
    
    // Final phase matches for 2 poules
    if (n > 5) {
      const sf1Id = 'sf-1';
      const sf2Id = 'sf-2';
      const f1Id = 'f-1';
      const pfId = 'pf-1';
      
      matches.push({
        id: sf1Id, round: 0, position: 0, type: 'main',
        treeId: 'tree-final', treeName: 'Phase Finale',
        startRank: 1, endRank: 4, isClassification: false,
        winnerTargetId: f1Id, winnerTargetSlot: 1,
        loserTargetId: pfId, loserTargetSlot: 1,
        sourcePouleA: 'poule-a', sourceRankA: 1,
        sourcePouleB: 'poule-b', sourceRankB: 2
      } as any);

      matches.push({
        id: sf2Id, round: 0, position: 1, type: 'main',
        treeId: 'tree-final', treeName: 'Phase Finale',
        startRank: 1, endRank: 4, isClassification: false,
        winnerTargetId: f1Id, winnerTargetSlot: 2,
        loserTargetId: pfId, loserTargetSlot: 2,
        sourcePouleA: 'poule-b', sourceRankA: 1,
        sourcePouleB: 'poule-a', sourceRankB: 2
      } as any);

      matches.push({
        id: f1Id, round: 1, position: 0, type: 'main',
        treeId: 'tree-final', treeName: 'Phase Finale',
        startRank: 1, endRank: 2, isClassification: false,
        winnerRank: 1, loserRank: 2
      });

      matches.push({
        id: pfId, round: 1, position: 1, type: 'main',
        treeId: 'tree-final', treeName: 'Phase Finale',
        startRank: 3, endRank: 4, isClassification: true, classificationRank: 'Places 3-4',
        winnerRank: 3, loserRank: 4
      });
    }

    // In Poules mode format, we just return the poules. Final phases are not auto-connected to save complexity of UI.
    // Instead, the poules will just act as a standard ranking.
    // The user can view "RÉSULTATS" to see the ranking. 
    matches.forEach(m => {
      m.isReal = true;
      m.t1Real = !!m.team1Id;
      m.t2Real = !!m.team2Id;
    }); 
    return { matches, poules };
  }

  if (isStaggered10) {
    // Custom staggered bracket for 10 teams
    // Match mapping:
    // Pre-Cadrage (Round 0)
    // m_pc1: T7 vs T10
    // m_pc2: T8 vs T9

    // Cadrage (Round 1)
    // m_c1: T5 vs W(m_pc1)
    // m_c2: T6 vs W(m_pc2)

    // Quarters (Round 2)
    // m_qf1: S4 vs W(m_c1)
    // m_qf2: S3 vs W(m_c2)

    // Semis (Round 3)
    // m_sf1: S1 vs W(m_qf1)
    // m_sf2: S2 vs W(m_qf2)

    // Final & Small Final (Round 4)

    // We only create this structure and let the generic team assignment handle or leave blank.
    // To make it easy, we will use hardcoded targets.

    const treeId = 'tree-1';
    const treeName = 'Tableau Principal';

    matches.push({ id: 'm_pc1', round: 0, position: 0, type: 'main', classificationRank: 'Pre-Cadrage', startRank: 1, endRank: 10, isClassification: false, treeId, treeName, winnerTargetId: 'm_c1', winnerTargetSlot: 2 });
    matches.push({ id: 'm_pc2', round: 0, position: 1, type: 'main', classificationRank: 'Pre-Cadrage', startRank: 1, endRank: 10, isClassification: false, treeId, treeName, winnerTargetId: 'm_c2', winnerTargetSlot: 2 });

    matches.push({ id: 'm_c1', round: 1, position: 0, type: 'main', classificationRank: 'Cadrage', startRank: 1, endRank: 10, isClassification: false, treeId, treeName, winnerTargetId: 'm_qf1', winnerTargetSlot: 2 });
    matches.push({ id: 'm_c2', round: 1, position: 1, type: 'main', classificationRank: 'Cadrage', startRank: 1, endRank: 10, isClassification: false, treeId, treeName, winnerTargetId: 'm_qf2', winnerTargetSlot: 2 });

    matches.push({ id: 'm_qf1', round: 2, position: 0, type: 'main', classificationRank: '1/4 Finale', startRank: 1, endRank: 10, isClassification: false, treeId, treeName, winnerTargetId: 'm_sf1', winnerTargetSlot: 2 });
    matches.push({ id: 'm_qf2', round: 2, position: 1, type: 'main', classificationRank: '1/4 Finale', startRank: 1, endRank: 10, isClassification: false, treeId, treeName, winnerTargetId: 'm_sf2', winnerTargetSlot: 2 });

    matches.push({ id: 'm_sf1', round: 3, position: 0, type: 'main', classificationRank: 'Demi-finales', startRank: 1, endRank: 10, isClassification: false, treeId, treeName, winnerTargetId: 'm_f', winnerTargetSlot: 1, loserTargetId: 'm_sf', loserTargetSlot: 1 });
    matches.push({ id: 'm_sf2', round: 3, position: 1, type: 'main', classificationRank: 'Demi-finales', startRank: 1, endRank: 10, isClassification: false, treeId, treeName, winnerTargetId: 'm_f', winnerTargetSlot: 2, loserTargetId: 'm_sf', loserTargetSlot: 2 });

    matches.push({ id: 'm_f', round: 4, position: 0, type: 'main', classificationRank: 'Finale', startRank: 1, endRank: 2, isClassification: false, treeId, treeName, winnerRank: 1, loserRank: 2 });
    matches.push({ id: 'm_sf', round: 4, position: 1, type: 'main', classificationRank: '3ème Place', startRank: 3, endRank: 4, isClassification: true, treeId, treeName, winnerRank: 3, loserRank: 4 });

    // Try to pre-assign teams if possible.
    let tMap = new Map(teams.map(t => [t.seed || 99, t]));
    let unseeded = teams.filter(t => !t.seed);
    let uIdx = 0;
    const getTeam = (seed: number) => {
        if (tMap.has(seed)) return tMap.get(seed)!.id;
        if (unseeded[uIdx]) {
            const id = unseeded[uIdx].id;
            uIdx++;
            return id;
        }
        return undefined;
    }

    const t1 = getTeam(1);
    const t2 = getTeam(2);
    const t3 = getTeam(3);
    const t4 = getTeam(4);
    const t5 = getTeam(5);
    const t6 = getTeam(6);
    const t7 = getTeam(7);
    const t8 = getTeam(8);
    const t9 = getTeam(9);
    const t10 = getTeam(10);

    const matchRef = (id: string) => matches.find(m => m.id === id);
    if (t1) matchRef('m_sf1')!.team1Id = t1;
    if (t2) matchRef('m_sf2')!.team1Id = t2;
    if (t3) matchRef('m_qf2')!.team1Id = t3;
    if (t4) matchRef('m_qf1')!.team1Id = t4;
    
    if (t5) matchRef('m_c1')!.team1Id = t5;
    if (t6) matchRef('m_c2')!.team1Id = t6;

    if (t7) matchRef('m_pc1')!.team1Id = t7;
    if (t10) matchRef('m_pc1')!.team2Id = t10;
    
    if (t8) matchRef('m_pc2')!.team1Id = t8;
    if (t9) matchRef('m_pc2')!.team2Id = t9;

    return { matches, poules };
  }

  type EntryTarget = { type: 'match', matchId: string, slot: 1 | 2 } | { type: 'poule', pouleId: string };

  const getTargetBase = (N: number): number => {
    if (N <= 3) return N;
    if (N === 5 || N === 6) return 3;
    let p = 1;
    while (p * 2 <= N) p *= 2;
    return p;
  };

  const createClassification = (round: number, startRank: number, endRank: number, treeId: string, treeName: string): EntryTarget[] => {
    const N = endRank - startRank + 1;
    if (N <= 0) return [];
    if (N === 1) return []; // Should not happen
    
    // Special case for 7 teams: Poule of 3 + Semi-final bracket for 4
    if (N === 7) {
      // 1. Poule of 3 for the 3 last (ranks 5-7)
      const pouleId = `poule-${startRank + 4}-${endRank}`;
      poules.push({ id: pouleId, name: 'Poule 3 derniers', startRank: startRank + 4, endRank, teamIds: [] });
      const numMatches = 3; // 3 matches for 3 teams
      for (let i = 0; i < numMatches; i++) {
        matches.push({
          id: `${pouleId}-m${i}`, round, position: i, type: 'poule', pouleId,
          treeId, treeName, startRank: startRank + 4, endRank, isClassification: true
        });
      }
      const pouleTargets: EntryTarget[] = Array.from({ length: 3 }, () => ({ type: 'poule', pouleId }));

      // 2. Bracket for the 4 first (ranks 1-4)
      const bracketTargets = createSubBracket(round, startRank, startRank + 3, treeId, 'Tableau 4 premiers');
      
      return [...bracketTargets, ...pouleTargets];
    }

    if (N === 2) {
      const matchId = `${treeId}-r${round}-rank${startRank}-${endRank}-m0`;
      matches.push({
        id: matchId, round, position: 0, type: 'consolation',
        classificationRank: startRank === endRank - 1 ? `${startRank}ème Place` : `Places ${startRank}-${endRank}`,
        startRank, endRank, isClassification: true, treeId, treeName,
        winnerRank: startRank, loserRank: endRank
      });
      return [{ type: 'match', matchId, slot: 1 }, { type: 'match', matchId, slot: 2 }];
    }
    if (N === 3 || (N === 4 && consolationFormat === 'poule') || (N === 5 && consolationFormat === 'poule')) {
      const pouleId = `poule-${startRank}-${endRank}`;
      poules.push({ id: pouleId, name: treeName, startRank, endRank, teamIds: [] });
      const numMatches = (N * (N - 1)) / 2;
      for (let i = 0; i < numMatches; i++) {
        matches.push({
          id: `${pouleId}-m${i}`, round, position: i, type: 'poule', pouleId,
          treeId, treeName, startRank, endRank, isClassification: true
        });
      }
      return Array.from({ length: N }, () => ({ type: 'poule', pouleId }));
    }

    let T = getTargetBase(N);
    if (consolationFormat === 'barrage' && N === 5) {
      T = 3;
    }
    const M = N - T;

    if (M === 0) {
      return createSubBracket(round, startRank, endRank, treeId, treeName);
    }

    const currentMatchIds: string[] = [];
    const entryTargets: EntryTarget[] = [];

    for (let i = 0; i < M; i++) {
      const matchId = `${treeId}-r${round}-rank${startRank}-${endRank}-prelim${i}`;
      matches.push({
        id: matchId, round, position: i, type: 'consolation',
        classificationRank: `Barrages ${startRank}-${endRank}`,
        startRank, endRank, isClassification: true, treeId, treeName
      });
      currentMatchIds.push(matchId);
      entryTargets.push({ type: 'match', matchId, slot: 1 });
      entryTargets.push({ type: 'match', matchId, slot: 2 });
    }

    const winnersStartRank = startRank;
    const winnersEndRank = startRank + T - 1;
    const winnersTreeName = startRank === 1 ? treeName : `Places ${winnersStartRank}-${winnersEndRank}`;
    const winnersTargets = createClassification(round + 1, winnersStartRank, winnersEndRank, treeId, winnersTreeName);

    const losersStartRank = startRank + T;
    const losersEndRank = endRank;
    const losersTreeName = `Places ${losersStartRank}-${losersEndRank}`;
    const losersTargets = createClassification(round + 1, losersStartRank, losersEndRank, treeId, losersTreeName);

    // Update treeName for the current tree if it has barrages
    if (M > 0) {
      matches.filter(m => m.treeId === treeId).forEach(m => {
        if (!m.treeName?.includes('BARRAGES')) {
          m.treeName = `BARRAGES - ${m.treeName || treeName}`;
        }
      });
    }

    for (let i = 0; i < M; i++) {
      const matchIdx = matches.findIndex(m => m.id === currentMatchIds[i]);
      if (matchIdx !== -1) {
        const wTarget = winnersTargets[i];
        if (wTarget) {
          if (wTarget.type === 'match') {
            matches[matchIdx].winnerTargetId = wTarget.matchId;
            matches[matchIdx].winnerTargetSlot = wTarget.slot;
          } else {
            matches[matchIdx].winnerTargetPouleId = wTarget.pouleId;
          }
        }
        const lTarget = losersTargets[i];
        if (lTarget) {
          if (lTarget.type === 'match') {
            matches[matchIdx].loserTargetId = lTarget.matchId;
            matches[matchIdx].loserTargetSlot = lTarget.slot;
          } else {
            matches[matchIdx].loserTargetPouleId = lTarget.pouleId;
          }
        }
      }
    }

    for (let i = M; i < T; i++) {
      entryTargets.push(winnersTargets[i]);
    }

    return entryTargets;
  };

  // Recursive function to generate all matches for a sub-bracket
  const createSubBracket = (round: number, startRank: number, endRank: number, treeId: string, treeName: string): EntryTarget[] => {
    const size = endRank - startRank + 1;
    if (size < 2) return [];

    const numMatches = size / 2;
    const currentMatchIds: string[] = [];
    const entryTargets: EntryTarget[] = [];
    
    // Create matches for this round of this sub-bracket
    for (let i = 0; i < numMatches; i++) {
      const id = `${treeId}-r${round}-rank${startRank}-${endRank}-m${i}`;
      const match: Match = {
        id,
        round,
        position: i,
        type: startRank === 1 ? 'main' : 'consolation',
        classificationRank: startRank === endRank - 1 ? `${startRank}ème Place` : `Places ${startRank}-${startRank === 1 ? tournamentSize : endRank}`,
        startRank,
        endRank,
        isClassification: startRank > 1,
        treeId,
        treeName,
      };
      matches.push(match);
      currentMatchIds.push(id);
      entryTargets.push({ type: 'match', matchId: id, slot: 1 });
      entryTargets.push({ type: 'match', matchId: id, slot: 2 });
    }

    // If there are more rounds, create them and link
    if (size > 2) {
      const mid = startRank + size / 2 - 1;
      const winnerNextTargets = createSubBracket(round + 1, startRank, mid, treeId, treeName);
      
      let loserNextTargets: EntryTarget[] = [];
      const isMainFirstRound = startRank === 1 && round === 0;
      const numLosers = isMainFirstRound ? n - bracketSize / 2 : size / 2;
      
        if (isMainFirstRound && numLosers > 0 && numLosers < size / 2) {
          // Use custom classification for the actual number of losers
          const loserTreeName = `Places ${mid + 1}-${mid + numLosers}`;
          loserNextTargets = createClassification(round + 1, mid + 1, mid + numLosers, `${treeId}-l-${mid + 1}-${mid + numLosers}`, loserTreeName);
        } else {
          const isClassification = startRank > 1;
          const loserTreeName = (startRank === 1 && mid + 1 === endRank - 1) || (isClassification && mid + 1 === endRank - 1)
            ? `Match ${mid + 1}/${endRank}` 
            : `Places ${mid + 1}-${endRank}`;
          
          // Always create a new tree for the loser bracket to keep it distinct
          const nextTreeId = `${treeId}-l-${mid + 1}-${endRank}`;
          const nextTreeName = loserTreeName;
          loserNextTargets = createSubBracket(round + 1, mid + 1, endRank, nextTreeId, nextTreeName);
        }

      // Link current matches to next matches
      for (let i = 0; i < numMatches; i++) {
        const matchIdx = matches.findIndex(m => m.id === currentMatchIds[i]);
        if (matchIdx !== -1) {
          const wTarget = winnerNextTargets[i];
          if (wTarget) {
            if (wTarget.type === 'match') {
              matches[matchIdx].winnerTargetId = wTarget.matchId;
              matches[matchIdx].winnerTargetSlot = wTarget.slot;
            } else {
              matches[matchIdx].winnerTargetPouleId = wTarget.pouleId;
            }
          }
          
          if (!isMainFirstRound || numLosers === size / 2) {
            const lTarget = loserNextTargets[i];
            if (lTarget) {
              if (lTarget.type === 'match') {
                matches[matchIdx].loserTargetId = lTarget.matchId;
                matches[matchIdx].loserTargetSlot = lTarget.slot;
              } else {
                matches[matchIdx].loserTargetPouleId = lTarget.pouleId;
              }
            }
          }
        }
      }
      
      if (isMainFirstRound && numLosers > 0 && numLosers < size / 2) {
        // We will link the real losers later, after seeding.
        // For now, store the targets in a temporary array or property.
        // Actually, we can just return a special object or handle it outside.
        // Let's attach the targets to the matches array as a custom property for now.
        if (isStaggered16) {
          // Handled later manually based on match structure.
        } else {
          (matches as any)._round0LoserTargets = loserNextTargets;
        }
      }
    } else {
      // Last round of this sub-bracket, set final ranks
      for (let i = 0; i < numMatches; i++) {
        const matchIdx = matches.findIndex(m => m.id === currentMatchIds[i]);
        if (matchIdx !== -1) {
          matches[matchIdx].winnerRank = startRank;
          matches[matchIdx].loserRank = endRank;
        }
      }
    }

    return entryTargets;
  };

  // Generate the full tree starting from the main bracket
  createSubBracket(0, 1, bracketSize, 'tree-1', 'Tableau Principal');

  // Initial seeding for Round 0 (Places 1-N)
  const sortedTeams = [...teams].sort((a, b) => {
    if (a.seed && b.seed) return a.seed - b.seed;
    if (a.seed) return -1;
    if (b.seed) return 1;
    return 0;
  });

  const placement = getSeedPlacement(bracketSize);
  const r0MainMatches = matches.filter(m => m.round === 0 && m.classificationRank === `Places 1-${tournamentSize}`);

  // 1. Identify standard pairings (indices in placement array)
  const standardMatches: { primarySeed: number, opponentSeed: number }[] = [];
  for (let i = 0; i < bracketSize / 2; i++) {
    const s1 = placement[2 * i] + 1;
    const s2 = placement[2 * i + 1] + 1;
    standardMatches.push({
      primarySeed: Math.min(s1, s2),
      opponentSeed: Math.max(s1, s2)
    });
  }

  const standardTop = standardMatches.slice(0, bracketSize / 4);
  const standardBottom = standardMatches.slice(bracketSize / 4);

  const topMatchInfos: typeof standardMatches = [];
  const bottomMatchInfos: typeof standardMatches = [];

  // 1. Add user-placed seeds in exact order
  seedPlacement.top.forEach(seed => {
    const match = standardMatches.find(m => m.primarySeed === seed);
    if (match) topMatchInfos.push(match);
  });

  seedPlacement.bottom.forEach(seed => {
    const match = standardMatches.find(m => m.primarySeed === seed);
    if (match) bottomMatchInfos.push(match);
  });

  // 2. Add remaining matches based on their standard half
  standardTop.forEach(match => {
    if (!topMatchInfos.includes(match) && !bottomMatchInfos.includes(match)) {
      if (topMatchInfos.length < bracketSize / 4) topMatchInfos.push(match);
      else bottomMatchInfos.push(match);
    }
  });

  standardBottom.forEach(match => {
    if (!topMatchInfos.includes(match) && !bottomMatchInfos.includes(match)) {
      if (bottomMatchInfos.length < bracketSize / 4) bottomMatchInfos.push(match);
      else topMatchInfos.push(match);
    }
  });

  // 3. Build final placement of teams
  let finalPlacement: (Team | undefined)[] = new Array(bracketSize).fill(undefined);
  
  if (isStaggered16) {
    const getTeamsBySeed = (seedsToFind: number[]) => seedsToFind.map(s => sortedTeams.find(t => t.seed === s));
    const unseeded = sortedTeams.filter(t => !t.seed);
    const getTeam = (s: number) => sortedTeams.find(t => t.seed === s) || unseeded.shift();

    const t1 = getTeam(1); const t2 = getTeam(2); const t3 = getTeam(3); const t4 = getTeam(4);
    const t5 = getTeam(5); const t6 = getTeam(6); const t7 = getTeam(7); const t8 = getTeam(8);
    const t9 = getTeam(9); const t10 = getTeam(10); const t11 = getTeam(11); const t12 = getTeam(12);
    const t13 = getTeam(13); const t14 = getTeam(14); const t15 = getTeam(15); const t16 = getTeam(16);

    finalPlacement[0] = t1; finalPlacement[4] = t8; finalPlacement[6] = t9; finalPlacement[7] = t16;
    finalPlacement[8] = t4; finalPlacement[12] = t5; finalPlacement[14] = t12; finalPlacement[15] = t13;
    finalPlacement[16] = t3; finalPlacement[20] = t6; finalPlacement[22] = t11; finalPlacement[23] = t14;
    finalPlacement[24] = t2; finalPlacement[28] = t7; finalPlacement[30] = t10; finalPlacement[31] = t15;
  } else {
    const fillMatch = (info: typeof standardMatches[0], startIdx: number) => {
      finalPlacement[startIdx] = sortedTeams[info.primarySeed - 1];
      finalPlacement[startIdx + 1] = sortedTeams[info.opponentSeed - 1];
    };

    topMatchInfos.forEach((info, i) => fillMatch(info, i * 2));
    bottomMatchInfos.forEach((info, i) => fillMatch(info, bracketSize / 2 + i * 2));
  }

  finalPlacement.forEach((team, spotIdx) => {
    const matchIdx = Math.floor(spotIdx / 2);
    const isTeam2 = spotIdx % 2 === 1;
    if (team) {
      if (isTeam2) r0MainMatches[matchIdx].team2Id = team.id;
      else r0MainMatches[matchIdx].team1Id = team.id;
    }
  });

  // Assign loser targets for real matches in Round 0
  if (isStaggered16) {
    // Generate and link correct consolations explicitly
    const ct0 = createClassification(1, 13, 16, 'consolation-r0', 'Places 13-16');
    const ct1 = createClassification(2, 9, 12, 'consolation-r1', 'Places 9-12');
    const ct2 = createClassification(3, 5, 8, 'consolation-r2', 'Places 5-8');
    
    // M3, M7, M11, M15 represent 1/16 matches
    const r0RealIndices = [3, 7, 11, 15]; 
    r0RealIndices.forEach((matchIdx, i) => {
      const m = r0MainMatches[matchIdx];
      const target = ct0[i];
      if (target?.type === 'match') {
        m.loserTargetId = target.matchId; m.loserTargetSlot = target.slot;
      } else if (target?.type === 'poule') {
        m.loserTargetPouleId = target.pouleId;
      }
    });

    const r1MainMatches = matches.filter(m => m.round === 1 && m.type === 'main');
    // R1 real loser indices for 1/8 matches: 1, 3, 5, 7
    const r1RealIndices = [1, 3, 5, 7];
    r1RealIndices.forEach((matchIdx, i) => {
      const m = r1MainMatches[matchIdx];
      const target = ct1[i];
      if (target?.type === 'match') {
        m.loserTargetId = target.matchId; m.loserTargetSlot = target.slot;
      } else if (target?.type === 'poule') {
        m.loserTargetPouleId = target.pouleId;
      }
    });

    const r2MainMatches = matches.filter(m => m.round === 2 && m.type === 'main');
    // R2 real loser indices for QF matches: 0, 1, 2, 3
    [0, 1, 2, 3].forEach((matchIdx, i) => {
      const m = r2MainMatches[matchIdx];
      const target = ct2[i];
      if (target?.type === 'match') {
        m.loserTargetId = target.matchId; m.loserTargetSlot = target.slot;
      } else if (target?.type === 'poule') {
        m.loserTargetPouleId = target.pouleId;
      }
    });
  } else if ((matches as any)._round0LoserTargets) {
    const targets = (matches as any)._round0LoserTargets as EntryTarget[];
    const realR0Matches = r0MainMatches.filter(m => m.team1Id && m.team2Id);
    const mid = bracketSize / 2;
    realR0Matches.forEach((m, i) => {
      const target = targets[i];
      if (target) {
        if (target.type === 'match') {
          m.loserTargetId = target.matchId;
          m.loserTargetSlot = target.slot;
        } else {
          m.loserTargetPouleId = target.pouleId;
        }
      } else {
        // If no target (e.g. 1 loser total), they get their rank directly
        m.loserRank = mid + 1 + i;
      }
    });
    delete (matches as any)._round0LoserTargets;
  }

  // Handle BYEs in Round 0 and propagate
  const propagateResult = (matchId: string, winnerId?: string, loserId?: string, isBye: boolean = false) => {
    const match = matches.find(m => m.id === matchId);
    if (!match) return;

    if (winnerId) {
      match.winnerId = winnerId;
      if (isBye) match.score = "BYE";
      
      if (match.winnerTargetId) {
        const nextMatch = matches.find(nm => nm.id === match.winnerTargetId);
        if (nextMatch) {
          if (match.winnerTargetSlot === 1) nextMatch.team1Id = winnerId;
          else nextMatch.team2Id = winnerId;
          
          // If the next match now has only one team and it's a BYE situation
          // (This happens if the other slot is empty or will never be filled)
          // In a full bracket, slots are always filled eventually unless it's a BYE path.
        }
      }
    }

    // If it's a BYE, the "loser" is empty. 
    // We should propagate this "empty" to the loser target match.
    if (match.loserTargetId) {
      const nextMatch = matches.find(nm => nm.id === match.loserTargetId);
      if (nextMatch) {
        // If we have a loserId, put it in the slot.
        // If we don't (BYE), the slot remains empty, which might trigger another BYE.
        if (loserId) {
          if (match.loserTargetSlot === 1) nextMatch.team1Id = loserId;
          else nextMatch.team2Id = loserId;
        } else if (isBye) {
          // The loser slot in the next match is effectively a BYE
          // We don't set a teamId, but we might need to trigger propagation if the other team is already there
        }
      }
    }
  };

  // Recursive check for BYEs in all matches
  let changed = true;
  let safetyCounter = 0;
  while (changed && safetyCounter < 100) {
    safetyCounter++;
    changed = false;
    matches.forEach(m => {
      if (m.winnerId) return; // Already decided

      // A match is a BYE if:
      // 1. It has one team and the other slot is "empty" (will never be filled)
      // 2. It's Round 0 and has only one team
      
      const hasTeam1 = !!m.team1Id;
      const hasTeam2 = !!m.team2Id;

      if ((hasTeam1 && !hasTeam2) || (!hasTeam1 && hasTeam2)) {
        const isRound0 = m.round === 0;
        if (isRound0) {
          const winnerId = m.team1Id || m.team2Id;
          if (winnerId) {
            propagateResult(m.id, winnerId, undefined, true);
            changed = true;
          }
        } else {
          const sourceMatch1 = matches.find(sm => sm.winnerTargetId === m.id && sm.winnerTargetSlot === 1) ||
                               matches.find(sm => sm.loserTargetId === m.id && sm.loserTargetSlot === 1);
          const sourceMatch2 = matches.find(sm => sm.winnerTargetId === m.id && sm.winnerTargetSlot === 2) ||
                               matches.find(sm => sm.loserTargetId === m.id && sm.loserTargetSlot === 2);
          
          const isSource1Empty = !sourceMatch1 || (sourceMatch1.score === 'BYE' && (sourceMatch1.loserTargetId === m.id || !sourceMatch1.winnerId));
          const isSource2Empty = !sourceMatch2 || (sourceMatch2.score === 'BYE' && (sourceMatch2.loserTargetId === m.id || !sourceMatch2.winnerId));
          
          if ((hasTeam1 && isSource2Empty) || (hasTeam2 && isSource1Empty)) {
            const winnerId = m.team1Id || m.team2Id;
            if (winnerId) {
              propagateResult(m.id, winnerId, undefined, true);
              changed = true;
            }
          }
        }
      } else if (!hasTeam1 && !hasTeam2 && m.score !== 'BYE') {
        if (m.round === 0) {
          m.score = 'BYE';
          propagateResult(m.id, undefined, undefined, true);
          changed = true;
        } else {
          // Double BYE check
          const sourceMatch1 = matches.find(sm => sm.winnerTargetId === m.id && sm.winnerTargetSlot === 1) ||
                               matches.find(sm => sm.loserTargetId === m.id && sm.loserTargetSlot === 1);
          const sourceMatch2 = matches.find(sm => sm.winnerTargetId === m.id && sm.winnerTargetSlot === 2) ||
                               matches.find(sm => sm.loserTargetId === m.id && sm.loserTargetSlot === 2);
          
          const isSource1Empty = !sourceMatch1 || (sourceMatch1.score === 'BYE' && (sourceMatch1.loserTargetId === m.id || !sourceMatch1.winnerId));
          const isSource2Empty = !sourceMatch2 || (sourceMatch2.score === 'BYE' && (sourceMatch2.loserTargetId === m.id || !sourceMatch2.winnerId));
          
          if (isSource1Empty && isSource2Empty) {
            m.score = 'BYE';
            propagateResult(m.id, undefined, undefined, true);
            changed = true;
          }
        }
      }
    });
  }

  // Simulate the flow of "Real" teams to determine actual ranks
  const matchRealStatus: Record<string, { w: boolean, l: boolean, t1: boolean, t2: boolean }> = {};
  
  matches.filter(m => m.round === 0).forEach(m => {
    const hasT1 = !!m.team1Id;
    const hasT2 = !!m.team2Id;
    matchRealStatus[m.id] = {
      w: hasT1 || hasT2,
      l: hasT1 && hasT2,
      t1: hasT1,
      t2: hasT2
    };
  });

  const maxMatchRound = Math.max(...matches.map(m => m.round));
  for (let r = 1; r <= maxMatchRound; r++) {
    matches.filter(m => m.round === r).forEach(m => {
      const source1 = matches.find(sm => sm.winnerTargetId === m.id && sm.winnerTargetSlot === 1) ||
                      matches.find(sm => sm.loserTargetId === m.id && sm.loserTargetSlot === 1);
      const source2 = matches.find(sm => sm.winnerTargetId === m.id && sm.winnerTargetSlot === 2) ||
                      matches.find(sm => sm.loserTargetId === m.id && sm.loserTargetSlot === 2);
      
      let t1Real = !!m.team1Id;
      if (source1) {
        t1Real = source1.winnerTargetId === m.id ? matchRealStatus[source1.id].w : matchRealStatus[source1.id].l;
      }
      let t2Real = !!m.team2Id;
      if (source2) {
        t2Real = source2.winnerTargetId === m.id ? matchRealStatus[source2.id].w : matchRealStatus[source2.id].l;
      }

      matchRealStatus[m.id] = {
        w: t1Real || t2Real,
        l: t1Real && t2Real,
        t1: t1Real,
        t2: t2Real
      };
    });
  }

  const realRanks: number[] = [];
  matches.forEach(m => {
    if (m.winnerRank !== undefined && matchRealStatus[m.id].w) {
      realRanks.push(m.winnerRank);
    }
    if (m.loserRank !== undefined && matchRealStatus[m.id].l) {
      realRanks.push(m.loserRank);
    }
  });

  const pouleRealStatus: Record<string, number> = {};
  poules.forEach(p => pouleRealStatus[p.id] = 0);
  
  matches.forEach(m => {
    if (m.winnerTargetPouleId && matchRealStatus[m.id].w) {
      pouleRealStatus[m.winnerTargetPouleId]++;
    }
    if (m.loserTargetPouleId && matchRealStatus[m.id].l) {
      pouleRealStatus[m.loserTargetPouleId]++;
    }
  });

  poules.forEach(p => {
    const numReal = pouleRealStatus[p.id];
    for (let i = 0; i < numReal; i++) {
      realRanks.push(p.startRank + i);
    }
  });

  realRanks.sort((a, b) => a - b);

  const rankMapping: Record<number, number> = {};
  realRanks.forEach((origRank, index) => {
    rankMapping[origRank] = index + 1;
  });

  matches.forEach(m => {
    if (m.winnerRank !== undefined && matchRealStatus[m.id].w) {
      m.winnerRank = rankMapping[m.winnerRank];
    } else if (m.winnerRank !== undefined) {
      m.winnerRank = undefined;
    }

    if (m.loserRank !== undefined && matchRealStatus[m.id].l) {
      m.loserRank = rankMapping[m.loserRank];
    } else if (m.loserRank !== undefined) {
      m.loserRank = undefined;
    }

    if (m.isClassification && m.startRank && m.endRank) {
      const actualRanksInRange = realRanks.filter(r => r >= m.startRank! && r <= m.endRank!).map(r => rankMapping[r]);
      if (actualRanksInRange.length > 0) {
        const minRank = Math.min(...actualRanksInRange);
        const maxRank = Math.max(...actualRanksInRange);
        m.startRank = minRank;
        m.endRank = maxRank;
        if (m.winnerRank !== undefined) {
          m.classificationRank = `${m.winnerRank}ème Place`;
        } else if (minRank === maxRank) {
          m.classificationRank = `${minRank}ème Place`;
        } else if (m.classificationRank?.startsWith('Barrages')) {
          m.classificationRank = `Barrages ${minRank}-${maxRank}`;
        } else {
          m.classificationRank = `Places ${minRank}-${maxRank}`;
        }
      } else {
        m.startRank = 9999; 
      }
    }
  });

  poules.forEach(p => {
    const actualRanksInRange = realRanks.filter(r => r >= p.startRank && r <= p.endRank).map(r => rankMapping[r]);
    if (actualRanksInRange.length > 0) {
      p.startRank = Math.min(...actualRanksInRange);
      p.endRank = Math.max(...actualRanksInRange);
      p.name = `Places ${p.startRank}-${p.endRank}`;
    }
  });

  const treeRealRanks: Record<string, number[]> = {};
  matches.forEach(m => {
    if (!m.treeId) return;
    if (!treeRealRanks[m.treeId]) treeRealRanks[m.treeId] = [];
    if (m.winnerRank !== undefined) treeRealRanks[m.treeId].push(m.winnerRank);
    if (m.loserRank !== undefined) treeRealRanks[m.treeId].push(m.loserRank);
  });

  matches.forEach(m => {
    if (m.pouleId) {
      const p = poules.find(p => p.id === m.pouleId);
      if (p && pouleRealStatus[p.id] > 0) {
        m.isReal = true;
        m.t1Real = true;
        m.t2Real = true;
      } else {
        m.isReal = false;
        m.t1Real = false;
        m.t2Real = false;
      }
    } else {
      m.isReal = matchRealStatus[m.id].l;
      m.t1Real = matchRealStatus[m.id].t1;
      m.t2Real = matchRealStatus[m.id].t2;
    }

    if (m.treeId && m.treeId !== 'tree-1') {
      const ranks = treeRealRanks[m.treeId];
      if (ranks && ranks.length > 0) {
        const minR = Math.min(...ranks);
        const maxR = Math.max(...ranks);
        m.treeName = minR === maxR ? `${minR}ème Place` : `Places ${minR}-${maxR}`;
      } else {
        m.treeName = 'Annulé';
      }
    }
  });

  // Filter out mathematically unreachable consolation matches (like the orphaned automatic ones in staggered 16)
  const finalMatches = matches.filter(m => {
    if (m.type === 'main' || m.type === 'poule') return true;
    return matchRealStatus[m.id] && matchRealStatus[m.id].w;
  });

  return { matches: finalMatches, poules };
};

// Standard seed placement for power of 2
const getSeedPlacement = (size: number): number[] => {
  let placement = [0, 1];
  while (placement.length < size) {
    const nextPlacement: number[] = [];
    for (let i = 0; i < placement.length; i++) {
      nextPlacement.push(placement[i]);
      nextPlacement.push(2 * placement.length - 1 - placement[i]);
    }
    placement = nextPlacement;
  }
  return placement;
};

// --- Main Component ---

// --- Helper Components ---

function ByeRepairEffect({ matches, isStarted, isSpectator, tournamentId, tournamentAdminId, updateMatchResult }: any) {
  useEffect(() => {
    if (!tournamentId || isSpectator || !tournamentAdminId || !isStarted || matches.length === 0) return;
    
    // Check for any match that should be a BYE but isn't marked as decided
    const matchToRepair = matches.find((m: any) => {
      if (m.winnerId || m.score === 'BYE') return false;
      const hasT1 = !!m.team1Id;
      const hasT2 = !!m.team2Id;
      if ((hasT1 && !hasT2) || (!hasT1 && hasT2)) {
        // Double check it should be a BYE (R0 or source is empty/bye)
        const sourceMatch1 = matches.find((sm: any) => (sm.winnerTargetId === m.id && sm.winnerTargetSlot === 1) || (sm.loserTargetId === m.id && sm.loserTargetSlot === 1));
        const sourceMatch2 = matches.find((sm: any) => (sm.winnerTargetId === m.id && sm.winnerTargetSlot === 2) || (sm.loserTargetId === m.id && sm.loserTargetSlot === 2));
        
        const isSource1Empty = !sourceMatch1 || ((sourceMatch1.score === 'BYE' || sourceMatch1.score === 'Double Forfait') && (sourceMatch1.loserTargetId === m.id || !sourceMatch1.winnerId));
        const isSource2Empty = !sourceMatch2 || ((sourceMatch2.score === 'BYE' || sourceMatch2.score === 'Double Forfait') && (sourceMatch2.loserTargetId === m.id || !sourceMatch2.winnerId));
        
        return (hasT1 && isSource2Empty) || (hasT2 && isSource1Empty);
      }
      return false;
    });

    if (matchToRepair) {
      console.log("Auto-repairing BYE for match:", matchToRepair.id);
      const timer = setTimeout(() => {
        updateMatchResult(matchToRepair.id, null, matchToRepair.score || null);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [matches, isStarted, isSpectator, tournamentAdminId, tournamentId, updateMatchResult]);

  return null;
}

function DashboardTab({
  currentUser,
  onSelectTournament,
  onDeleteTournament,
  onCreateNew,
  activeTheme
}: {
  currentUser: any,
  onSelectTournament: (id: string) => void,
  onDeleteTournament: (id: string) => void,
  onCreateNew: () => void,
  activeTheme: string
}) {
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    const q = query(collection(db, 'tournaments'), where('adminId', '==', currentUser.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const loaded: any[] = [];
      snapshot.forEach(doc => {
        loaded.push({ id: doc.id, ...doc.data() });
      });
      // Sort by updated at or created at
      loaded.sort((a,b) => {
        const timeA = a.updatedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
        const timeB = b.updatedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
        return timeB - timeA;
      });
      setTournaments(loaded);
      setLoading(false);
    }, (err) => {
      console.error(err);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [currentUser?.uid]);

  const filteredTournaments = tournaments.filter(t => t.name?.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <motion.div 
      key="dashboard"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3 }}
      className="space-y-8"
    >
      <div className="flex flex-col items-center text-center gap-6 bg-white/10 dark:bg-slate-900/50 p-10 rounded-[2.5rem] border border-white/20 dark:border-slate-800 shadow-2xl relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent pointer-events-none" />
        
        <div className="relative z-10">
          <h2 className="text-4xl md:text-5xl font-playfair font-black text-white tracking-widest uppercase mb-2 drop-shadow-lg">
            MES TOURNOIS
          </h2>
          <div className="h-1 w-24 bg-amber-500 mx-auto rounded-full mb-4 shadow-[0_0_10px_rgba(245,158,11,0.5)]" />
          <p className="text-sky-100/70 font-medium italic tracking-wide">
            Gérez vos anciens et nouveaux tournois
          </p>
        </div>

        <button 
          onClick={onCreateNew}
          className="relative z-10 bg-emerald-500 hover:bg-emerald-400 text-white px-8 py-4 rounded-2xl font-black flex items-center gap-3 transition-all shadow-xl shadow-emerald-500/20 hover:scale-105 active:scale-95 group"
        >
          <div className="bg-white/20 p-1.5 rounded-lg group-hover:rotate-90 transition-transform">
            <Plus className="w-5 h-5" />
          </div>
          <span className="tracking-tight uppercase">Nouveau Tournoi</span>
        </button>
      </div>

      {!currentUser ? (
        <div className="text-center py-24 bg-white/5 dark:bg-slate-900/30 rounded-[3rem] border border-white/10">
          <Users className="w-16 h-16 mx-auto mb-6 text-white/30" />
          <h3 className="text-2xl font-black text-white mb-2">Connectez-vous</h3>
          <p className="text-white/60 mb-6">Vous devez être connecté pour gérer vos tournois.</p>
        </div>
      ) : loading ? (
        <div className="flex justify-center py-12">
          <RefreshCw className="w-8 h-8 animate-spin text-white/50" />
        </div>
      ) : tournaments.length === 0 ? (
        <div className="text-center py-24 bg-white/5 dark:bg-slate-900/30 rounded-[3rem] border border-white/10">
          <Trophy className="w-16 h-16 mx-auto mb-6 text-white/30" />
          <h3 className="text-2xl font-black text-white mb-2">Aucun projet</h3>
          <p className="text-white/60 mb-6">Vous n'avez pas encore créé de tournoi.</p>
          <button 
            onClick={onCreateNew}
            className="bg-white/10 hover:bg-white/20 text-white px-6 py-3 rounded-xl font-bold transition-all inline-flex items-center gap-2"
          >
            Créer mon premier projet
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="relative">
            <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
            <input 
              type="text" 
              placeholder="Rechercher..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white/5 dark:bg-slate-900/30 border border-white/10 rounded-2xl pl-12 pr-4 py-4 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
            />
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTournaments.map(t => (
              <div key={t.id} className="bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 rounded-[2rem] p-6 border-2 border-transparent hover:border-indigo-500 transition-all cursor-pointer group shadow-xl" onClick={() => onSelectTournament(t.id)}>
                <div className="flex justify-between items-start mb-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-black text-lg ${t.isStarted ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/50 dark:text-indigo-400' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
                    {t.type || 'TT'}
                  </div>
                  <div className="flex gap-2 items-center">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteTournament(t.id);
                      }}
                      className="p-3 rounded-xl bg-red-50 text-red-600 hover:bg-red-500 hover:text-white dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-600 transition-all shadow-sm border border-red-100 dark:border-red-900/50"
                      title="Supprimer"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                    <a 
                      href={getInternalTournamentUrl(t.id, { edit: '1' })}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="p-3 rounded-xl bg-indigo-50 text-indigo-600 hover:bg-indigo-500 hover:text-white dark:bg-indigo-900/20 dark:text-indigo-400 dark:hover:bg-indigo-600 transition-all shadow-sm border border-indigo-100 dark:border-indigo-900/50"
                      title="Ouvrir dans un nouvel onglet"
                    >
                      <ExternalLink className="w-5 h-5" />
                    </a>
                    {t.isStarted ? (
                      (() => {
                        let finished = false;
                        if (t.matches) {
                          try {
                            const parsedMatches = typeof t.matches === 'string' ? JSON.parse(t.matches) : t.matches;
                            // Check if there is at least one playable match and ALL have a winner or are Double Forfait/Déplacé
                            const realMatches = parsedMatches.filter((m: any) => m.isReal !== false && m.score !== 'BYE');
                            finished = realMatches.length > 0 && realMatches.every((m: any) => m.winnerId || m.score === 'Double Forfait' || m.score === 'Double forfait' || m.score === 'Ex-æquo / Non-joué' || m.score === 'Déplacé');
                          } catch (e) {
                            finished = false;
                          }
                        }
                        
                        if (finished) {
                          return (
                            <span className="px-3 py-1 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-lg uppercase tracking-wider flex items-center gap-1 border border-slate-300 dark:border-slate-600">
                              Terminé
                            </span>
                          );
                        }
                        
                        return (
                          <span className="px-3 py-1 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 text-xs font-bold rounded-lg uppercase tracking-wider flex items-center gap-1">
                            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            En cours
                          </span>
                        );
                      })()
                    ) : (
                      <span className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-bold rounded-lg uppercase tracking-wider">
                        Brouillon
                      </span>
                    )}
                  </div>
                </div>
                <h3 className="text-xl font-black text-slate-800 dark:text-white mb-2 line-clamp-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors uppercase tracking-tight">{(t.name || t.tournamentName) || 'Projet sans nom'}</h3>
                <div className="flex flex-wrap gap-2 mb-6">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md">{t.category || '-'}</span>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md">{(() => {
                    try {
                      const parsed = t.teams ? JSON.parse(t.teams) : [];
                      if (parsed.length > 0) return `${parsed.length} Équipes`;
                    } catch {}
                    return t.numTeams ? `${t.numTeams} Équipes` : '-';
                  })()}</span>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md">{t.spectatorCount || 0} Spectateurs</span>
                </div>
                <div className="flex items-center text-sm font-bold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-2 transition-transform">
                  Ouvrir le tournoi <ArrowRight className="w-4 h-4 ml-1" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

function generateFutStats(team: Team, rankInfo: any) {
  const hash = team.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const rank = (rankInfo?.rank && rankInfo.rank !== 9999) ? rankInfo.rank : 10; 
  
  // Base rating: Rank 1 -> 99, Rank 2 -> 98, Rank 3 -> 97, etc.
  const baseRating = Math.max(70, 100 - rank);

  const getStat = (salt: number) => {
    // Small variance based on hash (-1, 0, +1)
    const variance = ((hash + salt) % 3) - 1;
    return Math.min(99, Math.max(40, baseRating + variance));
  };

  const stats = {
    overall: Math.min(99, baseRating),
    AMOR: getStat(20),
    SERV: getStat(30),
    VOLE: getStat(40),
    LOBS: getStat(50),
    PAR4: getStat(60),
    PAR3: getStat(70),
    DEFF: getStat(90),
    MENT: getStat(100),
  };

  return stats;
}

function FutCardView({ 
  team, 
  stats, 
  themeColor = 'amber', 
  id = "fut-card" 
}: { 
  team: any, 
  stats: any, 
  themeColor?: 'amber' | 'indigo' | 'cyan',
  id?: string 
}) {
  const getThemeClasses = () => {
    switch(themeColor) {
      case 'indigo': return { bg: 'from-indigo-400 via-violet-500 to-indigo-900', border: 'border-indigo-400', deco: 'bg-indigo-900', textTitle: 'text-indigo-50', iconBg: 'bg-indigo-900', iconText: 'text-indigo-400', photoBorder: 'border-indigo-200' };
      case 'cyan': return { bg: 'from-cyan-300 via-sky-500 to-blue-800', border: 'border-cyan-300', deco: 'bg-cyan-900', textTitle: 'text-cyan-50', iconBg: 'bg-cyan-900', iconText: 'text-cyan-400', photoBorder: 'border-cyan-100' };
      default: return { bg: 'from-amber-200 via-yellow-400 to-amber-600', border: 'border-amber-300', deco: 'bg-amber-900', textTitle: 'text-[#E5E4E2]', iconBg: 'bg-slate-900', iconText: 'text-amber-400', photoBorder: 'border-amber-100' };
    }
  };
  const theme = getThemeClasses();
  
  return (
    <div 
      id={id}
      className={`relative w-[340px] h-[480px] rounded-[2rem] overflow-hidden bg-gradient-to-br ${theme.bg} shadow-[0_0_50px_rgba(0,0,0,0.5)] border-[4px] ${theme.border} transform-style-3d group shrink-0 transition-transform duration-100 ease-out`}
    >
      {/* Holographic effect */}
      <div id={`${id}-foil`} className="absolute inset-0 z-[60] bg-gradient-to-tr from-transparent via-white/40 to-transparent pointer-events-none mix-blend-color-dodge transition-opacity duration-300" style={{ background: 'linear-gradient(115deg, transparent 20%, rgba(255,255,255,0.7) 30%, rgba(255,0,255,0.6) 40%, rgba(0,255,255,0.6) 50%, rgba(255,255,255,0.7) 60%, transparent 70%)', backgroundSize: '300% 300%', opacity: 0 }} />
      <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-20 mix-blend-overlay pointer-events-none z-10"></div>
      
      {/* Original light sweep */}
      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/50 to-transparent opacity-0 group-hover:opacity-60 transition-opacity duration-700 pointer-events-none mix-blend-overlay z-[55] animate-[shimmer_3s_infinite]"></div>

      <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-black/20 via-transparent to-black/80 pointer-events-none"></div>

      {/* Top Section */}
      <div className="relative z-10 flex px-6 pt-6 pb-2 border-b border-white/20">
        {/* Rating & Position */}
        <div className="flex flex-col items-center justify-start w-1/4">
          <span className="text-5xl font-black text-white leading-none tracking-tighter drop-shadow-[0_3px_6px_rgba(0,0,0,0.8)]">{stats.overall}</span>
          <span className="text-xl font-bold text-slate-100 uppercase tracking-widest mt-1 drop-shadow-md">PDL</span>
          <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center mt-2 border border-white/40 shadow-lg text-white font-bold">
            <Star className="w-5 h-5 fill-white" />
          </div>
        </div>
        
        {/* Photo */}
        <div className="flex-1 flex justify-center items-end relative">
          {team.photoUrl ? (
            <img src={team.photoUrl} alt="" className={`w-36 h-36 object-cover object-top rounded-full border-4 ${theme.photoBorder} shadow-xl`} />
          ) : (
            <div className={`w-36 h-36 rounded-full ${theme.iconBg} flex items-center justify-center border-4 ${theme.photoBorder} shadow-xl overflow-hidden`}>
              <Users className={`w-20 h-20 ${theme.iconText}`} />
            </div>
          )}
        </div>
      </div>

      {/* Info Section */}
      <div className="relative z-10 px-6 py-4 flex flex-col items-center text-center pb-6 border-b border-white/20">
        <h3 className={`text-2xl font-black ${theme.textTitle} uppercase tracking-tighter w-full truncate mb-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)] border-b-2 border-white/20 pb-1`}>
          {team.name.split(' / ').map((n: string) => n.trim().split(' ').pop()).join(' - ')}
        </h3>
      </div>

      {/* Stats Section */}
      <div className="relative z-10 px-6 py-2">
        <div className="grid grid-cols-2 gap-x-6 gap-y-1">
          {/* Left Column */}
          <div className="space-y-1">
            <div className="flex items-center justify-between group">
              <span className="text-lg font-black text-white w-8 text-right drop-shadow-[0_2px_3px_rgba(0,0,0,0.8)]">{stats.AMOR}</span>
              <span className="text-[10px] font-black text-slate-50 shadow-black/50 uppercase tracking-wider flex-1 ml-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">AMOR</span>
            </div>
            <div className="flex items-center justify-between group">
              <span className="text-lg font-black text-white w-8 text-right drop-shadow-[0_2px_3px_rgba(0,0,0,0.8)]">{stats.SERV}</span>
              <span className="text-[10px] font-black text-slate-50 shadow-black/50 uppercase tracking-wider flex-1 ml-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">SERV</span>
            </div>
            <div className="flex items-center justify-between group">
              <span className="text-lg font-black text-white w-8 text-right drop-shadow-[0_2px_3px_rgba(0,0,0,0.8)]">{stats.VOLE}</span>
              <span className="text-[10px] font-black text-slate-50 shadow-black/50 uppercase tracking-wider flex-1 ml-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">VOLE</span>
            </div>
            <div className="flex items-center justify-between group">
              <span className="text-lg font-black text-white w-8 text-right drop-shadow-[0_2px_3px_rgba(0,0,0,0.8)]">{stats.LOBS}</span>
              <span className="text-[10px] font-black text-slate-50 shadow-black/50 uppercase tracking-wider flex-1 ml-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">LOBS</span>
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-1">
            <div className="flex items-center justify-between group">
              <span className="text-lg font-black text-white w-8 text-right drop-shadow-[0_2px_3px_rgba(0,0,0,0.8)]">{stats.PAR4}</span>
              <span className="text-[10px] font-black text-slate-50 shadow-black/50 uppercase tracking-wider flex-1 ml-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">PAR4</span>
            </div>
            <div className="flex items-center justify-between group">
              <span className="text-lg font-black text-white w-8 text-right drop-shadow-[0_2px_3px_rgba(0,0,0,0.8)]">{stats.PAR3}</span>
              <span className="text-[10px] font-black text-slate-50 shadow-black/50 uppercase tracking-wider flex-1 ml-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">PAR3</span>
            </div>
            <div className="flex items-center justify-between group">
              <span className="text-lg font-black text-white w-8 text-right drop-shadow-[0_2px_3px_rgba(0,0,0,0.8)]">{stats.DEFF}</span>
              <span className="text-[10px] font-black text-slate-50 shadow-black/50 uppercase tracking-wider flex-1 ml-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">DEFF</span>
            </div>
            <div className="flex items-center justify-between group">
              <span className="text-lg font-black text-white w-8 text-right drop-shadow-[0_2px_3px_rgba(0,0,0,0.8)]">{stats.MENT}</span>
              <span className="text-[10px] font-black text-slate-50 shadow-black/50 uppercase tracking-wider flex-1 ml-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">MENT</span>
            </div>
          </div>
        </div>
      </div>
      
      {/* Footer Deco */}
      <div className="absolute bottom-3 left-0 w-full flex justify-center opacity-50 z-10">
        <div className={`w-1/3 h-1 ${theme.deco} rounded-full`}></div>
      </div>
    </div>
  );
}

const LiveClock = () => {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <>
      <span className="text-5xl font-black tabular-nums tracking-tighter leading-none">
        {time.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
      </span>
      <span className="text-[10px] font-black text-sky-500 uppercase tracking-[0.3em] mt-1">
        {time.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
      </span>
    </>
  );
};

export default function App() {
  const [initialSavedState] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('reset') === '1') {
        localStorage.removeItem('padelTournamentState');
        localStorage.removeItem('padelSubtitleSelectedTeams');
        // Clean URL parameter 'reset' and refresh cleanly
        params.delete('reset');
        const search = params.toString();
        window.location.href = window.location.pathname + (search ? '?' + search : '');
        return null;
      }
      const tId = params.get('t');
      const savedStr = localStorage.getItem('padelTournamentState');
      if (!savedStr) return null;
      const saved = JSON.parse(savedStr);
      // If we have a tournament ID in URL, ignore saved state if it belongs to a different tournament
      if (tId && saved.tournamentId && saved.tournamentId !== tId) return null;
      return saved;
    } catch {
      return null;
    }
  });

  const [tournamentId, setTournamentId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const tId = params.get('t');
    if (tId) return tId;
    return initialSavedState?.tournamentId || null;
  });
  const [loadedTournamentId, setLoadedTournamentId] = useState<string | null>(null);
  const [numTeams, setNumTeams] = useState(() => initialSavedState?.numTeams || DEFAULT_NUM_TEAMS);
  const [numSeeds, setNumSeeds] = useState(() => initialSavedState?.numSeeds || DEFAULT_NUM_SEEDS);
  const [seedPlacement, setSeedPlacement] = useState<{top: number[], bottom: number[]}>(() => {
    const saved = initialSavedState?.seedPlacement;
    if (saved && Array.isArray(saved.top) && Array.isArray(saved.bottom)) {
      return saved;
    }
    return { top: [1], bottom: [2] };
  });
  const [tournamentType, setTournamentType] = useState<TournamentType>(() => initialSavedState?.tournamentType || '');
  const [category, setCategory] = useState<Category>(() => initialSavedState?.category || '');
  const [tournamentName, setTournamentName] = useState(() => initialSavedState?.tournamentName || '');
  const [spectatorCount, setSpectatorCount] = useState<number>(0);
  const [refereeName, setRefereeName] = useState(() => initialSavedState?.refereeName || '');
  const [showLogo, setShowLogo] = useState<boolean>(() => initialSavedState?.showLogo ?? true);
  const [logoSize, setLogoSize] = useState<number>(() => initialSavedState?.logoSize || 80);
  const [logoShape, setLogoShape] = useState<'round' | 'square' | 'original'>(() => initialSavedState?.logoShape || 'original');
  const [logoFit, setLogoFit] = useState<'cover' | 'contain'>(() => initialSavedState?.logoFit || 'contain');
  const [customLogoUrl, setCustomLogoUrl] = useState<string | null>(() => initialSavedState?.customLogoUrl || null);
  const [courtsConfig, setCourtsConfig] = useState<string[]>(() => Array.isArray(initialSavedState?.courtsConfig) ? initialSavedState.courtsConfig : ['Piste 1', 'Piste 2']);

  const [courtsConfigInput, setCourtsConfigInput] = useState(Array.isArray(courtsConfig) ? courtsConfig.join(', ') : 'Piste 1, Piste 2');

  useEffect(() => {
    if (Array.isArray(courtsConfig)) {
      const joined = courtsConfig.join(', ');
      if (JSON.stringify(courtsConfigInput.split(',').map(s=>s.trim()).filter(Boolean)) !== JSON.stringify(courtsConfig)) {
        setCourtsConfigInput(joined);
      }
    }
  }, [courtsConfig]);
  const [teams, setTeams] = useState<Team[]>(() => Array.isArray(initialSavedState?.teams) ? initialSavedState.teams : []);
  const [matches, setMatches] = useState<Match[]>(() => Array.isArray(initialSavedState?.matches) ? initialSavedState.matches : []);
  const [poules, setPoules] = useState<Poule[]>(() => Array.isArray(initialSavedState?.poules) ? initialSavedState.poules : []);
  const [manualExAequo, setManualExAequo] = useState<string[]>(() => Array.isArray(initialSavedState?.manualExAequo) ? initialSavedState.manualExAequo : []);
  const [isStarted, setIsStarted] = useState(() => initialSavedState?.isStarted || false);
  const [activeTab, setActiveTab] = useState<'config' | 'bracket' | 'ranking' | 'schedule' | 'dashboard' | 'predictions'>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('t')) return 'bracket';
    return initialSavedState?.activeTab || 'config';
  });
  
  const [pronoSubTab, setPronoSubTab] = useState<'matches' | 'leaderboard'>('matches');
  const [matchFilter, setMatchFilter] = useState<'all' | 'my_votes'>('all');
  
  const [selectedBettorProfile, setSelectedBettorProfile] = useState<any>(null);
  const [showNicknameModal, setShowNicknameModal] = useState(false);
  const [tempNickname, setTempNickname] = useState('');
  const [pendingVoteData, setPendingVoteData] = useState<{ matchId: string, votedTeamId: string } | null>(null);

  const handleSaveNicknameAndVote = async () => {
    const trimmed = tempNickname.trim();
    if (!trimmed) return;
    
    // Safety check against duplicates
    if (isNicknameTaken(trimmed)) {
      return;
    }
    
    setVoterNickname(trimmed);
    localStorage.setItem('padel_voter_nickname', trimmed);
    setShowNicknameModal(false);
    
    if (pendingVoteData) {
      await voteForMatch(pendingVoteData.matchId, pendingVoteData.votedTeamId, trimmed);
      setPendingVoteData(null);
    }
  };
  
  const [gazetteArticle, setGazetteArticle] = useState<string | null>(null);
  const [isGeneratingGazette, setIsGeneratingGazette] = useState(false);
  const [activeTheme, setActiveTheme] = useState<'blue-master' | 'terre-battue' | 'midnight-padel'>(() => {
    if (initialSavedState?.activeTheme) return initialSavedState.activeTheme;
    if (initialSavedState?.isDark) return 'midnight-padel';
    return 'blue-master';
  });

  // --- Social Media Story Match Poster States ---
  const [posterMatch, setPosterMatch] = useState<Match | null>(null);
  const [showPosterModal, setShowPosterModal] = useState(false);
  const [posterHeadline, setPosterHeadline] = useState('MATCHDAY');
  const [posterColorTheme, setPosterColorTheme] = useState<'glow-neon' | 'purple-haze' | 'cyberpunk' | 'sunset-glow'>('glow-neon');
  const [customTime, setCustomTime] = useState('');
  const [customCourt, setCustomCourt] = useState('');
  const [isGeneratingPoster, setIsGeneratingPoster] = useState(false);

  const handleOpenPosterCreator = (match: Match) => {
    setPosterMatch(match);
    setPosterHeadline('MATCHDAY');
    setPosterColorTheme('glow-neon');
    setCustomTime(match.time || '');
    setCustomCourt(match.court || '');
    setShowPosterModal(true);
  };

  const [showWalkOnModal, setShowWalkOnModal] = useState(false);
  const [walkOnMatch, setWalkOnMatch] = useState<Match | null>(null);
  const [lightFlash, setLightFlash] = useState(false);
  const [walkOnTheme, setWalkOnTheme] = useState<'epic-anthem' | 'cyber-pulse' | 'heavy-synth'>('epic-anthem');

  const walkOnAudioRef = useRef<{
    ctx: AudioContext;
    gain: GainNode;
    oscillators: OscillatorNode[];
    filter: BiquadFilterNode;
  } | null>(null);

  const [audioNeedsResume, setAudioNeedsResume] = useState(false);

  const [walkOnAudioEnabled, setWalkOnAudioEnabled] = useState(true);

  useEffect(() => {
    let flashInterval: NodeJS.Timeout;
    if (showWalkOnModal) {
      flashInterval = setInterval(() => {
        if (Math.random() > 0.7) {
          setLightFlash(true);
          
          // Flash Audio Trigger
          if (walkOnAudioRef.current && walkOnAudioEnabled) {
            const { ctx, filter } = walkOnAudioRef.current;
            if (ctx.state === 'running') {
              const osc = ctx.createOscillator();
              const g = ctx.createGain();
              osc.type = 'square';
              osc.frequency.setValueAtTime(800 + Math.random() * 400, ctx.currentTime);
              osc.connect(g);
              g.connect(filter);
              g.gain.setValueAtTime(0, ctx.currentTime);
              g.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 0.01);
              g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
              osc.start();
              osc.stop(ctx.currentTime + 0.1);
            }
          }
          
          setTimeout(() => setLightFlash(false), 50);
        }
      }, 2000);
    }
    return () => clearInterval(flashInterval);
  }, [showWalkOnModal, walkOnAudioEnabled]);

  useEffect(() => {
    if (showWalkOnModal && walkOnAudioEnabled) {
      const startAudio = async () => {
        try {
          const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
          if (!AudioCtx) return;

          let ctx = walkOnAudioRef.current?.ctx;
          if (!ctx) {
            ctx = new AudioCtx();
          }

          if (ctx.state === 'suspended') {
            setAudioNeedsResume(true);
            return;
          } else {
            setAudioNeedsResume(false);
          }

          const mainGain = ctx.createGain();
          mainGain.gain.setValueAtTime(0, ctx.currentTime);
          mainGain.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 2);
          mainGain.connect(ctx.destination);

          // Deep Cinematic Bass with slow filter LFO
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          lfo.frequency.value = 0.2; // very slow wash
          lfoGain.gain.value = 600;
          lfo.connect(lfoGain);

          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 1000;
          filter.Q.value = 8;
          lfoGain.connect(filter.frequency);
          filter.connect(mainGain);

          const oscs: OscillatorNode[] = [];
          
          // Sub-Bass layer
          const sub = ctx.createOscillator();
          sub.type = 'sine';
          sub.frequency.value = 41.20; // E1 - Deep impact
          sub.connect(filter);
          sub.start();
          oscs.push(sub);

          // Power Chord Sawtooths (E1, E2, B2)
          [41.20, 82.41, 123.47].forEach((freq, i) => {
            const osc = ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.value = freq + (Math.random() * 0.5); // slight detune
            const g = ctx.createGain();
            g.gain.value = 0.08;
            osc.connect(g);
            g.connect(filter);
            osc.start();
            oscs.push(osc);
          });

          // Atmospheric pulse
          const pulse = ctx.createOscillator();
          pulse.type = 'square';
          pulse.frequency.value = 164.81; // E3
          const pGain = ctx.createGain();
          pGain.gain.setValueAtTime(0, ctx.currentTime);
          
          // rhythmic pulse
          const now = ctx.currentTime;
          for(let i=0; i<100; i++) {
            pGain.gain.setTargetAtTime(0.02, now + i*0.5, 0.05);
            pGain.gain.setTargetAtTime(0, now + i*0.5 + 0.1, 0.05);
          }
          pulse.connect(pGain);
          pGain.connect(filter);
          pulse.start();
          oscs.push(pulse);

          lfo.start();

          walkOnAudioRef.current = { ctx, gain: mainGain, oscillators: oscs, filter };
        } catch (e) {
          console.error("Audio engine failed", e);
        }
      };
      startAudio();
    } else {
      if (walkOnAudioRef.current && walkOnAudioRef.current.gain) {
        const { ctx, gain } = walkOnAudioRef.current;
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.5);
        setTimeout(() => {
          if (ctx.state !== 'closed') ctx.close();
        }, 1600);
        walkOnAudioRef.current = null;
        setAudioNeedsResume(false);
      }
    }

    return () => {
      if (walkOnAudioRef.current && !showWalkOnModal) {
        if (walkOnAudioRef.current.ctx.state !== 'closed') {
          walkOnAudioRef.current.ctx.close();
        }
        walkOnAudioRef.current = null;
      }
    };
  }, [showWalkOnModal, walkOnAudioEnabled]);

  const resumeWalkOnAudio = async () => {
    if (walkOnAudioRef.current?.ctx) {
      await walkOnAudioRef.current.ctx.resume();
      setAudioNeedsResume(false);
      // Re-trigger the effect to start generators
      setWalkOnAudioEnabled(false);
      setTimeout(() => setWalkOnAudioEnabled(true), 10);
    } else {
      // If we don't have a context yet, setting enable will trigger effect
      setWalkOnAudioEnabled(true);
    }
  };

  const handleOpenWalkOnPresenter = (match: Match) => {
    setWalkOnMatch(match);
    setShowWalkOnModal(true);
    // Try to pre-initialize audio context on this user gesture
    try {
      const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        walkOnAudioRef.current = { ctx, gain: null as any, oscillators: [], filter: null as any };
      }
    } catch(e) {}

    if (tournamentId && (!isSpectator || isUmpire)) {
      setDoc(doc(db, 'tournaments', tournamentId), {
        walkOnMatchId: match.id,
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(console.error);
    }
  };

  const handleCloseWalkOnPresenter = () => {
    setShowWalkOnModal(false);
    setWalkOnMatch(null);

    if (tournamentId && (!isSpectator || isUmpire)) {
      setDoc(doc(db, 'tournaments', tournamentId), {
        walkOnMatchId: null,
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(console.error);
    }
  };


  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const handleInstallPwa = () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    installPrompt.userChoice.then((choiceResult: any) => {
      if (choiceResult.outcome === 'accepted') {
        setInstallPrompt(null);
      }
    });
  };
  const [consolationFormat, setConsolationFormat] = useState<'poule' | 'barrage'>(() => initialSavedState?.consolationFormat || 'barrage');
  const [bracketFormat, setBracketFormat] = useState<'standard' | 'staggered_16' | 'staggered_10' | 'poules'>(() => initialSavedState?.bracketFormat || 'standard');
  const [hasSelectedBye, setHasSelectedBye] = useState(() => initialSavedState?.hasSelectedBye || false);


  const [autoStartTime, setAutoStartTime] = useState(() => initialSavedState?.autoStartTime || "09:00");
  
  const [matchDuration, setMatchDuration] = useState(() => initialSavedState?.matchDuration !== undefined ? initialSavedState?.matchDuration : 30);


  const [scoreModalMatch, setScoreModalMatch] = useState<Match | null>(null);
  const [timeEditModal, setTimeEditModal] = useState<{matchId: string, time: string} | null>(null);
  const [scoreMode, setScoreMode] = useState<'manual' | 'live'>('manual');
  const [rankingSearchQuery, setRankingSearchQuery] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const [liveScoreState, setLiveScoreState] = useState<LiveScore>({
    team1: { sets: 0, games: 0, points: '0' },
    team2: { sets: 0, games: 0, points: '0' }
  });
  const [scoreInput, setScoreInput] = useState("");
  const [team1ScoreInput, setTeam1ScoreInput] = useState("");
  const [team2ScoreInput, setTeam2ScoreInput] = useState("");
  const [winnerInput, setWinnerInput] = useState<string | null>(null);
  const [timeInput, setTimeInput] = useState("");
  const [courtInput, setCourtInput] = useState("");
  const [matchStatusInput, setMatchStatusInput] = useState<'waiting' | 'called' | 'warming_up' | 'in_progress' | 'finished'>('waiting');
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [byeSelectionState, setByeSelectionState] = useState<{ isOpen: boolean, losers: Team[] }>({ isOpen: false, losers: [] });
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isTVMode, setIsTVMode] = useState(false);
  const [copyTooltip, setCopyTooltip] = useState<string | null>(null);
  const [tvPage, setTvPage] = useState(0);
  const [floatingEmojis, setFloatingEmojis] = useState<{id: number, emoji: string, left: number, isLocal?: boolean}[]>([]);
  const isRemote = new URLSearchParams(window.location.search).get('remote') === '1';

  // --- Live Pronostics (Predictions) States & Logic ---
  const [voterId] = useState(() => {
    let id = localStorage.getItem('padel_voter_id');
    if (!id) {
      id = 'voter_' + Math.random().toString(36).substring(2, 11);
      localStorage.setItem('padel_voter_id', id);
    }
    return id;
  });

  const [voterNickname, setVoterNickname] = useState(() => {
    return localStorage.getItem('padel_voter_nickname') || '';
  });

  const [allPredictions, setAllPredictions] = useState<{ id: string, matchId: string, voterId: string, voterName: string, votedTeamId: string, timestamp?: any }[]>(() => {
    try {
      const fallback = localStorage.getItem('padel_local_predictions');
      return fallback ? JSON.parse(fallback) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!tournamentId) {
      // Local mode fallback
      try {
        localStorage.setItem('padel_local_predictions', JSON.stringify(allPredictions));
      } catch (e) {
        console.error(e);
      }
      return;
    }

    const q = query(collection(db, 'tournaments', tournamentId, 'predictions'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const preds: any[] = [];
      snapshot.forEach((doc) => {
        preds.push({ id: doc.id, ...doc.data() });
      });
      setAllPredictions(preds);
    }, (error) => {
      console.error("Error subscribing to predictions:", error);
    });

    return () => unsubscribe();
  }, [tournamentId]);

  const [profileNickname, setProfileNickname] = useState(() => {
    return localStorage.getItem('padel_voter_nickname') || '';
  });

  const isNicknameTaken = useCallback((name: string) => {
    const trimmed = name.trim().toLowerCase();
    if (!trimmed) return false;
    return allPredictions.some(p => p.voterId !== voterId && p.voterName?.trim().toLowerCase() === trimmed);
  }, [allPredictions, voterId]);

  const updateVoterNickname = async (newNickname: string) => {
    const trimmed = newNickname.trim();
    if (!trimmed) return;
    
    if (isNicknameTaken(trimmed)) {
      return;
    }
    
    setVoterNickname(trimmed);
    localStorage.setItem('padel_voter_nickname', trimmed);
    
    const myPreds = allPredictions.filter(p => p.voterId === voterId);
    if (myPreds.length > 0) {
      if (tournamentId) {
        try {
          for (const p of myPreds) {
            const docRef = doc(db, 'tournaments', tournamentId, 'predictions', `${voterId}_${p.matchId}`);
            await setDoc(docRef, { ...p, voterName: trimmed }, { merge: true });
          }
        } catch (e) {
          console.error("Error updating nickname in active predictions", e);
        }
      } else {
        setAllPredictions(prev => {
          const updated = prev.map(p => p.voterId === voterId ? { ...p, voterName: trimmed } : p);
          localStorage.setItem('padel_local_predictions', JSON.stringify(updated));
          return updated;
        });
      }
    }
  };

  useEffect(() => {
    setProfileNickname(voterNickname);
  }, [voterNickname]);

  const voteForMatch = async (matchId: string, votedTeamId: string, customNickname?: string) => {
    const currentNickname = (customNickname || voterNickname).trim();
    
    // If the nickname is empty, ask the user to input one before completing the vote
    if (!currentNickname) {
      setPendingVoteData({ matchId, votedTeamId });
      setTempNickname('');
      setShowNicknameModal(true);
      return;
    }
    
    // If the exact same team was voted by this user for this match, cancel/delete the vote
    const existing = allPredictions.find(p => p.voterId === voterId && p.matchId === matchId && p.votedTeamId === votedTeamId);
    
    if (existing) {
      if (tournamentId) {
        try {
          const docRef = doc(db, 'tournaments', tournamentId, 'predictions', `${voterId}_${matchId}`);
          await deleteDoc(docRef);
        } catch (e) {
          console.error("Failed to delete prediction from Firestore", e);
        }
      } else {
        setAllPredictions(prev => {
          const updated = prev.filter(p => !(p.voterId === voterId && p.matchId === matchId));
          localStorage.setItem('padel_local_predictions', JSON.stringify(updated));
          return updated;
        });
      }
      return;
    }

    const newVote = {
      matchId,
      voterId,
      voterName: currentNickname,
      votedTeamId,
      timestamp: Date.now()
    };

    if (tournamentId) {
      try {
        // voterId_matchId prevents duplicate voting and overwrites existing vote correctly
        const docRef = doc(db, 'tournaments', tournamentId, 'predictions', `${voterId}_${matchId}`);
        await setDoc(docRef, newVote);
      } catch (e) {
        console.error("Failed to save prediction to Firestore", e);
      }
    } else {
      setAllPredictions(prev => {
        const index = prev.findIndex(p => p.voterId === voterId && p.matchId === matchId);
        const updated = [...prev];
        if (index !== -1) {
          updated[index] = newVote as any;
        } else {
          updated.push(newVote as any);
        }
        localStorage.setItem('padel_local_predictions', JSON.stringify(updated));
        return updated;
      });
    }
  };

  const calculateOdds = (teamVotes: number, totalVotes: number, match?: Match) => {
    let basePoints = 10;
    if (match && match.type !== 'poule') {
      const isClassification = match.treeName && (match.treeName.toLowerCase().includes('place') || match.treeName.toLowerCase().includes('consolant'));
      if (!isClassification) {
        const treeMatches = matches.filter(m => m.treeName === (match.treeName || 'Tableau Principal'));
        if (treeMatches.length > 0) {
          const maxRound = Math.max(...treeMatches.map(m => m.round), 0);
          const roundsLeft = maxRound - match.round;
          if (roundsLeft === 0) basePoints = 25;
          else if (roundsLeft === 1) basePoints = 20;
          else if (roundsLeft === 2) basePoints = 15;
        }
      }
    }

    if (totalVotes <= 1) return basePoints;
    const pct = teamVotes / totalVotes;
    return Math.max(Math.round(basePoints * 0.5), Math.round(basePoints * (2.8 - 2 * pct)));
  };

  const leaderboard = useMemo(() => {
    const scores: Record<string, { correct: number, total: number, finishedTotal: number, points: number, history: any[], currentStreak: number, maxStreak: number }> = {};
    
    // First pass: compute total votes per match to determine dynamic odds
    const matchVoteCounts: Record<string, { total: number, teamCounts: Record<string, number> }> = {};
    allPredictions.forEach(pred => {
      if (!matchVoteCounts[pred.matchId]) {
         matchVoteCounts[pred.matchId] = { total: 0, teamCounts: {} };
      }
      matchVoteCounts[pred.matchId].total += 1;
      matchVoteCounts[pred.matchId].teamCounts[pred.votedTeamId] = (matchVoteCounts[pred.matchId].teamCounts[pred.votedTeamId] || 0) + 1;
    });

    // Second pass: assign points based on dynamic odds and build history
    allPredictions.forEach(pred => {
      const match = matches.find(m => m.id === pred.matchId);
      const name = pred.voterName?.trim() || 'Spectateur Anonyme';
      if (!scores[name]) {
        scores[name] = { correct: 0, total: 0, finishedTotal: 0, points: 0, history: [], currentStreak: 0, maxStreak: 0 };
      }
      scores[name].total += 1;
      
      if (match) {
        const isFinished = match.matchStatus === 'finished' || !!match.winnerId;
        if (isFinished) {
          scores[name].finishedTotal += 1;
        }

        let pointsAwarded = 0;
        let isCorrect = false;

        if (isFinished && match.winnerId) {
          if (match.winnerId === pred.votedTeamId) {
            scores[name].correct += 1;
            isCorrect = true;
            
            pointsAwarded = 10;
            const stats = matchVoteCounts[pred.matchId];
            if (stats) {
              pointsAwarded = calculateOdds(stats.teamCounts[pred.votedTeamId] || 0, stats.total, match);
            }
          }
          
          scores[name].points += pointsAwarded;
          scores[name].history.push({
            pred,
            match,
            isCorrect,
            isFinished,
            pointsAwarded
          });
        } else if (!isFinished) {
           scores[name].history.push({
            pred,
            match,
            isCorrect: false,
            isFinished: false,
            pointsAwarded: 0
          });
        }
      }
    });

    // Third pass: calculate streaks correctly
    Object.values(scores).forEach(stat => {
       // Filter only finished matches to calculate streak
       const finishedBets = stat.history.filter(h => h.isFinished);
       // Assuming history is roughly ordered by insertion/time. We can iterate forward.
       let current = 0;
       let max = 0;
       
       for (const bet of finishedBets) {
         if (bet.isCorrect) {
           current += 1;
           if (current > max) max = current;
         } else {
           current = 0;
         }
       }
       stat.currentStreak = current;
       stat.maxStreak = max;
       
       // Add streak bonuses
       // En feu 🔥: Bonus based on maxStreak or currentStreak? Let's give one-time bonuses or just a boost?
       // Let's just track it for now, and display the badge. Perhaps just calculate points from the streak?
       // Actually user requested: "Bonus de série (Streak) : Si un joueur devine juste 3 matchs d'affilée, il gagne le statut "En feu 🔥" avec un bonus de points."
       // So we can re-evaluate points adding a streak bonus per correct bet if current is >= 3.
       // Let's re-run a pass for points if we want it mathematically perfect on the fly:
       let recalculatedPoints = 0;
       let streakRun = 0;
       for (const bet of finishedBets) {
         if (bet.isCorrect) {
           streakRun += 1;
           let bonus = 0;
           if (streakRun >= 3) bonus = 5; // +5 points bonus for being on fire
           recalculatedPoints += (bet.pointsAwarded + bonus);
           bet.pointsAwarded += bonus; // update history to show bonus
         } else {
           streakRun = 0;
         }
       }
       stat.points = recalculatedPoints;
    });

    return Object.entries(scores)
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.points - a.points || b.correct - a.correct || a.name.localeCompare(b.name));
  }, [allPredictions, matches]);

  const getMatchPredictionStats = useCallback((matchId: string, t1Id?: string, t2Id?: string) => {
    const matchPreds = allPredictions.filter(p => p.matchId === matchId);
    if (matchPreds.length === 0) return null;
    
    const count1 = matchPreds.filter(p => p.votedTeamId === t1Id).length;
    const count2 = matchPreds.filter(p => p.votedTeamId === t2Id).length;
    const total = count1 + count2;
    
    if (total === 0) return null;
    
    const pct1 = Math.round((count1 / total) * 100);
    const pct2 = Math.round((count2 / total) * 100);
    
    const userVote = matchPreds.find(p => p.voterId === voterId);
    const match = matches.find(m => m.id === matchId);
    
    return {
      pct1,
      pct2,
      count1,
      count2,
      total,
      points1: calculateOdds(count1, total, match),
      points2: calculateOdds(count2, total, match),
      userVotedTeamId: userVote?.votedTeamId || null
    };
  }, [allPredictions, voterId, matches]);

  // --- Emojis (Firestore based for multi-instance support) ---
  useEffect(() => {
    if (tournamentId && !isRemote) {
      const q = query(
        collection(db, 'tournaments', tournamentId, 'emojis'),
        orderBy('timestamp', 'desc'),
        limit(20)
      );

      let initialLoad = true;
      const unsubscribe = onSnapshot(q, (snapshot) => {
        if (initialLoad) {
          initialLoad = false;
          return;
        }

        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const data = change.doc.data();
            // Don't show emojis older than 10 seconds to avoid stale blasts
            const timestamp = data.timestamp;
            if (timestamp && typeof timestamp.toMillis === 'function' && Date.now() - timestamp.toMillis() < 10000) {
               const id = change.doc.id;
               setFloatingEmojis(prev => {
                  const updated = [...prev, { id: id as any, emoji: data.emoji, left: Math.random() * 80 + 10 }];
                  if (updated.length > 50) updated.shift();
                  return updated;
               });
               setTimeout(() => {
                 setFloatingEmojis(current => current.filter(e => e.id !== id as any));
               }, 4000);
            }
          }
        });
      });

      return () => unsubscribe();
    }
  }, [tournamentId, isRemote]);

  const sendEmojiEvent = async (emoji: string) => {
    if (tournamentId) {
      // Optimistic local display for immediate feedback
      const id = Date.now() + Math.random();
      setFloatingEmojis(prev => {
        const updated = [...prev, { id: id as any, emoji, left: Math.random() * 80 + 10, isLocal: true }];
        if (updated.length > 10) updated.shift();
        return updated;
      });
      setTimeout(() => {
        setFloatingEmojis(current => current.filter(e => e.id !== (id as any)));
      }, 4000);

      // Send to Firestore
      try {
         await addDoc(collection(db, 'tournaments', tournamentId, 'emojis'), {
            emoji,
            timestamp: serverTimestamp()
         });
      } catch (err) {
         console.error("Failed to send emoji", err);
      }
    }
  };

  const [isExporting, setIsExporting] = useState(false);
  const [exportedImage, setExportedImage] = useState<string | null>(null);
  const [futCardTeam, setFutCardTeam] = useState<{ team: Team, stats: any } | null>(null);
  const [sharedProfiles, setSharedProfiles] = useState<Record<string, { nickname: string; badge: string; description: string }>>({});
  const [isGeneratingProfile, setIsGeneratingProfile] = useState(false);

  useEffect(() => {
    if (!tournamentId) {
      try {
        const saved = localStorage.getItem('padel_local_profiles');
        if (saved) {
          setSharedProfiles(JSON.parse(saved));
        }
      } catch (e) {
        console.error("Local profiles loading failed:", e);
      }
      return;
    }

    const q = query(collection(db, 'tournaments', tournamentId, 'profiles'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const profilesMap: Record<string, any> = {};
      snapshot.forEach((doc) => {
        profilesMap[doc.id] = doc.data();
      });
      setSharedProfiles(profilesMap);
    }, (error) => {
      console.error("Error subscribing to profiles:", error);
    });

    return () => unsubscribe();
  }, [tournamentId]);
  const [isMenuOpen, setIsMenuOpen] = useState(true);
  const [showFirstMatchTimes, setShowFirstMatchTimes] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem('padelNotificationsEnabled');
      if (saved !== null) return JSON.parse(saved);
      return typeof Notification !== 'undefined' && Notification.permission === 'granted';
    } catch {
      return false;
    }
  });
  const [subscribedTeamIds, setSubscribedTeamIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('padelSubtitleSelectedTeams');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const prevMatchesRef = useRef<Match[]>([]);
  const tvScrollRef = useRef<HTMLDivElement>(null);

  // Persist subscriptions
  useEffect(() => {
    try {
      localStorage.setItem('padelSubtitleSelectedTeams', JSON.stringify(subscribedTeamIds));
    } catch (e) {
      console.warn("Could not save subscriptions to localStorage", e);
    }
  }, [subscribedTeamIds]);

  const toggleTeamSubscription = (teamId: string) => {
    setSubscribedTeamIds(prev => 
      prev.includes(teamId) ? prev.filter(id => id !== teamId) : [...prev, teamId]
    );
  };


  const requestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      alert("Ce navigateur ne supporte pas les notifications desktop.");
      return;
    }
    
      // If already enabled, toggle off
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      localStorage.setItem('padelNotificationsEnabled', 'false');
      // No need to alert, just a toggle
      return;
    }
    
    // If permission already granted, just turn it on
    if (Notification.permission === 'granted') {
      setNotificationsEnabled(true);
      localStorage.setItem('padelNotificationsEnabled', 'true');
      return;
    }
    
    // Otherwise request permission
    if (Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        setNotificationsEnabled(true);
        localStorage.setItem('padelNotificationsEnabled', 'true');
      }
    } else {
      alert("Les notifications sont bloquées dans votre navigateur. Activez-les dans les paramètres si vous souhaitez recevoir les appels de piste.");
    }
  };

  // TV Mode Auto-Scroll & Page Cycle Logic
  useEffect(() => {
    if (!isTVMode) {
      setTvPage(0);
      return;
    }
    const container = tvScrollRef.current;
    if (!container) return;

    container.scrollTop = 0;

    let animationFrame: number;
    let lastTime: number | null = null;
    let phase: 'wait_top' | 'scroll_down' | 'wait_bottom' = 'wait_top';
    let phaseStartTime: number | null = null;
    let exactScrollTop: number = 0;
    
    // Défilement plus rapide vers le bas
    const scrollDownSpeed = 0.15; 

    // Temps d'attente
    const WAIT_TOP_MS = 2500; 
    const WAIT_BOTTOM_MS = 2500; 
    const PAGE_NO_SCROLL_DURATION = 10000; 

    const animate = (time: number) => {
      if (!lastTime) lastTime = time;
      if (!phaseStartTime) phaseStartTime = time;
      
      const deltaTime = Math.min(time - lastTime, 100); 
      lastTime = time;
      const phaseElapsed = time - phaseStartTime;

      const maxScrollTop = Math.max(0, container.scrollHeight - container.clientHeight);
      const needsScroll = maxScrollTop > 5;

      if (!needsScroll) {
        container.scrollTop = 0; // Prevent getting stuck at bottom if content changes
        if (phaseElapsed > PAGE_NO_SCROLL_DURATION) {
          setTvPage(p => p + 1);
          phaseStartTime = time;
          exactScrollTop = 0;
          phase = 'wait_top';
        }
      } else {
        if (phase === 'wait_top') {
          if (phaseElapsed > WAIT_TOP_MS) {
            phase = 'scroll_down';
            phaseStartTime = time;
            exactScrollTop = container.scrollTop;
          }
        } else if (phase === 'scroll_down') {
           exactScrollTop += scrollDownSpeed * deltaTime;
           container.scrollTop = exactScrollTop;
           
           if (exactScrollTop >= maxScrollTop) {
             exactScrollTop = maxScrollTop;
             container.scrollTop = maxScrollTop;
             phase = 'wait_bottom';
             phaseStartTime = time;
           }
        } else if (phase === 'wait_bottom') {
           if (phaseElapsed > WAIT_BOTTOM_MS) {
             // Au lieu de scroller vers le haut, on coupe directement au début et on change de page
             container.scrollTop = 0;
             exactScrollTop = 0;
             setTvPage(p => p + 1);
             phase = 'wait_top';
             phaseStartTime = time;
           }
        }
      }

      animationFrame = requestAnimationFrame(animate);
    };

    animationFrame = requestAnimationFrame(animate);
    return () => {
      if (animationFrame) cancelAnimationFrame(animationFrame);
    };
  }, [isTVMode]);

  // Notifications Effect
  useEffect(() => {
    // Only if we actually have matches to compare
    if (matches.length > 0 && prevMatchesRef.current.length > 0) {
      matches.forEach(match => {
        const prevMatch = prevMatchesRef.current.find(m => m.id === match.id);
        
        // Detect if match just became "called"
        if (prevMatch && prevMatch.matchStatus !== 'called' && match.matchStatus === 'called') {
          const team1 = teams.find(t => t.id === match.team1Id);
          const team2 = teams.find(t => t.id === match.team2Id);
          const team1Name = team1 ? team1.name : 'Équipe 1';
          const team2Name = team2 ? team2.name : 'Équipe 2';
          
          const courtText = match.court ? `sur la ${match.court}` : 'sur le terrain';
          const textMsg = `Le match ${team1Name} contre ${team2Name} est appelé ${courtText}.`;

          // Desktop/Mobile Push Notification
          if (notificationsEnabled && typeof Notification !== 'undefined') {
            // Only notify if user subscribed to one of the teams, or if there are no subscriptions at all (fallback to "all")
            const shouldNotify = subscribedTeamIds.length === 0 || subscribedTeamIds.includes(match.team1Id) || subscribedTeamIds.includes(match.team2Id);
            
            if (shouldNotify) {
              new Notification('Match Appelé 🎾', {
                body: textMsg,
                icon: 'https://i.postimg.cc/dQkXH6X8/Picsart-26-04-27-16-41-10-348.png', 
                badge: 'https://i.postimg.cc/dQkXH6X8/Picsart-26-04-27-16-41-10-348.png'
              });
            }
          }

          // TV Mode Text-to-Speech
          if (isTVMode && 'speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance(textMsg);
            utterance.lang = 'fr-FR';
            utterance.rate = 0.9;
            window.speechSynthesis.speak(utterance);
          }
        }
      });
    }
    prevMatchesRef.current = matches;
  }, [matches, isTVMode, notificationsEnabled, teams, subscribedTeamIds]);

  // Handle TTS cancellation if TV mode disabled
  useEffect(() => {
    if (!isTVMode && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [isTVMode]);
  // Drag-to-scroll for bracket views
  useEffect(() => {
    const containers = document.querySelectorAll('.drag-to-scroll');
    let isDown = false;
    let startX: number;
    let scrollLeft: number;

    const handleMouseDown = (e: MouseEvent) => {
      const container = e.currentTarget as HTMLElement;
      // Don't drag if clicking on a match card, button, or link
      if ((e.target as HTMLElement).closest('.cursor-pointer, button, input')) return;
      
      isDown = true;
      container.classList.add('cursor-grabbing');
      container.classList.remove('cursor-auto');
      startX = e.pageX - container.offsetLeft;
      scrollLeft = container.scrollLeft;
    };

    const handleMouseLeave = (e: MouseEvent) => {
      const container = e.currentTarget as HTMLElement;
      isDown = false;
      container.classList.remove('cursor-grabbing');
      container.classList.add('cursor-auto');
    };

    const handleMouseUp = (e: MouseEvent) => {
      const container = e.currentTarget as HTMLElement;
      isDown = false;
      container.classList.remove('cursor-grabbing');
      container.classList.add('cursor-auto');
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDown) return;
      e.preventDefault();
      const container = e.currentTarget as HTMLElement;
      const x = e.pageX - container.offsetLeft;
      const walk = (x - startX) * 2; // scroll speed multiplier
      container.scrollLeft = scrollLeft - walk;
    };

    containers.forEach(container => {
      // Setup initial styles
      (container as HTMLElement).style.cursor = 'grab';
      
      container.addEventListener('mousedown', handleMouseDown as EventListener);
      container.addEventListener('mouseleave', handleMouseLeave as EventListener);
      container.addEventListener('mouseup', handleMouseUp as EventListener);
      container.addEventListener('mousemove', handleMouseMove as EventListener);
    });

    return () => {
      containers.forEach(container => {
        container.removeEventListener('mousedown', handleMouseDown as EventListener);
        container.removeEventListener('mouseleave', handleMouseLeave as EventListener);
        container.removeEventListener('mouseup', handleMouseUp as EventListener);
        container.removeEventListener('mousemove', handleMouseMove as EventListener);
      });
    };
  }, [activeTab, isStarted, matches, bracketFormat, poules]);

  // Manage menu state specifically for mobile vs desktop
  useEffect(() => {
    const handleResize = () => {
      // On desktop (lg breakpoint), ensure menu is open
      if (window.innerWidth >= 1024) {
        setIsMenuOpen(true);
      }
    };

    window.addEventListener('resize', handleResize);
    // Initial check
    if (window.innerWidth >= 1024) {
      setIsMenuOpen(true);
    } else {
      setIsMenuOpen(false); // Default closed on mobile for cleaner view
    }

    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  // Firebase State
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [isLoadingTournament, setIsLoadingTournament] = useState(false);
  const [isSpectator, setIsSpectator] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const tId = params.get('t');
    const hasEditAccess = params.get('edit') === '1';
    const isForcedView = params.get('view') === '1';
    return !!tId && (!hasEditAccess || isForcedView);
  });
  const [isUmpire, setIsUmpire] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return !!params.get('t') && params.get('umpire') === '1';
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [tournamentAdminId, setTournamentAdminId] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showTutorialModal, setShowTutorialModal] = useState(false);
  const [showPronoNoticeModal, setShowPronoNoticeModal] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [manualScheduleOrder, setManualScheduleOrder] = useState<string[] | null>(() => Array.isArray(initialSavedState?.manualScheduleOrder) ? initialSavedState.manualScheduleOrder : null);
  const [scheduleViewMode, setScheduleViewMode] = useState<'list' | 'gantt'>('list');


  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setLoadingAuth(false);
    });
    return () => unsubscribe();
  }, []);

  // Check URL for tournament id
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tId = params.get('t');
    
    if (tId) {
      setTournamentId(tId);
      
      // Increment spectator count if not in edit mode
      const hasEditAccess = params.get('edit') === '1';
      if (!hasEditAccess) {
        setIsSpectator(true);
        setDoc(doc(db, 'tournaments', tId), {
          spectatorCount: increment(1)
        }, { merge: true }).catch(e => console.error("Could not increment spectator count", e));
      }
    }
  }, []);

  // Sync tournamentId to URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlTId = params.get('t');
    
    if (tournamentId && urlTId !== tournamentId) {
      params.set('t', tournamentId);
      const newUrl = `${window.location.pathname}?${params.toString()}`;
      window.history.replaceState({}, '', newUrl);
    } else if (!tournamentId && urlTId) {
      params.delete('t');
      params.delete('edit');
      params.delete('umpire');
      params.delete('remote');
      const search = params.toString();
      const newUrl = window.location.pathname + (search ? '?' + search : '');
      window.history.replaceState({}, '', newUrl);
    }
  }, [tournamentId]);

  const clearAllTournamentStates = useCallback(() => {
    setTournamentName('');
    setRefereeName('');
    setTournamentType('');
    setCategory('');
    setNumTeams(DEFAULT_NUM_TEAMS);
    setNumSeeds(DEFAULT_NUM_SEEDS);
    setTeams([]);
    setMatches([]);
    setPoules([]);
    setManualExAequo([]);
    setIsStarted(false);
    setCourtsConfig(['Piste 1', 'Piste 2']);
    setConsolationFormat('barrage');
    setBracketFormat('standard');
    setHasSelectedBye(false);
    setAutoStartTime("09:00");
    setMatchDuration(30);
    setManualScheduleOrder(null);
    setCustomLogoUrl(null);
    setLogoSize(80);
    setLogoShape('original');
    setLogoFit('contain');
    setShowLogo(true);
    setIsSpectator(false);
    setTournamentAdminId(null);
    setLoadedTournamentId(null);
  }, []);

  // Firestore Sync
  const initialLoadDone = useRef(false);
  const prevTournamentIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!tournamentId) {
      initialLoadDone.current = false;
      setIsLoadingTournament(false);
      prevTournamentIdRef.current = null;
      return;
    }
    
    if (tournamentId !== prevTournamentIdRef.current) {
      setIsLoadingTournament(true);
      initialLoadDone.current = false;
    }
    prevTournamentIdRef.current = tournamentId;

    const unsubscribe = onSnapshot(doc(db, 'tournaments', tournamentId), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        const isAdmin = currentUser && data.adminId === currentUser.uid;
        setTournamentAdminId(data.adminId || null);
        
        const params = new URLSearchParams(window.location.search);
        const hasEditAccess = params.get('edit') === '1';
        const hasUmpireAccess = params.get('umpire') === '1';
        const isForcedView = params.get('view') === '1';
        
        let resolvedIsSpectator = true;
        let resolvedIsUmpire = false;

        if (isForcedView) {
          resolvedIsSpectator = true;
          resolvedIsUmpire = false;
        } else if (hasUmpireAccess) {
          resolvedIsSpectator = true;
          resolvedIsUmpire = true;
        } else if (isAdmin || hasEditAccess) {
          resolvedIsSpectator = false;
          resolvedIsUmpire = false;
        } else {
          resolvedIsSpectator = true;
          resolvedIsUmpire = false;
        }

        setIsSpectator(resolvedIsSpectator);
        setIsUmpire(resolvedIsUmpire);
        
        // Always update spectatorCount for everyone
        if (data.spectatorCount !== undefined) {
          setSpectatorCount(data.spectatorCount);
        }

        // Only update state if it's a spectator OR it's the initial load for an editor
        // We also allow updates if we are not actively syncing to ensure multi-tab consistency
        if (resolvedIsSpectator || !initialLoadDone.current || !isSyncing) {
          const cloudName = data.name || data.tournamentName || '';
          setTournamentName(prev => {
            if (prev === cloudName) return prev;
            // Only set if we don't have a local name or if cloud name is not empty
            if (!prev || cloudName) return cloudName;
            return prev;
          });
          setTournamentType(prev => prev !== data.type ? (data.type || 'P100') : prev);
          setCategory(prev => prev !== data.category ? (data.category || 'Hommes') : prev);
          setNumTeams(prev => prev !== data.numTeams ? (data.numTeams || 16) : prev);
          setNumSeeds(prev => prev !== data.numSeeds ? (data.numSeeds || 4) : prev);
          
          setTeams(prev => {
            try {
              const newTeams = data.teams ? JSON.parse(data.teams) : [];
              return JSON.stringify(prev) !== JSON.stringify(newTeams) ? newTeams : prev;
            } catch {
              return prev;
            }
          });
          
          setMatches(prev => {
            try {
              const newMatches = data.matches ? JSON.parse(data.matches) : [];
              return JSON.stringify(prev) !== JSON.stringify(newMatches) ? newMatches : prev;
            } catch {
              return prev;
            }
          });
          
          setPoules(prev => {
            try {
              const newPoules = data.poules ? JSON.parse(data.poules) : [];
              return JSON.stringify(prev) !== JSON.stringify(newPoules) ? newPoules : prev;
            } catch {
              return prev;
            }
          });

          setIsStarted(prev => prev !== data.isStarted ? (data.isStarted || false) : prev);
          setConsolationFormat(prev => prev !== data.consolationFormat ? (data.consolationFormat || 'barrage') : prev);
          setRefereeName(prev => prev !== data.refereeName ? (data.refereeName || '') : prev);
          setShowLogo(prev => prev !== data.showLogo ? (data.showLogo === undefined ? true : data.showLogo) : prev);
          setLogoSize(prev => prev !== data.logoSize ? (data.logoSize || 80) : prev);
          setLogoShape(prev => prev !== data.logoShape ? (data.logoShape || 'original') : prev);
          setLogoFit(prev => prev !== data.logoFit ? (data.logoFit || 'contain') : prev);
          setCustomLogoUrl(prev => prev !== data.customLogoUrl ? (data.customLogoUrl || null) : prev);
          setCourtsConfig(prev => {
            try {
              const newCourts = data.courtsConfig ? JSON.parse(data.courtsConfig) : ['Piste 1', 'Piste 2'];
              return JSON.stringify(prev) !== JSON.stringify(newCourts) ? newCourts : prev;
            } catch {
              return prev;
            }
          });
          setManualExAequo(prev => {
            try {
              const newVal = data.manualExAequo ? JSON.parse(data.manualExAequo) : [];
              return JSON.stringify(prev) !== JSON.stringify(newVal) ? newVal : prev;
            } catch {
              return prev;
            }
          });
          setManualScheduleOrder(prev => {
            try {
              const newOrder = data.manualScheduleOrder ? JSON.parse(data.manualScheduleOrder) : null;
              return JSON.stringify(prev) !== JSON.stringify(newOrder) ? newOrder : prev;
            } catch {
              return prev;
            }
          });

          // Sync Walk-On Presentation
          if (data.walkOnMatchId !== undefined) {
            if (data.walkOnMatchId === null) {
              setShowWalkOnModal(false);
              setWalkOnMatch(null);
            } else {
              try {
                const currentMatches = data.matches ? JSON.parse(data.matches) : [];
                const m = currentMatches.find((m: any) => m.id === data.walkOnMatchId);
                if (m) {
                  setWalkOnMatch(m);
                  setShowWalkOnModal(true);
                } else {
                  setShowWalkOnModal(false);
                  setWalkOnMatch(null);
                }
              } catch (e) {
                console.error("Error parsing matches for walk-on sync", e);
              }
            }
          }
          
          initialLoadDone.current = true;
          setLoadedTournamentId(tournamentId);
        }
        setIsLoadingTournament(false);
      } else {
        setIsLoadingTournament(false);
      }
    }, (error) => {
      console.error("Error listening to tournament:", error);
      setIsLoadingTournament(false);
    });

    return () => unsubscribe();
  }, [tournamentId, currentUser?.uid]);

  const getMatchStageLabel = useCallback((match: Match) => {
    if (match.type === 'poule') return match.pouleId ? (poules.find(p => p.id === match.pouleId)?.name || 'Poule') : 'Poule';
    
    // Find which tree this match belongs to
    const treeMatches = matches.filter(m => m.treeName === (match.treeName || 'Tableau Principal'));
    if (!treeMatches.length) return match.classificationRank || 'Match';
    
    const maxRound = Math.max(...treeMatches.map(m => m.round), 0);
    const roundsLeft = maxRound - match.round;
    
    let roundName = '';
    if (roundsLeft === 0) roundName = 'Finale';
    else if (roundsLeft === 1) roundName = 'Demi-finale';
    else if (roundsLeft === 2) roundName = 'Quart de finale';
    else if (roundsLeft === 3) roundName = 'Huitième de finale';
    else roundName = `Tour ${match.round + 1}`;
    
    let label = match.treeName || (match.classificationRank?.includes('Barrages') ? '' : 'Tableau Principal');
    
    let classification = match.classificationRank || '';
    if (classification === 'Places 1-32' && bracketFormat === 'staggered_16' && teams.length === 16) {
      classification = 'Places 1-16';
    }

    if (classification && classification !== label) {
      if (!label) label = classification;
      else if (!label.includes(classification)) {
        label = `${label} (${classification})`;
      }
    }
    
    if (roundName && !label.toLowerCase().includes(roundName.toLowerCase())) {
      label = `${label} - ${roundName}`;
    }
    
    return label || 'Match';
  }, [matches, poules]);

  // Enforce spectator tab restriction
  useEffect(() => {
    if (isSpectator && (activeTab === 'config')) {
      setActiveTab('bracket');
    }
  }, [isSpectator, activeTab]);

  // Migrate existing poules tournaments without the final phase
  useEffect(() => {
    if (poules.length === 2 && matches.length > 0 && bracketFormat === 'poules') {
      if (!matches.some(m => m.id === 'sf-1')) {
        const sf1Id = 'sf-1';
        const sf2Id = 'sf-2';
        const f1Id = 'f-1';
        const pfId = 'pf-1';
        const newMatches = [
          ...matches,
          {
            id: sf1Id, round: 0, position: 0, type: 'main',
            treeId: 'tree-final', treeName: 'Phase Finale',
            startRank: 1, endRank: 4, isClassification: false,
            winnerTargetId: f1Id, winnerTargetSlot: 1,
            loserTargetId: pfId, loserTargetSlot: 1,
            sourcePouleA: 'poule-a', sourceRankA: 1,
            sourcePouleB: 'poule-b', sourceRankB: 2,
            isReal: true
          } as any,
          {
            id: sf2Id, round: 0, position: 1, type: 'main',
            treeId: 'tree-final', treeName: 'Phase Finale',
            startRank: 1, endRank: 4, isClassification: false,
            winnerTargetId: f1Id, winnerTargetSlot: 2,
            loserTargetId: pfId, loserTargetSlot: 2,
            sourcePouleA: 'poule-b', sourceRankA: 1,
            sourcePouleB: 'poule-a', sourceRankB: 2,
            isReal: true
          } as any,
          {
            id: f1Id, round: 1, position: 0, type: 'main',
            treeId: 'tree-final', treeName: 'Phase Finale',
            startRank: 1, endRank: 2, isClassification: false,
            isReal: true
          },
          {
            id: pfId, round: 1, position: 1, type: 'main',
            treeId: 'tree-final', treeName: 'Phase Finale',
            startRank: 3, endRank: 4, isClassification: true, classificationRank: 'Places 3-4',
            isReal: true
          }
        ];
        // Only safely update if we haven't already.
        // But since we checked !matches.some(m => m.id === 'sf-1'), this won't infinite loop.
        setMatches(newMatches as Match[]);
      }
    } else if (bracketFormat !== 'poules' && matches.some(m => ['sf-1', 'sf-2', 'f-1', 'pf-1'].includes(m.id) && m.treeName === 'Phase Finale')) {
      // Cleanup rogue matches that may have been injected by a bug
      setMatches(prev => prev.filter(m => !(['sf-1', 'sf-2', 'f-1', 'pf-1'].includes(m.id) && m.treeName === 'Phase Finale')));
    }
  }, [poules, matches, setMatches, bracketFormat]);

  // Save to Firestore when state changes (only for administrator/editor)
  useEffect(() => {
    if (!tournamentId || isSpectator) return;

    const saveToFirebase = async () => {
      // If we don't have an adminId yet, we can't save (wait for it to load)
      if (!tournamentAdminId) return;
      if (!initialLoadDone.current) return;
      // Do not save if we haven't rendered the loaded data yet.
      if (tournamentId !== loadedTournamentId) return;

      // SAFETY CHECK: Never save an empty teams/matches list if we are supposed to have data
      // This prevents ghost overwrites during tab switching or loading delays.
      if (initialLoadDone.current && teams.length === 0 && numTeams > 0) {
        console.warn("Safety trigger: Attempted to save empty teams while numTeams > 0. Save aborted.");
        return;
      }

      setIsSyncing(true);
      try {
        await setDoc(doc(db, 'tournaments', tournamentId), {
          name: tournamentName,
          tournamentName: tournamentName, // For back-compatibility
          type: tournamentType,
          category: category,
          numTeams: numTeams,
          numSeeds: numSeeds,
          teams: JSON.stringify(teams),
          matches: JSON.stringify(matches),
          poules: JSON.stringify(poules),
          isStarted: isStarted,
          consolationFormat: consolationFormat,
          refereeName: refereeName,
          showLogo: showLogo,
          logoSize: logoSize,
          logoShape: logoShape,
          logoFit: logoFit,
          customLogoUrl: customLogoUrl,
          courtsConfig: JSON.stringify(courtsConfig),
          manualExAequo: JSON.stringify(manualExAequo),
          manualScheduleOrder: manualScheduleOrder ? JSON.stringify(manualScheduleOrder) : null,
          adminId: tournamentAdminId,
          walkOnMatchId: walkOnMatch?.id || null,
          updatedAt: serverTimestamp()
        }, { merge: true });
      } catch (error) {
        console.error("Error saving to Firebase:", error);
      } finally {
        setIsSyncing(false);
      }
    };

    const timeoutId = setTimeout(saveToFirebase, 1000); // Debounce saves
    return () => clearTimeout(timeoutId);
  }, [tournamentName, tournamentType, category, numTeams, numSeeds, teams, matches, poules, isStarted, consolationFormat, manualScheduleOrder, tournamentId, loadedTournamentId, isSpectator, refereeName, showLogo, logoSize, logoShape, logoFit, customLogoUrl, tournamentAdminId, walkOnMatch]);

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      return result.user;
    } catch (error: any) {
      console.error("Error signing in:", error);
      if (error.code === 'auth/popup-blocked') {
        alert("La fenêtre de connexion a été bloquée par votre navigateur. Autorisez les pop-ups pour utiliser le Live Scoring.");
      } else {
        alert("Erreur lors de la connexion Google.");
      }
      return null;
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setTournamentId(null);
      setIsSpectator(false);
      setIsUmpire(false);
      // Clear URL
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  const createCloudTournament = async () => {
    setIsSyncing(true);
    try {
      let user = currentUser;
      if (!user) {
        user = await handleLogin() as any;
        if (!user) return; // Login failed or cancelled
      }
      
      // Generate a new ID or use existing
      const newId = tournamentId || Math.random().toString(36).substring(2, 15);
      
      await setDoc(doc(db, 'tournaments', newId), {
        name: tournamentName,
        tournamentName: tournamentName, // For back-compatibility
        type: tournamentType,
        category: category,
        numTeams: numTeams,
        numSeeds: numSeeds,
        teams: JSON.stringify(teams),
        matches: JSON.stringify(matches),
        poules: JSON.stringify(poules),
        isStarted: isStarted,
        consolationFormat: consolationFormat,
        refereeName: refereeName,
        showLogo: showLogo,
        logoSize: logoSize,
        logoShape: logoShape,
        logoFit: logoFit,
        customLogoUrl: customLogoUrl,
        courtsConfig: JSON.stringify(courtsConfig),
        manualExAequo: JSON.stringify(manualExAequo),
        adminId: user.uid,
        createdAt: serverTimestamp()
      });
      setTournamentId(newId);
      setLoadedTournamentId(newId);
      setTournamentAdminId(user.uid);
      initialLoadDone.current = true;
      setIsSpectator(false);
      setIsUmpire(false);
      setShowShareModal(true);
    } catch (error) {
      console.error("Error creating cloud tournament:", error);
      alert("Erreur lors de la création du tournoi en ligne.");
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomLogoUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveLogo = () => {
    setCustomLogoUrl(null);
  };

  const handleTeamPhotoUpload = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 120;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          const newTeams = [...teams];
          newTeams[index].photoUrl = dataUrl;
          setTeams(newTeams);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveTeamPhoto = (index: number) => {
    const newTeams = [...teams];
    delete newTeams[index].photoUrl;
    setTeams(newTeams);
  };

  // Save state to localStorage
  useEffect(() => {
    try {
      if (isSpectator) return; // Do not corrupt local storage if testing a spectator link!
      const state = { 
        numTeams, numSeeds, seedPlacement, tournamentType, category, tournamentName, refereeName, showLogo, logoSize, logoShape, logoFit, customLogoUrl, courtsConfig,
        teams, matches, poules, isStarted, activeTab, activeTheme, consolationFormat, bracketFormat, hasSelectedBye, 
        tournamentId,
        manualExAequo,
        manualScheduleOrder, autoStartTime, matchDuration
      };
      localStorage.setItem('padelTournamentState', JSON.stringify(state));
    } catch (e) {
      console.error("Failed to save state to localStorage", e);
    }
  }, [numTeams, numSeeds, seedPlacement, tournamentType, category, tournamentName, refereeName, showLogo, logoSize, logoShape, logoFit, customLogoUrl, courtsConfig, teams, matches, poules, isStarted, activeTab, activeTheme, consolationFormat, bracketFormat, hasSelectedBye, tournamentId, isSpectator, manualExAequo, manualScheduleOrder, autoStartTime, matchDuration]);

  // Initialize seedPlacement when numSeeds changes
  useEffect(() => {
    try {
      const bracketSize = getNextPowerOfTwo(numTeams);
      const maxPerHalf = Math.max(1, bracketSize / 4);
      
      setSeedPlacement(prev => {
        let newTop = prev.top.filter(s => s <= numSeeds);
        let newBottom = prev.bottom.filter(s => s <= numSeeds);
        
        newTop = Array.from(new Set(newTop));
        newBottom = Array.from(new Set(newBottom));
        
        const assigned = new Set([...newTop, ...newBottom]);
        
        const idealTop = [2, 7, 3, 6, 10, 15, 11, 14, 18, 23, 19, 22, 26, 31, 27, 30];
        const idealBottom = [1, 8, 4, 5, 9, 16, 12, 13, 17, 24, 20, 21, 25, 32, 28, 29];
        
        idealTop.forEach(seed => {
          if (seed <= numSeeds && !assigned.has(seed)) {
            if (newTop.length < maxPerHalf) {
              newTop.push(seed);
              assigned.add(seed);
            } else if (newBottom.length < maxPerHalf) {
              newBottom.push(seed);
              assigned.add(seed);
            }
          }
        });
        
        idealBottom.forEach(seed => {
          if (seed <= numSeeds && !assigned.has(seed)) {
            if (newBottom.length < maxPerHalf) {
              newBottom.push(seed);
              assigned.add(seed);
            } else if (newTop.length < maxPerHalf) {
              newTop.push(seed);
              assigned.add(seed);
            }
          }
        });
        
        for (let i = 1; i <= numSeeds; i++) {
          if (!assigned.has(i)) {
            const goesToTop = (i % 4 === 2 || i % 4 === 3);
            if (goesToTop) {
              if (newTop.length < maxPerHalf) newTop.push(i);
              else newBottom.push(i);
            } else {
              if (newBottom.length < maxPerHalf) newBottom.push(i);
              else newTop.push(i);
            }
            assigned.add(i);
          }
        }

        // Sort to enforce the ideal order
      newTop.sort((a, b) => {
        const idxA = idealTop.indexOf(a);
        const idxB = idealTop.indexOf(b);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return a - b;
      });

      newBottom.sort((a, b) => {
        const idxA = idealBottom.indexOf(a);
        const idxB = idealBottom.indexOf(b);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return a - b;
      });

      return { top: newTop, bottom: newBottom };
    });
    } catch (e) {
      console.error("Error initializing seed placement:", e);
    }
  }, [numSeeds, numTeams]);

  // Apply Theme
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('theme-blue-master', 'theme-terre-battue', 'theme-midnight-padel', 'dark');

    root.classList.add(`theme-${activeTheme}`);
    if (activeTheme === 'midnight-padel') {
      root.classList.add('dark');
    }
  }, [activeTheme]);

  // Check for 5-team barrage BYE selection
  useEffect(() => {
    if (isStarted && consolationFormat === 'barrage' && !hasSelectedBye) {
      const r0MainMatches = matches.filter(m => m.round === 0 && m.type === 'main');
      const realR0Matches = r0MainMatches.filter(m => m.team1Id && m.team2Id);
      
      if (realR0Matches.length === 5) {
        const allFinished = realR0Matches.every(m => m.winnerId || m.score === 'Double Forfait' || m.score === 'Ex-æquo / Non-joué' || m.score === 'Déplacé');
        if (allFinished && !byeSelectionState.isOpen) {
          const losers = realR0Matches.map(m => m.winnerId === m.team1Id ? m.team2Id : m.team1Id).filter(Boolean) as string[];
          const loserTeams = losers.map(id => teams.find(t => t.id === id)).filter(Boolean) as Team[];
          setByeSelectionState({ isOpen: true, losers: loserTeams });
        }
      }
    }
  }, [matches, isStarted, consolationFormat, hasSelectedBye, byeSelectionState.isOpen, teams]);

  // Auto-select winner for poule matches based on score
  useEffect(() => {
    if (scoreModalMatch && scoreModalMatch.type === 'poule') {
      const s1 = parseInt(team1ScoreInput);
      const s2 = parseInt(team2ScoreInput);
      if (!isNaN(s1) && !isNaN(s2)) {
        if (s1 > s2) {
          setWinnerInput(scoreModalMatch.team1Id || null);
        } else if (s2 > s1) {
          setWinnerInput(scoreModalMatch.team2Id || null);
        }
      }
    }
  }, [team1ScoreInput, team2ScoreInput, scoreModalMatch]);

  const triggerConfetti = () => {
    const duration = 3 * 1000;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 100 };
    const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;
    const interval: any = setInterval(function() {
      const timeLeft = animationEnd - Date.now();
      if (timeLeft <= 0) return clearInterval(interval);
      const particleCount = 50 * (timeLeft / duration);
      confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } }));
      confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } }));
    }, 250);
  };

  const getTeamProfile = (team: Team, stats: any) => {
    if (sharedProfiles && sharedProfiles[team.id]) {
      return {
        nickname: sharedProfiles[team.id].nickname,
        badge: sharedProfiles[team.id].badge,
        description: sharedProfiles[team.id].description,
        badgeBg: "bg-amber-100 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800",
        textColors: "text-amber-700 dark:text-amber-400"
      };
    }
    return generateDeterministicProfile(team, matches, stats);
  };

  const triggerAiProfileGeneration = async (team: Team, stats: any) => {
    setIsGeneratingProfile(true);
    try {
      // Compile a quick match summary
      const teamMatches = matches.filter(m => 
        m.matchStatus === 'finished' && 
        (m.team1Id === team.id || m.team2Id === team.id)
      );
      const matchesSummary = teamMatches.map(m => {
        const isTeam1 = m.team1Id === team.id;
        const opponentId = isTeam1 ? m.team2Id : m.team1Id;
        const opponent = teams.find(t => t.id === opponentId)?.name || 'Adversaire';
        const winStatus = m.winnerId === team.id ? 'Victoire' : 'Défaite';
        return `${winStatus} face à ${opponent} avec le score ${m.score}`;
      }).join(', ') || 'Aucun match complet pour le moment.';

      const response = await fetch('/api/team-profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          teamName: team.name,
          player1: team.player1,
          player2: team.player2,
          stats,
          matchesSummary
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Erreur inconnue de génération');
      }

      const profileData = await response.json();
      if (!profileData.nickname || !profileData.description) {
        throw new Error("L'IA n'a pas renvoyé de données structurées valides.");
      }

      // Save!
      if (tournamentId) {
        await setDoc(doc(db, 'tournaments', tournamentId, 'profiles', team.id), {
          nickname: profileData.nickname,
          badge: profileData.badge || '⭐️',
          description: profileData.description
        });
      } else {
        const nextLocal = { ...sharedProfiles, [team.id]: {
          nickname: profileData.nickname,
          badge: profileData.badge || '⭐️',
          description: profileData.description
        }};
        setSharedProfiles(nextLocal);
        localStorage.setItem('padel_local_profiles', JSON.stringify(nextLocal));
      }

      triggerConfetti();
    } catch (err: any) {
      console.error("AI Profile Generation Error:", err);
      alert("Erreur lors de la génération IA: " + err.message);
    } finally {
      setIsGeneratingProfile(false);
    }
  };

  const generateGazette = async () => {
    setIsGeneratingGazette(true);
    try {
      const resultsSummary = matches
        .filter(m => m.winnerId || m.score)
        .map(m => {
          const t1 = teams.find(t => t.id === m.team1Id)?.name || 'Équipe 1';
          const t2 = teams.find(t => t.id === m.team2Id)?.name || 'Équipe 2';
          const winner = m.winnerId ? teams.find(t => t.id === m.winnerId)?.name : 'Aucun';
          return `${t1} vs ${t2} | Score: ${m.score || 'Non renseigné'} | Vainqueur: ${winner} | Type: ${getMatchStageLabel(m)}`;
        }).join('\n');

      const response = await fetch('/api/gazette', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          tournamentName: tournamentName || 'Tournoi Sans Nom',
          tournamentType: tournamentType,
          results: resultsSummary || 'Aucun match joué pour le moment.'
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Erreur lors de la génération');
      if (!data.article) throw new Error('Aucun article n\'a été généré.');
      setGazetteArticle(data.article);
    } catch (error) {
      console.error(error);
      alert(error instanceof Error ? `Erreur : ${error.message}` : "Erreur lors de la génération de la gazette.");
    } finally {
      setIsGeneratingGazette(false);
    }
  };

  const exportToImage = async (elementId: string, filename: string) => {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    setIsExporting(true);
    try {
      // Calculate full theoretical width necessary
      const scrollWidth = Math.max(1200, element.scrollWidth + 60);

      // Create a clone of the element to avoid modifying the actual DOM layout for the user
      const clone = element.cloneNode(true) as HTMLElement;
      
      // Temporarily append the clone to the body to render it
      // Instead of putting it -9999px offscreen (which causes blank white images due to browser optimization),
      // we place it behind the main content.
      clone.style.position = 'absolute';
      clone.style.left = '0px';
      clone.style.top = '0px';
      clone.style.zIndex = '-9999';
      clone.style.opacity = '1';
      clone.style.backgroundColor = activeTheme === 'midnight-padel' ? '#0f172a' : '#ffffff';
      
      // Remove any horizontal overflow hiding so the clone expands fully
      const scrollPanels = [clone, ...Array.from(clone.querySelectorAll('.overflow-x-auto'))];
      scrollPanels.forEach((el) => {
        if (el.classList && el.classList.contains('overflow-x-auto')) {
          (el as HTMLElement).style.overflow = 'visible';
          (el as HTMLElement).style.width = 'max-content';
        }
      });

      // Force width to ensure it captures all columns
      clone.style.width = scrollWidth + 'px'; 
      // Ensure all styles are computed
      clone.style.display = 'block';
      document.body.appendChild(clone);

      // We use a timeout to ensure the browser has rendered the clone
      await new Promise(resolve => setTimeout(resolve, 300));

      let dataUrl;
      
      try {
        // Try html-to-image first
        dataUrl = await toPng(clone, {
          pixelRatio: 2,
          backgroundColor: activeTheme === 'midnight-padel' ? '#0f172a' : '#ffffff',
          width: scrollWidth, // Use dynamic width instead of fixed
          style: {
            transform: 'scale(1)',
            transformOrigin: 'top left',
            margin: '0',
            padding: '20px'
          },
          cacheBust: true,
          skipFonts: false
        });
      } catch (e) {
        console.warn("html-to-image failed", e);
        throw e;
      }
      
      // Remove the clone
      document.body.removeChild(clone);
      
      if (!dataUrl || dataUrl === 'data:,') {
        throw new Error("L'image générée est vide");
      }
      
      console.log("Image generated, data URL length:", dataUrl.length);
      setExportedImage(dataUrl);
    } catch (err) {
      console.error("Failed to export image", err);
      alert("Erreur lors de l'exportation de l'image. Assurez-vous que tous les éléments sont bien chargés.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleMatchMoveGantt = (matchId: string, newTime: string, newCourt: string) => {
    if (isSpectator) return;
    setMatches(prev => {
      const existingMatch = prev.find(m => m.time === newTime && m.court === newCourt && m.isReal && m.score !== 'BYE' && m.score !== 'Déplacé');
      return prev.map(m => {
        if (m.id === matchId) {
          return { ...m, time: newTime, court: newCourt };
        }
        if (existingMatch && m.id === existingMatch.id) {
          const draggedMatch = prev.find(dm => dm.id === matchId);
          return { ...m, time: draggedMatch?.time, court: draggedMatch?.court };
        }
        return m;
      });
    });
  };

  const handleMatchClick = (match: Match) => {
    if (isSpectator && !isUmpire) return;
    if (!match.isReal) return;
    setScoreModalMatch(match);
    
    if (match.liveScore && typeof match.liveScore === 'object' && 'team1' in match.liveScore) {
      setLiveScoreState(match.liveScore);
      setScoreMode('live');
    } else {
      setScoreMode('manual');
      setLiveScoreState({
        team1: { sets: 0, games: 0, points: '0' },
        team2: { sets: 0, games: 0, points: '0' }
      });
    }

    if (match.type === 'poule') {
      const scoreStr = match.score && match.score !== 'BYE' ? match.score.toString() : "-";
      const [s1, s2] = scoreStr.split('-');
      setTeam1ScoreInput(s1 || "");
      setTeam2ScoreInput(s2 || "");
      setScoreInput("");
    } else {
      setScoreInput(match.score && match.score !== 'BYE' ? match.score.toString() : "");
      setTeam1ScoreInput("");
      setTeam2ScoreInput("");
    }
    setWinnerInput(match.winnerId || null);
    setTimeInput(match.time || "");
    setCourtInput(match.court || "");
    setMatchStatusInput(match.matchStatus || 'waiting');
  };

  const isScoreValid = useMemo(() => {
    if (!scoreModalMatch) return true;
    
    // If in live mode, validation is different
    if (scoreMode === 'live') {
      // For live mode, we can always save if we have a winner or if it's a bracket match
      if (scoreModalMatch.type !== 'poule') return true;
      // For poule, we need a winner if we are finishing
      return !!winnerInput;
    }

    if (scoreModalMatch.type !== 'poule') {
      // For bracket matches, we allow saving without a winner (e.g. to reset or just set time/court)
      // Even if a score is present, we allow it.
      return true;
    }
    // For poule matches, allow empty (reset) state
    if (team1ScoreInput === "" && team2ScoreInput === "" && winnerInput === null) return true;
    
    // Otherwise, scores are mandatory for poule matches
    if (team1ScoreInput === "" || team2ScoreInput === "") return false;
    const s1 = parseInt(team1ScoreInput);
    const s2 = parseInt(team2ScoreInput);
    if (isNaN(s1) || isNaN(s2)) return false;
    if (s1 > s2 && winnerInput !== scoreModalMatch.team1Id) return false;
    if (s2 > s1 && winnerInput !== scoreModalMatch.team2Id) return false;
    if (s1 === s2 && winnerInput) return false;
    return true;
  }, [scoreModalMatch, team1ScoreInput, team2ScoreInput, winnerInput, scoreMode]);

  const POINTS = ['0', '15', '30', '40', 'A'];
  const adjustPoint = (team: 'team1' | 'team2', delta: 1 | -1) => {
    setLiveScoreState(prev => {
      const currentPoints = prev[team].points;
      const currentIdx = POINTS.indexOf(currentPoints);
      let newIdx = currentIdx + delta;

      // Cycle logic
      if (newIdx < 0) newIdx = POINTS.length - 1; 
      else if (newIdx >= POINTS.length) newIdx = 0; 

      return { ...prev, [team]: { ...prev[team], points: POINTS[newIdx] } };
    });
  };

  const setPoint = (team: 'team1' | 'team2', point: string) => {
    setLiveScoreState(prev => {
      const newState = {
        ...prev,
        [team]: { ...prev[team], points: point }
      };
      if (scoreModalMatch) {
        updateLiveScore(scoreModalMatch.id, newState);
      }
      return newState;
    });
  };
  const adjustGame = (team: 'team1' | 'team2', delta: 1 | -1) => {
    setLiveScoreState(prev => {
      const newState = {
        ...prev,
        [team]: { ...prev[team], games: Math.max(0, prev[team].games + delta) }
      };
      if (scoreModalMatch) {
        updateLiveScore(scoreModalMatch.id, newState);
      }
      return newState;
    });
  };
  const adjustSet = (team: 'team1' | 'team2', delta: 1 | -1) => {
    setLiveScoreState(prev => {
      const newState = {
        ...prev,
        [team]: { ...prev[team], sets: Math.max(0, prev[team].sets + delta) }
      };
      if (scoreModalMatch) {
        updateLiveScore(scoreModalMatch.id, newState);
      }
      return newState;
    });
  };

  const submitScore = (isFinished: boolean = true) => {
    if (scoreModalMatch) {
      if (isFinished && !isScoreValid) return;

      let finalScore = "";
      if (scoreMode === 'live') {
        const t1 = liveScoreState.team1;
        const t2 = liveScoreState.team2;
        finalScore = `${t1.sets}-${t2.sets} ${t1.games}-${t2.games} ${t1.points}-${t2.points}`;
      } else {
        finalScore = scoreModalMatch.type === 'poule' 
          ? (team1ScoreInput !== "" && team2ScoreInput !== "" ? `${team1ScoreInput}-${team2ScoreInput}` : "")
          : scoreInput;
      }
      
      const finalWinner = isFinished ? winnerInput : null;
      const finalStatus = finalWinner ? 'finished' : matchStatusInput;
      
      updateMatchResult(scoreModalMatch.id, finalWinner, finalScore, timeInput, courtInput, finalStatus);
      
      if (finalWinner) {
        const isStag = bracketFormat === 'staggered_16' && teams.length === 16;
        const bSize = isStag ? 32 : getNextPowerOfTwo(teams.length);
        const isFinal = scoreModalMatch.round === Math.log2(bSize) - 1 && scoreModalMatch.type === 'main';
        if (isFinal) {
          triggerConfetti();
        }
      }
      
      if (isFinished) {
        setScoreModalMatch(null);
      }
    }
  };

  const totalMatchesToPlay = useMemo(() => {
    const validNumTeams = isNaN(numTeams) ? 0 : Math.max(0, numTeams);
    if (validNumTeams < 2) return 0;
    const dummyTeams = Array.from({ length: validNumTeams }, (_, i) => ({ 
      id: `d${i}`, name: `D${i}`, player1: '', player2: '' 
    }));
    const { matches: bracketMatches } = generateBracket(dummyTeams, 0, consolationFormat, seedPlacement, bracketFormat);
    return bracketMatches.filter(m => m.isReal !== false).length;
  }, [numTeams, consolationFormat, seedPlacement, bracketFormat]);

  const moveSeed = (half: 'top' | 'bottom', index: number, direction: 'up' | 'down') => {
    setSeedPlacement(prev => {
      const newHalf = [...prev[half]];
      if (direction === 'up' && index > 0) {
        [newHalf[index - 1], newHalf[index]] = [newHalf[index], newHalf[index - 1]];
      } else if (direction === 'down' && index < newHalf.length - 1) {
        [newHalf[index + 1], newHalf[index]] = [newHalf[index], newHalf[index + 1]];
      }
      return { ...prev, [half]: newHalf };
    });
  };

  const switchHalf = (fromHalf: 'top' | 'bottom', index: number) => {
    const toHalf = fromHalf === 'top' ? 'bottom' : 'top';
    
    setSeedPlacement(prev => {
      const newFrom = [...prev[fromHalf]];
      const newTo = [...prev[toHalf]];
      
      const removed = newFrom.splice(index, 1);
      if (removed.length === 0) return prev;
      
      const seed = removed[0];
      newTo.push(seed);
      return { ...prev, [fromHalf]: newFrom, [toHalf]: newTo };
    });
  };

  const swapSeeds = (half: 'top' | 'bottom', index: number) => {
    const otherHalf = half === 'top' ? 'bottom' : 'top';
    
    setSeedPlacement(prev => {
      const newHalf = [...prev[half]];
      const newOtherHalf = [...prev[otherHalf]];
      
      if (index < newHalf.length && index < newOtherHalf.length) {
        const temp = newHalf[index];
        newHalf[index] = newOtherHalf[index];
        newOtherHalf[index] = temp;
      }
      return { ...prev, [half]: newHalf, [otherHalf]: newOtherHalf };
    });
  };

  const handleGenerateTeams = () => {
    if (teams.length > 0) {
      if (!window.confirm("Êtes-vous sûr de vouloir générer une nouvelle liste ? Cela effacera toutes les équipes existantes.")) {
        return;
      }
    }
    const validNumTeams = isNaN(numTeams) ? 0 : Math.max(0, numTeams);
    const newTeams: Team[] = Array.from({ length: validNumTeams }, (_, i) => ({
      id: `team-${i}`,
      name: `Joueur ${i * 2 + 1} / Joueur ${i * 2 + 2}`,
      player1: `Joueur ${i * 2 + 1}`,
      player2: `Joueur ${i * 2 + 2}`,
      seed: i < numSeeds ? i + 1 : undefined,
    }));
    setTeams(newTeams);
  };

  const startTournament = () => {
    // Basic validation
    if (!tournamentName.trim()) {
      alert("Veuillez donner un nom à votre tournoi.");
      return;
    }
    
    if (!tournamentType) {
      alert("Veuillez sélectionner un type de tournoi (ex: P100).");
      return;
    }

    if (teams.length < 3) {
      alert("Il faut au moins 3 équipes pour générer le tableau.");
      return;
    }

    try {
      setSpectatorCount(0);
      const { matches: generatedMatches, poules: generatedPoules } = generateBracket(teams, numSeeds, consolationFormat, seedPlacement, bracketFormat);
      
      if (!generatedMatches || generatedMatches.length === 0) {
        throw new Error("La génération du tableau a échoué.");
      }

      setMatches(generatedMatches);
      setPoules(generatedPoules);
      setIsStarted(true);
      setActiveTab('bracket');
      triggerConfetti();
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (tournamentId && !isSpectator) {
        setDoc(doc(db, 'tournaments', tournamentId), {
          name: tournamentName,
          tournamentName: tournamentName,
          type: tournamentType,
          category: category,
          numTeams: numTeams,
          numSeeds: numSeeds,
          teams: JSON.stringify(teams),
          matches: JSON.stringify(generatedMatches),
          poules: JSON.stringify(generatedPoules),
          isStarted: true,
          consolationFormat: consolationFormat,
          refereeName: refereeName,
          showLogo: showLogo,
          logoSize: logoSize,
          logoShape: logoShape,
          logoFit: logoFit,
          customLogoUrl: customLogoUrl,
          courtsConfig: JSON.stringify(courtsConfig),
          manualExAequo: JSON.stringify(manualExAequo),
          adminId: tournamentAdminId,
          updatedAt: serverTimestamp()
        }, { merge: true }).catch(console.error);
      }
    } catch (error) {
      console.error("Error starting tournament:", error);
      alert("Une erreur est survenue lors de la création du tableau. Vérifiez vos paramètres d'équipes.");
    }
  };

  const handleSelectBye = (selectedTeamId: string) => {
    let newMatches = [...matches];
    let newPoules = [...poules];
    const r0MainMatches = newMatches.filter(m => m.round === 0 && m.type === 'main');
    const realR0Matches = r0MainMatches.filter(m => m.team1Id && m.team2Id);
    
    const selectedMatchIdx = realR0Matches.findIndex(m => (m.winnerId === m.team1Id ? m.team2Id : m.team1Id) === selectedTeamId);
    const pouleMatchIdx = realR0Matches.findIndex(m => m.loserTargetPouleId);
    
    if (selectedMatchIdx !== -1 && pouleMatchIdx !== -1 && selectedMatchIdx !== pouleMatchIdx) {
      const m1 = realR0Matches[selectedMatchIdx];
      const m2 = realR0Matches[pouleMatchIdx];
      
      const loser1 = m1.winnerId === m1.team1Id ? m1.team2Id : m1.team1Id;
      const loser2 = m2.winnerId === m2.team1Id ? m2.team2Id : m2.team1Id;
      
      // Clear current assignments in targets
      if (m1.loserTargetId) {
        const nm = newMatches.find(x => x.id === m1.loserTargetId);
        if (nm) { if (nm.team1Id === loser1) nm.team1Id = undefined; else if (nm.team2Id === loser1) nm.team2Id = undefined; }
      }
      if (m2.loserTargetPouleId) {
        const p = newPoules.find(x => x.id === m2.loserTargetPouleId);
        if (p) { p.teamIds = p.teamIds.filter(id => id !== loser2); }
      }
      
      // Swap targets
      const tempTargetId = m1.loserTargetId;
      const tempTargetSlot = m1.loserTargetSlot;
      const tempTargetPouleId = m1.loserTargetPouleId;
      
      m1.loserTargetId = m2.loserTargetId;
      m1.loserTargetSlot = m2.loserTargetSlot;
      m1.loserTargetPouleId = m2.loserTargetPouleId;
      
      m2.loserTargetId = tempTargetId;
      m2.loserTargetSlot = tempTargetSlot;
      m2.loserTargetPouleId = tempTargetPouleId;
      
      // Apply new targets
      if (m1.loserTargetPouleId) {
        const p = newPoules.find(x => x.id === m1.loserTargetPouleId);
        if (p && loser1) { p.teamIds.push(loser1); }
      }
      if (m2.loserTargetId) {
        const nm = newMatches.find(x => x.id === m2.loserTargetId);
        if (nm && loser2) { 
          if (m2.loserTargetSlot === 1) nm.team1Id = loser2; else nm.team2Id = loser2; 
          nm.winnerId = undefined;
          nm.score = undefined;
        }
      }
      
      // Recompute poule matches
      newPoules.forEach(p => {
        const pouleMatches = newMatches.filter(m => m.pouleId === p.id).sort((a, b) => a.position - b.position);
        const n = p.endRank - p.startRank + 1;
        let pairings: [number, number][] = [];
        for (let i = 0; i < n; i++) {
          for (let j = i + 1; j < n; j++) {
            pairings.push([i, j]);
          }
        }

        pairings.forEach(([i, j], idx) => {
          if (pouleMatches[idx]) {
            pouleMatches[idx].team1Id = p.teamIds[i];
            pouleMatches[idx].team2Id = p.teamIds[j];
            if (p.id === m1.loserTargetPouleId) {
              pouleMatches[idx].winnerId = undefined;
              pouleMatches[idx].score = undefined;
            }
          }
        });
      });
      
      setMatches(newMatches);
      setPoules(newPoules);
    }
    
    setHasSelectedBye(true);
    setByeSelectionState({ isOpen: false, losers: [] });
  };

  const updateLiveScore = (matchId: string, liveScore: LiveScore | undefined) => {
    setMatches(prev => {
      const newMatches = prev.map(m => m.id === matchId ? { ...m, liveScore, isLive: !!liveScore } : m);
      if (tournamentId && isSpectator && isUmpire) {
        setDoc(doc(db, 'tournaments', tournamentId), {
          matches: JSON.stringify(newMatches),
          updatedAt: serverTimestamp()
        }, { merge: true }).catch(e => console.error("Error saving live score to Firestore:", e));
      }
      return newMatches;
    });
  };

  const updateMatchResult = (matchId: string, winnerId: string | null, score: string, time?: string, court?: string, matchStatus?: 'waiting' | 'called' | 'warming_up' | 'in_progress' | 'finished') => {
    let newMatches = matches.map(m => ({ ...m }));
    const matchIdx = newMatches.findIndex(m => m.id === matchId);
    if (matchIdx === -1) return;

    const currentMatch = newMatches[matchIdx];
    const oldWinnerId = currentMatch.winnerId;

    let newMatchStatus: 'waiting' | 'called' | 'warming_up' | 'in_progress' | 'finished' = currentMatch.matchStatus || 'waiting';
    if (winnerId && score !== 'Double Forfait') {
      newMatchStatus = 'finished';
    } else if (matchStatus !== undefined) {
      newMatchStatus = matchStatus;
    } else if (!winnerId && currentMatch.matchStatus === 'finished') {
      // If winner is cleared and it was finished, go back to waiting
      newMatchStatus = 'waiting';
    }
    
    // Quick apply time, court, matchStatus and livescore clearance
    if (time !== undefined) newMatches[matchIdx].time = time;
    if (court !== undefined) newMatches[matchIdx].court = court;
    newMatches[matchIdx].matchStatus = newMatchStatus;
    newMatches[matchIdx].liveScore = undefined;
    newMatches[matchIdx].isLive = false;

    // Function to clear downstream matches if winner/loser changes
    const clearDownstream = (m: Match) => {
      // Clear winner's path
      if (m.winnerTargetId) {
        const nextIdx = newMatches.findIndex(nm => nm.id === m.winnerTargetId);
        if (nextIdx !== -1) {
          const nextMatch = newMatches[nextIdx];
          if (m.winnerTargetSlot === 1) nextMatch.team1Id = undefined;
          else nextMatch.team2Id = undefined;
          nextMatch.winnerId = undefined;
          nextMatch.score = undefined;
          clearDownstream(nextMatch);
        }
      }

      // Clear loser's path
      if (m.loserTargetId) {
        const nextIdx = newMatches.findIndex(nm => nm.id === m.loserTargetId);
        if (nextIdx !== -1) {
          const nextMatch = newMatches[nextIdx];
          if (m.loserTargetSlot === 1) nextMatch.team1Id = undefined;
          else nextMatch.team2Id = undefined;
          nextMatch.winnerId = undefined;
          nextMatch.score = undefined;
          clearDownstream(nextMatch);
        }
      }
    };

    const handleDoubleForfait = (matchIdx: number, newMatches: Match[], isExAequo: boolean = false) => {
      const match = newMatches[matchIdx];
      match.winnerId = undefined;
      match.score = isExAequo ? 'Ex-æquo / Non-joué' : 'Double Forfait';
      clearDownstream(match);
    };

    const wasDoubleForfait = currentMatch.score === 'Double Forfait' || currentMatch.score === 'Ex-æquo / Non-joué';
    const isDoubleForfait = score === 'Double Forfait';
    const isExAequoScore = score === 'Ex-æquo / Non-joué';

    if (isDoubleForfait || isExAequoScore) {
      handleDoubleForfait(matchIdx, newMatches, isExAequoScore);
      if (time !== undefined) newMatches[matchIdx].time = time;
      if (court !== undefined) newMatches[matchIdx].court = court;
      
      // Check for collapse
      const m = newMatches[matchIdx];
      if (m.winnerTargetId && m.loserTargetId) {
        const sibling = newMatches.find(sm => sm.winnerTargetId === m.winnerTargetId && sm.id !== m.id);
        if (sibling && !sibling.winnerId && sibling.score !== 'Double Forfait' && sibling.score !== 'Ex-æquo / Non-joué' && sibling.score !== 'Déplacé' && sibling.score !== 'BYE') {
          const nextWinnerMatch = newMatches.find(nm => nm.id === m.winnerTargetId);
          const nextLoserMatch = newMatches.find(nm => nm.id === m.loserTargetId);
          
          if (nextWinnerMatch && nextLoserMatch) {
            // Clear downstream just in case
            clearDownstream(sibling);
            clearDownstream(m);
            
            // Move sibling's teams to nextWinnerMatch
            nextWinnerMatch.team1Id = sibling.team1Id;
            nextWinnerMatch.team2Id = sibling.team2Id;
            nextWinnerMatch.isCollapsed = true;
            sibling.score = 'Déplacé';
            
            // Move m's teams to nextLoserMatch
            nextLoserMatch.team1Id = m.team1Id;
            nextLoserMatch.team2Id = m.team2Id;
            nextLoserMatch.isCollapsed = true;
          }
        }
      }
    } else {
      if (wasDoubleForfait) {
        // Cancel Double Forfait
        newMatches[matchIdx].score = score || undefined;
        newMatches[matchIdx].winnerId = winnerId || undefined;
        if (time !== undefined) newMatches[matchIdx].time = time;
        if (court !== undefined) newMatches[matchIdx].court = court;
        
        clearDownstream(currentMatch);
        
        // Check if we need to uncollapse
        const m = newMatches[matchIdx];
        if (m.winnerTargetId && m.loserTargetId) {
          const sibling = newMatches.find(sm => sm.winnerTargetId === m.winnerTargetId && sm.id !== m.id);
          if (sibling && sibling.score === 'Déplacé') {
            const nextWinnerMatch = newMatches.find(nm => nm.id === m.winnerTargetId);
            const nextLoserMatch = newMatches.find(nm => nm.id === m.loserTargetId);
            
            if (nextWinnerMatch && nextLoserMatch) {
              // Undo sibling's move
              nextWinnerMatch.team1Id = undefined;
              nextWinnerMatch.team2Id = undefined;
              nextWinnerMatch.winnerId = undefined;
              nextWinnerMatch.score = undefined;
              nextWinnerMatch.isCollapsed = false;
              sibling.score = undefined;
              
              // Undo m's move
              nextLoserMatch.team1Id = undefined;
              nextLoserMatch.team2Id = undefined;
              nextLoserMatch.winnerId = undefined;
              nextLoserMatch.score = undefined;
              nextLoserMatch.isCollapsed = false;
              
              // Clear downstream for nextWinnerMatch and nextLoserMatch
              clearDownstream(nextWinnerMatch);
              clearDownstream(nextLoserMatch);
            }
          }
        }
        
        // If we cancelled the Double Forfait but didn't set a winner, we need to clear the BYE from the downstream match
        if (!winnerId) {
          if (currentMatch.winnerTargetId) {
            const nextMatchIdx = newMatches.findIndex(m => m.id === currentMatch.winnerTargetId);
            if (nextMatchIdx !== -1) {
              const nextMatch = newMatches[nextMatchIdx];
              // If the next match was a BYE because of this Double Forfait, clear its winner and downstream
              if (nextMatch.score === 'BYE') {
                nextMatch.winnerId = undefined;
                nextMatch.score = undefined;
                clearDownstream(nextMatch);
              }
            }
          }
          if (currentMatch.loserTargetId) {
            const nextMatchIdx = newMatches.findIndex(m => m.id === currentMatch.loserTargetId);
            if (nextMatchIdx !== -1) {
              const nextMatch = newMatches[nextMatchIdx];
              // If the next match was a BYE because of this Double Forfait, clear its winner and downstream
              if (nextMatch.score === 'BYE') {
                nextMatch.winnerId = undefined;
                nextMatch.score = undefined;
                clearDownstream(nextMatch);
              }
            }
          }
        }
      } else {
        // Normal update or manual override of BYE/Déplacé
        if (currentMatch.score === 'Déplacé' || currentMatch.score === 'BYE') {
          newMatches[matchIdx].score = score || undefined;
          newMatches[matchIdx].winnerId = winnerId || undefined;
          if (time !== undefined) newMatches[matchIdx].time = time;
          if (court !== undefined) newMatches[matchIdx].court = court;
          
          // If it was Déplacé, we need to un-collapse the next round
          const m = newMatches[matchIdx];
          const nextWinnerMatch = newMatches.find(nm => nm.id === m.winnerTargetId);
          if (nextWinnerMatch && nextWinnerMatch.isCollapsed) {
            nextWinnerMatch.isCollapsed = false;
            nextWinnerMatch.team1Id = undefined;
            nextWinnerMatch.team2Id = undefined;
            nextWinnerMatch.winnerId = undefined;
            nextWinnerMatch.score = undefined;
            clearDownstream(nextWinnerMatch);
          }
          const nextLoserMatch = newMatches.find(nm => nm.id === m.loserTargetId);
          if (nextLoserMatch && nextLoserMatch.isCollapsed) {
            nextLoserMatch.isCollapsed = false;
            nextLoserMatch.team1Id = undefined;
            nextLoserMatch.team2Id = undefined;
            nextLoserMatch.winnerId = undefined;
            nextLoserMatch.score = undefined;
            clearDownstream(nextLoserMatch);
          }
        }

        if (winnerId === null) {
          // Clear the winner
          newMatches[matchIdx].winnerId = undefined;
          newMatches[matchIdx].score = score || undefined;
          if (time !== undefined) newMatches[matchIdx].time = time;
          if (court !== undefined) newMatches[matchIdx].court = court;
          if (oldWinnerId) {
            clearDownstream(currentMatch);
          }
        } else {
          // Update current match
          newMatches[matchIdx].winnerId = winnerId;
          newMatches[matchIdx].score = score;
          if (time !== undefined) newMatches[matchIdx].time = time;
          if (court !== undefined) newMatches[matchIdx].court = court;
          if (oldWinnerId && oldWinnerId !== winnerId) {
            clearDownstream(currentMatch);
          }
        }
      }

      const loserId = winnerId === currentMatch.team1Id ? currentMatch.team2Id : currentMatch.team1Id;

      // Propagate winner to next match
      if (winnerId && currentMatch.winnerTargetId) {
        const nextMatchIdx = newMatches.findIndex(m => m.id === currentMatch.winnerTargetId);
        if (nextMatchIdx !== -1) {
          if (currentMatch.winnerTargetSlot === 1) newMatches[nextMatchIdx].team1Id = winnerId;
          else newMatches[nextMatchIdx].team2Id = winnerId;
        }
      }

      // Propagate loser to next match
      if (winnerId && currentMatch.loserTargetId && loserId) {
        const nextMatchIdx = newMatches.findIndex(m => m.id === currentMatch.loserTargetId);
        if (nextMatchIdx !== -1) {
          if (currentMatch.loserTargetSlot === 1) newMatches[nextMatchIdx].team1Id = loserId;
          else newMatches[nextMatchIdx].team2Id = loserId;
        }
      }
    }

    // Re-run BYE propagation for downstream matches
    const propagateResultLocal = (matchId: string, winId?: string, isBye: boolean = false) => {
      const match = newMatches.find(m => m.id === matchId);
      if (!match) return;

      if (winId) {
        match.winnerId = winId;
        if (isBye) match.score = "BYE";
        
        if (match.winnerTargetId) {
          const nextMatch = newMatches.find(nm => nm.id === match.winnerTargetId);
          if (nextMatch) {
            if (match.winnerTargetSlot === 1) nextMatch.team1Id = winId;
            else nextMatch.team2Id = winId;
          }
        }
      } else if (isBye) {
        match.score = "BYE";
      }

      if (match.loserTargetId) {
        const nextMatch = newMatches.find(nm => nm.id === match.loserTargetId);
        if (nextMatch) {
          const lId = winId === match.team1Id ? match.team2Id : match.team1Id;
          if (lId) {
            if (match.loserTargetSlot === 1) nextMatch.team1Id = lId;
            else nextMatch.team2Id = lId;
          }
        }
      }
    };

    let changed = true;
    let safetyCounter = 0;
    while (changed && safetyCounter < 100) {
      safetyCounter++;
      changed = false;
      newMatches.forEach(m => {
        if (m.winnerId) return;

        const hasTeam1 = !!m.team1Id;
        const hasTeam2 = !!m.team2Id;

        if ((hasTeam1 && !hasTeam2) || (!hasTeam1 && hasTeam2)) {
          const sourceMatch1 = newMatches.find(sm => sm.winnerTargetId === m.id && sm.winnerTargetSlot === 1) ||
                               newMatches.find(sm => sm.loserTargetId === m.id && sm.loserTargetSlot === 1);
          const sourceMatch2 = newMatches.find(sm => sm.winnerTargetId === m.id && sm.winnerTargetSlot === 2) ||
                               newMatches.find(sm => sm.loserTargetId === m.id && sm.loserTargetSlot === 2);
          
          const isSource1Empty = !sourceMatch1 || ((sourceMatch1.score === 'BYE' || sourceMatch1.score === 'Double Forfait') && (sourceMatch1.loserTargetId === m.id || !sourceMatch1.winnerId));
          const isSource2Empty = !sourceMatch2 || ((sourceMatch2.score === 'BYE' || sourceMatch2.score === 'Double Forfait') && (sourceMatch2.loserTargetId === m.id || !sourceMatch2.winnerId));
          
          if ((hasTeam1 && isSource2Empty) || (hasTeam2 && isSource1Empty)) {
            const winId = m.team1Id || m.team2Id;
            if (winId) {
              propagateResultLocal(m.id, winId, true);
              changed = true;
            }
          }
        } else if (!hasTeam1 && !hasTeam2 && m.score !== 'BYE') {
          const sourceMatch1 = newMatches.find(sm => sm.winnerTargetId === m.id && sm.winnerTargetSlot === 1) ||
                               newMatches.find(sm => sm.loserTargetId === m.id && sm.loserTargetSlot === 1);
          const sourceMatch2 = newMatches.find(sm => sm.winnerTargetId === m.id && sm.winnerTargetSlot === 2) ||
                               newMatches.find(sm => sm.loserTargetId === m.id && sm.loserTargetSlot === 2);
          
          const isSource1Empty = !sourceMatch1 || ((sourceMatch1.score === 'BYE' || sourceMatch1.score === 'Double Forfait') && (sourceMatch1.loserTargetId === m.id || !sourceMatch1.winnerId));
          const isSource2Empty = !sourceMatch2 || ((sourceMatch2.score === 'BYE' || sourceMatch2.score === 'Double Forfait') && (sourceMatch2.loserTargetId === m.id || !sourceMatch2.winnerId));
          
          if (isSource1Empty && isSource2Empty) {
            m.score = 'BYE';
            propagateResultLocal(m.id, undefined, true);
            changed = true;
          }
        }
      });
    }

    let newPoules = [...poules];
    const recomputePoules = () => {
      // Find which poules are dynamic (targeted by matches)
      const dynamicPouleIds = new Set<string>();
      newMatches.forEach(m => {
        if (m.winnerTargetPouleId) dynamicPouleIds.add(m.winnerTargetPouleId);
        if (m.loserTargetPouleId) dynamicPouleIds.add(m.loserTargetPouleId);
      });

      newPoules = newPoules.map(p => {
        if (dynamicPouleIds.has(p.id)) {
          return { ...p, teamIds: [] };
        }
        return p;
      });

      newMatches.forEach(m => {
        if (m.winnerId && m.winnerTargetPouleId) {
          const p = newPoules.find(p => p.id === m.winnerTargetPouleId);
          if (p && dynamicPouleIds.has(p.id)) p.teamIds.push(m.winnerId);
        }
        if (m.winnerId) {
          const loserId = m.winnerId === m.team1Id ? m.team2Id : m.team1Id;
          if (loserId && m.loserTargetPouleId) {
            const p = newPoules.find(p => p.id === m.loserTargetPouleId);
            if (p && dynamicPouleIds.has(p.id)) p.teamIds.push(loserId);
          }
        }
      });
      
      newPoules.forEach(p => {
        const pouleMatches = newMatches.filter(m => m.pouleId === p.id).sort((a, b) => a.position - b.position);
        const n = p.endRank - p.startRank + 1;
        
        let pairings: [number, number][] = [];
        for (let i = 0; i < n; i++) {
          for (let j = i + 1; j < n; j++) {
            pairings.push([i, j]);
          }
        }

        pairings.forEach(([i, j], idx) => {
          if (pouleMatches[idx]) {
            pouleMatches[idx].team1Id = p.teamIds[i];
            pouleMatches[idx].team2Id = p.teamIds[j];
          }
        });
      });

      // Handle final phase cross-poule advancement
      const pouleRankings = new Map<string, string[]>();
      newPoules.forEach(poule => {
        const pMatches = newMatches.filter(m => m.pouleId === poule.id);
        const playedMatches = pMatches.filter(m => m.winnerId || m.score === 'Double Forfait' || m.score === 'Déplacé');
        if (pMatches.length > 0 && playedMatches.length > 0) {
          const stats: Record<string, any> = {};
          poule.teamIds.forEach(id => stats[id] = { wins: 0, setsWon: 0, setsLost: 0, gamesWon: 0, gamesLost: 0 });
          pMatches.forEach(m => {
            if (m.winnerId && m.score && m.score !== 'Double Forfait') {
              if (stats[m.winnerId]) stats[m.winnerId].wins += 1;
              const sets = m.score.split(' ');
              let t1Games = 0, t2Games = 0, t1Sets = 0, t2Sets = 0;
              sets.forEach(set => {
                const parts = set.split('-');
                if (parts.length === 2) {
                  const s1 = parseInt(parts[0], 10);
                  const s2 = parseInt(parts[1], 10);
                  if (!isNaN(s1) && !isNaN(s2)) {
                    t1Games += s1; t2Games += s2;
                    if (s1 > s2) t1Sets += 1;
                    else if (s2 > s1) t2Sets += 1;
                  }
                }
              });
              if (m.team1Id && stats[m.team1Id]) {
                stats[m.team1Id].gamesWon += t1Games; stats[m.team1Id].gamesLost += t2Games;
                stats[m.team1Id].setsWon += t1Sets; stats[m.team1Id].setsLost += t2Sets;
              }
              if (m.team2Id && stats[m.team2Id]) {
                stats[m.team2Id].gamesWon += t2Games; stats[m.team2Id].gamesLost += t1Games;
                stats[m.team2Id].setsWon += t2Sets; stats[m.team2Id].setsLost += t1Sets;
              }
            }
          });
          const rankedTeams = [...poule.teamIds].sort((a, b) => {
            const statsA = stats[a] || { wins: 0, setsWon: 0, setsLost: 0, gamesWon: 0, gamesLost: 0, played: 0 };
            const statsB = stats[b] || { wins: 0, setsWon: 0, setsLost: 0, gamesWon: 0, gamesLost: 0, played: 0 };
            if (statsA.wins !== statsB.wins) return statsB.wins - statsA.wins;
            const setDiffA = statsA.setsWon - statsA.setsLost;
            const setDiffB = statsB.setsWon - statsB.setsLost;
            if (setDiffA !== setDiffB) return setDiffB - setDiffA;
            const gameDiffA = statsA.gamesWon - statsA.gamesLost;
            const gameDiffB = statsB.gamesWon - statsB.gamesLost;
            return gameDiffB - gameDiffA;
          });
          pouleRankings.set(poule.id, rankedTeams);
        }
      });

      newMatches.forEach(m => {
        let changed = false;
        if (m.sourcePouleA && m.sourceRankA) {
          const ranks = pouleRankings.get(m.sourcePouleA);
          const newTeamId = (ranks && ranks.length >= m.sourceRankA) ? ranks[m.sourceRankA - 1] : undefined;
          if (m.team1Id !== newTeamId) {
            m.team1Id = newTeamId;
            changed = true;
          }
          if (!m.team1Id) {
             if(!m.sourcePouleB || !pouleRankings.get(m.sourcePouleB)) {
                 if (m.winnerId || m.score) {
                    m.winnerId = undefined;
                    m.score = undefined;
                    changed = true;
                 }
             }
          }
        }
        if (m.sourcePouleB && m.sourceRankB) {
          const ranks = pouleRankings.get(m.sourcePouleB);
          const newTeamId = (ranks && ranks.length >= m.sourceRankB) ? ranks[m.sourceRankB - 1] : undefined;
          if (m.team2Id !== newTeamId) {
            m.team2Id = newTeamId;
            changed = true;
          }
          if (!m.team2Id) {
            if (m.winnerId || m.score) {
                m.winnerId = undefined;
                m.score = undefined;
                changed = true;
            }
          }
        }
        
        // Force score clearing if team is lost, but NOT if it's a BYE.
        if ((!m.team1Id || !m.team2Id) && m.score !== 'BYE') {
            if (m.winnerId || m.score) {
                m.winnerId = undefined;
                m.score = undefined;
                changed = true;
            }
        }
        
        if (changed) {
          clearDownstream(m);
        }
      });
    };
    recomputePoules();

    setMatches(newMatches);
    setPoules(newPoules);

    if (tournamentId && isSpectator && isUmpire) {
      setDoc(doc(db, 'tournaments', tournamentId), {
        matches: JSON.stringify(newMatches),
        poules: JSON.stringify(newPoules),
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(e => console.error("Error saving match result to Firestore:", e));
    }
  };

  const resetTournament = () => {
    setIsStarted(false);
    setMatches([]);
    setTeams([]);
    setNumTeams(0);
    setNumSeeds(0);
    setTournamentName('');
    setRefereeName('');
    setShowLogo(true);
    setTournamentType('');
    setCategory('');
    setActiveTab('config');
    setSpectatorCount(0);
    if (tournamentId && !isSpectator) {
      setDoc(doc(db, 'tournaments', tournamentId), {
        spectatorCount: 0
      }, { merge: true }).catch(console.error);
    }
    setTournamentId(null);
    setIsSpectator(false);
    window.history.replaceState({}, document.title, window.location.pathname);
  };

  const mainRounds = useMemo(() => {
    const rounds: Match[][] = [];
    const mainMatches = matches.filter(m => m.type === 'main');
    const maxRound = Math.max(...mainMatches.map(m => m.round), 0);
    for (let r = 0; r <= maxRound; r++) {
      rounds.push(mainMatches.filter(m => m.round === r).sort((a, b) => a.position - b.position));
    }
    return rounds;
  }, [matches]);

  const consolationTrees = useMemo(() => {
    const trees: Record<string, { name: string, matches: Match[][] }> = {};
    
    matches
      .filter(m => m.type === 'consolation' && m.startRank && m.startRank !== 9999 && !(m.score === 'BYE' && !m.team1Id && !m.team2Id))
      .forEach(m => {
        if (!m.treeId) return;
        if (!trees[m.treeId]) {
          trees[m.treeId] = { name: m.treeName || '', matches: [] };
        }
        
        const roundIdx = m.round;
        if (!trees[m.treeId].matches[roundIdx]) {
          trees[m.treeId].matches[roundIdx] = [];
        }
        trees[m.treeId].matches[roundIdx].push(m);
      });

    Object.values(trees).forEach(tree => {
      tree.matches = tree.matches.filter(r => r !== undefined);
      tree.matches.forEach(r => r.sort((a, b) => a.position - b.position));
    });

    return Object.values(trees)
      .filter(tree => tree.name !== 'Annulé' && tree.matches.length > 0)
      .sort((a, b) => {
        const matchesA = a.matches.flat();
        const matchesB = b.matches.flat();
        const minA = matchesA.length > 0 ? Math.min(...matchesA.map(m => m.startRank || 0)) : 999;
        const minB = matchesB.length > 0 ? Math.min(...matchesB.map(m => m.startRank || 0)) : 999;
        return minA - minB;
      });
  }, [matches]);

  const matchGlobalRounds = useMemo(() => {
    const depths = new Map<string, number>();
    
    // Build dependencies map to compute topological depth
    const depsMap = new Map<string, string[]>();
    matches.forEach(m => {
      const deps = matches.filter(sm => 
        (sm.winnerTargetId === m.id) || 
        (sm.loserTargetId === m.id)
      ).map(sm => sm.id);
      depsMap.set(m.id, deps);
    });

    const computeDepth = (id: string, visited = new Set<string>()): number => {
      if (visited.has(id)) return 0;
      if (depths.has(id)) return depths.get(id)!;
      visited.add(id);
      
      const m = matches.find(x => x.id === id);
      if (!m) return 0;

      // Ensure poule matches stay at round 0 implicitly
      if (m.type === 'poule') {
        depths.set(id, 0);
        return 0;
      }

      const deps = depsMap.get(id) || [];
      if (deps.length === 0) {
        // Fallback for independent matches
        depths.set(id, m.round);
        return m.round;
      }
      
      const maxDep = Math.max(...deps.map(d => computeDepth(d, visited)));
      const res = maxDep + 1;
      depths.set(id, res);
      return res;
    };

    matches.forEach(m => computeDepth(m.id));
    return depths;
  }, [matches, poules]);

  const getGlobalRound = useCallback((match: Match) => {
    return matchGlobalRounds.get(match.id) || 0;
  }, [matchGlobalRounds]);

  const interleavedMatches = useMemo(() => {
    // 1. Filter out all EXEMPTÉ / automatic matches entirely so they don't count
    const playableMatches = matches.filter(m => m.isReal && m.score !== 'BYE' && m.score !== 'Déplacé');
    
    const depsMap = new Map<string, string[]>();
    playableMatches.forEach(m => {
      // Only consider dependencies that are ALSO playable
      const deps = playableMatches.filter(sm => 
        (sm.winnerTargetId === m.id) || 
        (sm.loserTargetId === m.id)
      ).map(sm => sm.id);
      depsMap.set(m.id, deps);
    });

    let time = 0;
    const scheduled = new Set<string>();
    const completionTime = new Map<string, number>();
    const resultSchedule: Match[] = [];
    let unscheduled = [...playableMatches];

    // Priority simulation queue to minimize wait times
    while (unscheduled.length > 0) {
      const ready = unscheduled.filter(m => {
        const deps = depsMap.get(m.id) || [];
        return deps.every(d => scheduled.has(d));
      });

      if (ready.length === 0) {
        // Break cyclic dependencies just in case
        const next = unscheduled[0];
        scheduled.add(next.id);
        resultSchedule.push(next);
        completionTime.set(next.id, time++);
        unscheduled = unscheduled.slice(1);
        continue;
      }

      const getReadiness = (m: Match) => {
        const deps = depsMap.get(m.id) || [];
        if (deps.length === 0) return 0;
        return Math.max(...deps.map(d => completionTime.get(d) || 0));
      };

      ready.sort((a, b) => {
        const readA = getReadiness(a);
        const readB = getReadiness(b);
        // Tiebreaker 1: Choose the match whose latest dependency was resolved EARLIEST (longest wait time)
        if (readA !== readB) return readA - readB;
        
        // Tiebreaker 2: Topological depth to ensure ordered progression
        const depthA = getGlobalRound(a);
        const depthB = getGlobalRound(b);
        if (depthA !== depthB) return depthA - depthB;

        // Tiebreaker 3: Favor Consolation before Main to clear waiting losers
        const orderA = a.type === 'main' ? 1 : 0;
        const orderB = b.type === 'main' ? 1 : 0;
        if (orderA !== orderB) return orderA - orderB;
        
        // Tiebreaker 4: Standard bracket position
        return a.position - b.position;
      });

      const nextMatch = ready[0];
      scheduled.add(nextMatch.id);
      resultSchedule.push(nextMatch);
      completionTime.set(nextMatch.id, time++);
      unscheduled = unscheduled.filter(m => m.id !== nextMatch.id);
    }

    // Process into renderable UI Rounds mapped by topological depth
    const roundsMap = new Map<number, Match[]>();
    resultSchedule.forEach(m => {
      const d = getGlobalRound(m);
      if (!roundsMap.has(d)) roundsMap.set(d, []);
      roundsMap.get(d)!.push(m);
    });

    return Array.from(roundsMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([depth, groupMatches]) => {
         const hasMain = groupMatches.some(m => m.type === 'main');
         const maxMainRound = Math.max(...playableMatches.filter(m => m.type === 'main').map(m => m.round), 0);
         const isFinal = groupMatches.some(m => m.type === 'main' && m.round === maxMainRound);
         
         let name = '';
         if (isFinal) {
           name = 'Phase Finale';
         } else if (hasMain) {
           name = `Tour Complet ${depth + 1}`;
         } else {
           name = `Matchs de Classement (Phase ${depth + 1})`;
         }

         return {
           id: depth,
           name,
           matches: groupMatches
         };
      });
  }, [matches, getGlobalRound]);

  const checkHas5TeamBracket = (N: number): boolean => {
    if (N === 5) return true;
    if (N <= 3) return false;
    let p = 1;
    while (p * 2 <= N) p *= 2;
    const T = (N === 6) ? 3 : p;
    const M = N - T;
    if (M === 0) return false;
    return checkHas5TeamBracket(T) || checkHas5TeamBracket(N - T);
  };

  const has5TeamBracket = useMemo(() => {
    const validNumTeams = isNaN(numTeams) ? 0 : Math.max(0, numTeams);
    if (validNumTeams < 2) return false;
    const bracketSize = getNextPowerOfTwo(validNumTeams);
    const numLosers = validNumTeams - bracketSize / 2;
    return checkHas5TeamBracket(numLosers);
  }, [numTeams]);

  const finalRanking = useMemo(() => {
    const ranking: { rank: number; pouleRank?: number; team?: Team; stats?: { played: number, wins: number, setsWon: number, setsLost: number, gamesWon: number, gamesLost: number }, isAcquired?: boolean }[] = [];
    const bracketSize = getNextPowerOfTwo(teams.length);
    
    const rankedTeamIds = new Set<string>();
    
    // Automatically patch missing winnerRank/loserRank for Phase Finale in poules mode
    const finalMatches = [...matches];
    const f1 = finalMatches.find(m => m.id === 'f-1');
    if (f1) { f1.winnerRank = f1.winnerRank || 1; f1.loserRank = f1.loserRank || 2; }
    const pf1 = finalMatches.find(m => m.id === 'pf-1');
    if (pf1) { pf1.winnerRank = pf1.winnerRank || 3; pf1.loserRank = pf1.loserRank || 4; }

    for (let i = 1; i <= bracketSize; i++) {
      // Find the match that determines this rank
      const match = finalMatches.find(m => m.winnerRank === i || m.loserRank === i);
      if (match) {
        if (match.winnerId) {
          const teamId = match.winnerRank === i ? match.winnerId : (match.winnerId === match.team1Id ? match.team2Id : match.team1Id);
          if (teamId && !rankedTeamIds.has(teamId)) {
            const team = teams.find(t => t.id === teamId);
            if (team) {
              ranking.push({
                rank: i,
                team,
                isAcquired: true
              });
              rankedTeamIds.add(teamId);
            }
          }
        } else if (match.score === 'Double Forfait' || match.score === 'Double forfait' || match.score === 'Ex-æquo / Non-joué') {
          const bestRank = Math.min(match.winnerRank || 999, match.loserRank || 999);
          if (i === bestRank) {
            [match.team1Id, match.team2Id].forEach(tid => {
              if (tid && !rankedTeamIds.has(tid)) {
                const team = teams.find(t => t.id === tid);
                if (team) {
                  ranking.push({
                    rank: bestRank,
                    team,
                    isAcquired: true
                  });
                  rankedTeamIds.add(tid);
                }
              }
            });
          }
        }
      }
    }
    
    const isAnyPouleUnfinished = poules.some(poule => {
       const pMatches = matches.filter(m => m.pouleId === poule.id);
       return pMatches.some(m => !m.winnerId && m.score !== 'Double Forfait' && m.score !== 'Ex-æquo / Non-joué' && m.score !== 'BYE' && m.score !== 'Déplacé');
    });

    poules.forEach(poule => {
      const pouleMatches = matches.filter(m => m.pouleId === poule.id);
      const isThisPouleFinished = pouleMatches.length > 0 && pouleMatches.every(m => m.winnerId || m.score === 'Double Forfait' || m.score === 'Ex-æquo / Non-joué' || m.score === 'BYE' || m.score === 'Déplacé');
      const stats: Record<string, { played: number, wins: number, setsWon: number, setsLost: number, gamesWon: number, gamesLost: number }> = {};
      poule.teamIds.forEach(id => stats[id] = { played: 0, wins: 0, setsWon: 0, setsLost: 0, gamesWon: 0, gamesLost: 0 });
      
      pouleMatches.forEach(m => {
        if (m.winnerId && m.score && m.score !== 'Double Forfait' && m.score !== 'Ex-æquo / Non-joué') {
          // Safety check for winner in stats
          if (stats[m.winnerId]) {
            stats[m.winnerId].wins += 1;
          }
          
          const loserId = m.winnerId === m.team1Id ? m.team2Id : m.team1Id;
          
          if (m.team1Id && stats[m.team1Id]) stats[m.team1Id].played += 1;
          if (m.team2Id && stats[m.team2Id]) stats[m.team2Id].played += 1;

          const sets = m.score.split(' ');
          let t1Games = 0; let t2Games = 0;
          let t1Sets = 0; let t2Sets = 0;

          sets.forEach(set => {
            const parts = set.split('-');
            if (parts.length === 2) {
              const s1 = parseInt(parts[0], 10);
              const s2 = parseInt(parts[1], 10);
              if (!isNaN(s1) && !isNaN(s2)) {
                t1Games += s1;
                t2Games += s2;
                if (s1 > s2) t1Sets += 1;
                else if (s2 > s1) t2Sets += 1;
              }
            }
          });
          
          // Update stats only if teams exist in current poule stats
          if (m.team1Id && stats[m.team1Id]) {
            stats[m.team1Id].gamesWon += t1Games;
            stats[m.team1Id].gamesLost += t2Games;
            stats[m.team1Id].setsWon += t1Sets;
            stats[m.team1Id].setsLost += t2Sets;
          }

          if (m.team2Id && stats[m.team2Id]) {
            stats[m.team2Id].gamesWon += t2Games;
            stats[m.team2Id].gamesLost += t1Games;
            stats[m.team2Id].setsWon += t2Sets;
            stats[m.team2Id].setsLost += t1Sets;
          }
        } else if (m.score === 'Double Forfait' || m.score === 'Ex-æquo / Non-joué') {
           if (m.team1Id && stats[m.team1Id]) stats[m.team1Id].played += 1;
           if (m.team2Id && stats[m.team2Id]) stats[m.team2Id].played += 1;
        }
      });
      
      const rankedTeams = [...poule.teamIds].sort((a, b) => {
        const statsA = stats[a] || { wins: 0, setsWon: 0, setsLost: 0, gamesWon: 0, gamesLost: 0, played: 0 };
        const statsB = stats[b] || { wins: 0, setsWon: 0, setsLost: 0, gamesWon: 0, gamesLost: 0, played: 0 };
        // 1. Matches Won
        if (statsA.wins !== statsB.wins) return statsB.wins - statsA.wins;
        // 2. Set Difference
        const setDiffA = (statsA.setsWon || 0) - (statsA.setsLost || 0);
        const setDiffB = (statsB.setsWon || 0) - (statsB.setsLost || 0);
        if (setDiffA !== setDiffB) return setDiffB - setDiffA;
        // 3. Game Difference
        const gameDiffA = (statsA.gamesWon || 0) - (statsA.gamesLost || 0);
        const gameDiffB = (statsB.gamesWon || 0) - (statsB.gamesLost || 0);
        if (gameDiffA !== gameDiffB) return gameDiffB - gameDiffA;
        return 0; // Equality
      });
      
      let currentPouleRank = poule.startRank;
      rankedTeams.forEach((teamId, idx) => {
        if (idx > 0 && stats[teamId] && rankedTeams[idx - 1] && stats[rankedTeams[idx - 1]]) {
          const prevTeamId = rankedTeams[idx - 1];
          const prevStats = stats[prevTeamId];
          const currStats = stats[teamId];
          
          const prevSetDiff = (prevStats.setsWon || 0) - (prevStats.setsLost || 0);
          const currSetDiff = (currStats.setsWon || 0) - (currStats.setsLost || 0);
          const prevGameDiff = (prevStats.gamesWon || 0) - (prevStats.gamesLost || 0);
          const currGameDiff = (currStats.gamesWon || 0) - (currStats.gamesLost || 0);
          
          if (currStats.wins === prevStats.wins && 
              currSetDiff === prevSetDiff && 
              currGameDiff === prevGameDiff) {
            // Ex-aequo, keep currentPouleRank the same
          } else {
            currentPouleRank = poule.startRank + idx;
          }
        } else if (idx > 0) {
           currentPouleRank = poule.startRank + idx;
        }
        const team = teams.find(t => t.id === teamId);
        if (team) {
          const existingEntry = ranking.find(r => r.team?.id === teamId);
          if (existingEntry) {
            existingEntry.pouleRank = currentPouleRank;
            existingEntry.stats = stats[teamId];
            if (isThisPouleFinished) existingEntry.isAcquired = true;
          } else {
            ranking.push({ 
              rank: currentPouleRank, // Real global ranks will be assigned later if needed
              pouleRank: currentPouleRank,
              team, 
              stats: stats[teamId],
              isAcquired: isThisPouleFinished
            });
          }
        }
      });
    });

    // If we're in the 2-poules format, we need to assign global ranks to non-qualifiers
    // and let qualifiers use their bracket ranks!
    if (bracketFormat === 'poules' && poules.length === 2 && teams.length > 0) {
      // Find teams that are already ranked by the bracket (Phase Finale)
      const bracketRankedSet = new Set<string>();
      ranking.filter(r => r.rank !== 9999 && r.rank <= 4).forEach(r => {
        if (r.team) bracketRankedSet.add(r.team.id);
      });
      
      // Top 2 of each poule advance. So anyone outside of that must be globally ranked.
      // Easiest is to identify everyone NOT in bracketRankedSet, who are NOT expected to be in bracket, or HAVE NOT finished.
      // Actually, if they are still playing in Phase Finale, they won't be in bracketRankedSet yet.
      // But we shouldn't give them a global rank yet either!
      // Who DOES get a global rank immediately? The non-qualifiers (pouleRank >= 3 or pouleRank >= startPoule + 2).
      const nonQualifiers = ranking.filter(r => r.pouleRank !== undefined && r.team && !bracketRankedSet.has(r.team.id));
      
      // Filter out teams that are theoretically STILL in phase finale but haven't finished (poule rank 1 or 2 relative)
      // For poule A, startRank is 1. Qualifiers are pouleRank 1 and 2.
      // For poule B, startRank is nA+1. Qualifiers are pouleRank (startRank) and (startRank+1).
      const trueEliminated = nonQualifiers.filter(r => {
        const poule = poules.find(p => p.teamIds.includes(r.team!.id));
        if (!poule) return false;
        return r.pouleRank! >= poule.startRank + 2;
      });

      // Sort true eliminated globally
      trueEliminated.sort((a, b) => {
        const statsA = a.stats || { wins: 0, setsWon: 0, setsLost: 0, gamesWon: 0, gamesLost: 0, played: 0 };
        const statsB = b.stats || { wins: 0, setsWon: 0, setsLost: 0, gamesWon: 0, gamesLost: 0, played: 0 };
        if (statsA.wins !== statsB.wins) return statsB.wins - statsA.wins;
        // 2. Set Difference
        const setDiffA = statsA.setsWon - statsA.setsLost;
        const setDiffB = statsB.setsWon - statsB.setsLost;
        if (setDiffA !== setDiffB) return setDiffB - setDiffA;
        // 3. Game Difference
        const gameDiffA = statsA.gamesWon - statsA.gamesLost;
        const gameDiffB = statsB.gamesWon - statsB.gamesLost;
        return gameDiffB - gameDiffA;
      });

      // Assign global ranks starting from 5 (since top 4 are Phase Finale)
      let currentGlobalRank = 5;
      trueEliminated.forEach((entry, idx) => {
        const statsEntry = entry.stats || { wins: 0, setsWon: 0, setsLost: 0, gamesWon: 0, gamesLost: 0, played: 0 };
        if (idx > 0) {
          const prev = trueEliminated[idx - 1];
          const statsPrev = prev.stats || { wins: 0, setsWon: 0, setsLost: 0, gamesWon: 0, gamesLost: 0, played: 0 };
          const currSetDiff = statsEntry.setsWon - statsEntry.setsLost;
          const prevSetDiff = statsPrev.setsWon - statsPrev.setsLost;
          const currGameDiff = statsEntry.gamesWon - statsEntry.gamesLost;
          const prevGameDiff = statsPrev.gamesWon - statsPrev.gamesLost;
          
          if (statsEntry.wins === statsPrev.wins && currSetDiff === prevSetDiff && currGameDiff === prevGameDiff) {
            // Ex-aequo
          } else {
            currentGlobalRank = 5 + idx;
          }
        }
        entry.rank = currentGlobalRank;
        entry.isAcquired = !isAnyPouleUnfinished; // Acquired when all poules are done
      });
    }

    // Add any missing teams as unranked (rank 9999)
    teams.forEach(team => {
      if (!ranking.find(r => r.team?.id === team.id)) {
        ranking.push({ 
          rank: 9999, 
          team, 
          stats: { played: 0, wins: 0, setsWon: 0, setsLost: 0, gamesWon: 0, gamesLost: 0 },
          isAcquired: false
        });
      }
    });
    
    // Sort final output globally
    ranking.sort((a, b) => a.rank - b.rank);
    
    // Apply manual Ex Aequo shifts
    const actualOriginalRanks = ranking.map(r => r.rank);
    let currentGlobalRank = actualOriginalRanks[0] || 1;
    if (currentGlobalRank === 9999) currentGlobalRank = 1;
    
    // Start iterating from first to last
    ranking.forEach((entry, idx) => {
      if (actualOriginalRanks[idx] === 9999) {
        entry.rank = 9999;
      } else {
        if (idx > 0) {
          if (entry.team && manualExAequo.includes(entry.team.id)) {
            // Force ex-aequo with previous team
            // currentGlobalRank stays the same
          } else if (actualOriginalRanks[idx] !== actualOriginalRanks[idx - 1]) {
            currentGlobalRank++;
          }
        }
        entry.rank = currentGlobalRank;
      }
    });

    return ranking;
  }, [matches, teams, poules, manualExAequo]);

  const isTournamentFinished = useMemo(() => {
    if (matches.length === 0) return false;
    const realMatches = matches.filter(m => m.isReal);
    if (realMatches.length === 0) return false;
    return realMatches.every(m => m.winnerId || m.score === 'Double Forfait' || m.score === 'Double forfait' || m.score === 'Ex-æquo / Non-joué' || m.score === 'BYE');
  }, [matches]);

  const getTeamRank = (teamId: string) => {
    const rankEntry = finalRanking.find(r => r.team?.id === teamId);
    return rankEntry ? rankEntry.rank : null;
  };

  // Synchronize Phase Finale continuously for Poule Tournaments
  useEffect(() => {
    if (isSpectator || bracketFormat !== 'poules' || poules.length !== 2 || finalRanking.length === 0) return;
    
    setMatches(prevMatches => {
      let changed = false;
      const newMatches = prevMatches.map(m => ({ ...m })); // Deep copy to avoid mutating state directly
      
      newMatches.forEach(m => {
        if (m.sourcePouleA && m.sourceRankA) {
          const poule = poules.find(p => p.id === m.sourcePouleA);
          if (poule) {
            const pouleMatches = newMatches.filter(pm => pm.pouleId === poule.id);
            const isPouleFinished = pouleMatches.length > 0 && pouleMatches.every(pm => pm.winnerId || pm.score === 'Double Forfait' || pm.score === 'Ex-æquo / Non-joué' || pm.score === 'BYE' || pm.score === 'Déplacé');
            
            if (isPouleFinished) {
              const rankingList = finalRanking.filter(r => poule.teamIds.includes(r.team?.id)).sort((a,b) => (a.pouleRank || a.rank) - (b.pouleRank || b.rank));
              const teamId = rankingList.length >= m.sourceRankA ? rankingList[m.sourceRankA - 1]?.team?.id : undefined;
              if (teamId && m.team1Id !== teamId) {
                m.team1Id = teamId;
                changed = true;
              } else if (!teamId && m.team1Id) {
                 m.team1Id = undefined;
                 m.winnerId = undefined;
                 m.score = undefined;
                 changed = true;
              }
            } else if (m.team1Id) {
              // Not finished, clear if it was set
              m.team1Id = undefined;
              m.winnerId = undefined;
              m.score = undefined;
              changed = true;
            }
          }
        }
        if (m.sourcePouleB && m.sourceRankB) {
          const poule = poules.find(p => p.id === m.sourcePouleB);
          if (poule) {
            const pouleMatches = newMatches.filter(pm => pm.pouleId === poule.id);
            const isPouleFinished = pouleMatches.length > 0 && pouleMatches.every(pm => pm.winnerId || pm.score === 'Double Forfait' || pm.score === 'Ex-æquo / Non-joué' || pm.score === 'BYE' || pm.score === 'Déplacé');

            if (isPouleFinished) {
              const rankingList = finalRanking.filter(r => poule.teamIds.includes(r.team?.id)).sort((a,b) => (a.pouleRank || a.rank) - (b.pouleRank || b.rank));
              const teamId = rankingList.length >= m.sourceRankB ? rankingList[m.sourceRankB - 1]?.team?.id : undefined;
              if (teamId && m.team2Id !== teamId) {
                m.team2Id = teamId;
                changed = true;
              } else if (!teamId && m.team2Id) {
                 m.team2Id = undefined;
                 m.winnerId = undefined;
                 m.score = undefined;
                 changed = true;
              }
            } else if (m.team2Id) {
              // Not finished, clear if it was set
              m.team2Id = undefined;
              m.winnerId = undefined;
              m.score = undefined;
              changed = true;
            }
          }
        }
      });
      
      if (changed) {
        // Clear downstream matches if there's any orphaned data
        let stillCleaning = true;
        while (stillCleaning) {
          stillCleaning = false;
          newMatches.forEach(m => {
            if ((!m.team1Id || !m.team2Id) && (m.winnerId || m.score)) {
              if (m.score !== 'BYE' && m.score !== 'Double Forfait' && m.score !== 'Déplacé') {
                 m.winnerId = undefined;
                 m.score = undefined;
                 stillCleaning = true;
              }
            }
            if (!m.winnerId) {
              const deps = newMatches.filter(nm => nm.winnerTargetId === m.id || nm.loserTargetId === m.id);
              deps.forEach(dep => {
                 if (dep.winnerTargetId === m.id && dep.team1Id && !m.winnerId) {
                   // This is getting complicated, let's keep it simple: the next time Admin clicks a score, normal clearDownstream will run.
                 }
              });
            }
          });
        }
      }
      
      return changed ? newMatches : prevMatches;
    });
  }, [finalRanking, poules, bracketFormat, isSpectator, setMatches]);

  const exportData = () => {
    const data = {
      numTeams,
      numSeeds,
      tournamentType,
      category,
      tournamentName,
      refereeName,
      teams,
      matches,
      poules,
      isStarted,
      activeTab,
      activeTheme,
      consolationFormat,
      bracketFormat,
      hasSelectedBye
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `padel-tournament-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const importData = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (file.name.endsWith('.json')) {
        try {
          const data = JSON.parse(content);
          if (data.numTeams !== undefined) setNumTeams(data.numTeams);
          if (data.numSeeds !== undefined) setNumSeeds(data.numSeeds);
          if (data.seedPlacement !== undefined) setSeedPlacement(data.seedPlacement);
          if (data.tournamentType !== undefined) setTournamentType(data.tournamentType);
          if (data.category !== undefined) setCategory(data.category);
          if (data.tournamentName !== undefined) setTournamentName(data.tournamentName);
          if (data.refereeName !== undefined) setRefereeName(data.refereeName);
          if (data.teams !== undefined) setTeams(data.teams);
          if (data.matches !== undefined) setMatches(data.matches);
          if (data.poules !== undefined) setPoules(data.poules);
          if (data.isStarted !== undefined) setIsStarted(data.isStarted);
          if (data.activeTab !== undefined) setActiveTab(data.activeTab);
          if (data.activeTheme !== undefined) setActiveTheme(data.activeTheme);
          if (data.isDark !== undefined && data.activeTheme === undefined) setActiveTheme(data.isDark ? 'midnight-padel' : 'blue-master');
          if (data.consolationFormat !== undefined) setConsolationFormat(data.consolationFormat);
          if (data.bracketFormat !== undefined) setBracketFormat(data.bracketFormat);
          if (data.hasSelectedBye !== undefined) setHasSelectedBye(data.hasSelectedBye);
        } catch (error) {
          console.error("Failed to parse imported data", error);
          alert("Le fichier JSON importé n'est pas valide.");
        }
      } else {
        // Text/CSV logic
        const lines = content.split(/\r?\n/).map(line => line.trim()).filter(line => line !== '');
        if (lines.length === 0) return;

        const teamsToSet: Team[] = [];
        
        // Helper to clean names from quotes
        const clean = (str: string) => str.replace(/^["']|["']$/g, '').trim();

        // Check if the first line contains a delimiter (comma or semicolon)
        const firstLine = lines[0];
        const hasDelimiter = firstLine.includes(',') || firstLine.includes(';');
        const hasSlash = firstLine.includes(' / ');

        if (hasDelimiter) {
          // One line per team (Player 1, Player 2)
          lines.forEach((line, index) => {
            const delimiter = line.includes(';') ? ';' : ',';
            const parts = line.split(delimiter).map(p => clean(p));
            const p1 = parts[0] || "";
            const p2 = parts[1] || "";
            
            teamsToSet.push({
              id: `team-${Date.now()}-${index}`,
              player1: p1,
              player2: p2,
              name: p2 ? `${p1} / ${p2}` : p1,
              seed: index < numSeeds ? index + 1 : undefined,
              isReal: true,
            });
          });
        } else if (hasSlash) {
          // One line per team (Player 1 / Player 2)
          lines.forEach((line, index) => {
            const teamName = clean(line);
            // Try to split by " / " if it exists in the line to populate player1/player2
            const players = teamName.split(/\s*\/\s*/);
            const p1 = players[0] || teamName;
            const p2 = players[1] || "";

            teamsToSet.push({
              id: `team-${Date.now()}-${index}`,
              player1: p1,
              player2: p2,
              name: teamName,
              seed: index < numSeeds ? index + 1 : undefined,
              isReal: true,
            });
          });
        } else {
          // Two lines per team (Line 1: Player 1, Line 2: Player 2)
          let teamIndex = 0;
          for (let i = 0; i < lines.length; i += 2) {
            const p1 = clean(lines[i]);
            const p2 = lines[i + 1] ? clean(lines[i + 1]) : "";
            teamsToSet.push({
              id: `team-${Date.now()}-${i}`,
              player1: p1,
              player2: p2,
              name: p2 ? `${p1} / ${p2}` : p1,
              seed: teamIndex < numSeeds ? teamIndex + 1 : undefined,
              isReal: true,
            });
            teamIndex++;
          }
        }

        setTeams(teamsToSet);
        setNumTeams(teamsToSet.length);
        alert(`${teamsToSet.length} équipes chargées.`);
      }
    };
    reader.readAsText(file);
    // Reset input so the same file can be imported again if needed
    event.target.value = '';
  };

  const renderRankBadge = (teamId: string) => {
    const rankEntry = finalRanking.find(r => r.team?.id === teamId);
    if (!rankEntry || !rankEntry.isAcquired || rankEntry.rank === 9999) return null;
    const rank = rankEntry.rank;
    
    let colorClass = "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700";
    if (rank === 1) colorClass = "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300 border-yellow-300 dark:border-yellow-700/50";
    else if (rank === 2) colorClass = "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600";
    else if (rank === 3) colorClass = "bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300 border-orange-300 dark:border-orange-700/50";

    return (
      <span className={`px-2 py-0.5 rounded-md text-[11px] font-black uppercase tracking-wider border whitespace-nowrap shadow-sm shrink-0 ${colorClass}`}>
        {rank}{rank === 1 ? 'er' : 'ème'}
      </span>
    );
  };

  const displayedSchedule = useMemo(() => {
    // Flatten the original interleavedMatches
    const flatOriginalList = interleavedMatches.flatMap((r) => r.matches);
    
    // Sort logic
    let flatSortedList = [...flatOriginalList];
    if (manualScheduleOrder) {
      // Create a map for O(1) lookups
      const orderMap = new Map(manualScheduleOrder.map((id, index) => [id, index]));
      
      flatSortedList.sort((a, b) => {
        const indexA = orderMap.has(a.id) ? Number(orderMap.get(a.id)) : 999999;
        const indexB = orderMap.has(b.id) ? Number(orderMap.get(b.id)) : 999999;
        return indexA - indexB;
      });
    }

    // Reconstruct into rounds matching original capacities
    const reGroupedRounds = [];
    let flatIndex = 0;
    
    for (const originalRound of interleavedMatches) {
      if (flatIndex >= flatSortedList.length) break;
      
      const numMatchesInRound = originalRound.matches.length;
      const slicedMatches = flatSortedList.slice(flatIndex, flatIndex + numMatchesInRound);
      
      reGroupedRounds.push({
        ...originalRound,
        matches: slicedMatches
      });
      
      flatIndex += numMatchesInRound;
    }
    
    return reGroupedRounds;
  }, [interleavedMatches, manualScheduleOrder]);

  const ganttGrid = useMemo(() => {
    // Only use the actual times present in the matches that are valid and scheduled
    const actualTimes = Array.from(
      new Set(
        matches
          .filter(m => m.time && m.isReal && m.score !== 'BYE' && m.score !== 'Déplacé')
          .map(m => m.time!)
      )
    ).sort();
    
    return actualTimes;
  }, [matches]);

  const optimizeScheduleWaitTimes = () => {
    if (isSpectator) return;
    
    const optimizedIds: string[] = [];
    
    // Group matches by "Round" / Phase to respect overall integrity
    interleavedMatches.forEach(round => {
       const matchesInRound = [...round.matches];
       const teamLastPlayed = new Map<string, number>();
       const roundOrder: string[] = [];
       
       while (matchesInRound.length > 0) {
           let bestMatchIdx = 0;
           let minPenalty = Infinity;
           
           for (let i = 0; i < matchesInRound.length; i++) {
               const m = matchesInRound[i];
               const t1Rest = teamLastPlayed.has(m.team1Id!) ? roundOrder.length - teamLastPlayed.get(m.team1Id!)! : 999;
               const t2Rest = teamLastPlayed.has(m.team2Id!) ? roundOrder.length - teamLastPlayed.get(m.team2Id!)! : 999;
               
               let penalty = 0;
               // If rest is less than 2 matches, penalize heavily
               if (t1Rest < 2) penalty += 100 * (2 - t1Rest);
               if (t2Rest < 2) penalty += 100 * (2 - t2Rest);
               
               if (penalty < minPenalty) {
                   minPenalty = penalty;
                   bestMatchIdx = i;
               }
           }
           
           const picked = matchesInRound.splice(bestMatchIdx, 1)[0];
           roundOrder.push(picked.id);
           if (picked.team1Id) teamLastPlayed.set(picked.team1Id, roundOrder.length - 1);
           if (picked.team2Id) teamLastPlayed.set(picked.team2Id, roundOrder.length - 1);
       }
       optimizedIds.push(...roundOrder);
    });
    
    setManualScheduleOrder(optimizedIds);
  };

  const moveMatchSchedule = (matchId: string, direction: 'up' | 'down' | 'left' | 'right') => {
    const flatSortedList = displayedSchedule.flatMap(r => r.matches);
    const currentIndex = flatSortedList.findIndex(m => m.id === matchId);
    
    if (currentIndex === -1) return;
    
    let targetIndex = currentIndex;
    // In a 2-column grid:
    // Left: index - 1
    // Right: index + 1
    // Up: index - 2
    // Down: index + 2
    if (direction === 'left') targetIndex = currentIndex - 1;
    if (direction === 'right') targetIndex = currentIndex + 1;
    if (direction === 'up') targetIndex = currentIndex - 2;
    if (direction === 'down') targetIndex = currentIndex + 2;
    
    if (targetIndex < 0 || targetIndex >= flatSortedList.length) return;
    
    const newOrder = flatSortedList.map(m => m.id);
    const temp = newOrder[currentIndex];
    newOrder[currentIndex] = newOrder[targetIndex];
    newOrder[targetIndex] = temp;
    
    setManualScheduleOrder(newOrder);
  };


  const teamFirstMatchTimes = useMemo(() => {
    const map = new Map<string, { time: string, court?: string, matchId: string }>();
    const flatSchedule = displayedSchedule.flatMap(r => r.matches);
    
    teams.forEach(team => {
      const firstMatch = flatSchedule.find(m => 
        (m.team1Id === team.id || m.team2Id === team.id) && m.time
      );
      if (firstMatch) {
        map.set(team.id, { 
          time: firstMatch.time!, 
          court: firstMatch.court, 
          matchId: firstMatch.id 
        });
      }
    });
    
    return map;
  }, [teams, displayedSchedule]);

  const handleAutoGenerateTimes = () => {
    if (!/^\d{2}:\d{2}$/.test(autoStartTime)) {
      alert("Veuillez entrer une heure de départ au format HH:mm");
      return;
    }

    const [startH, startM] = autoStartTime.split(':').map(Number);
    let startMinutes = startH * 60 + startM;

    const flatMatches = displayedSchedule.flatMap(r => r.matches);
    
    setMatches(prevMatches => {
      const newMatches = [...prevMatches];
      
      const matchesToSchedule = flatMatches.filter(m => m.isReal !== false && m.score !== 'BYE' && m.score !== 'Déplacé');

      matchesToSchedule.forEach((m, idx) => {
        const numCourts = Math.max(1, courtsConfig.length);
        const slotIndex = Math.floor(idx / numCourts);
        const courtIndex = idx % numCourts;
        const courtName = courtsConfig[courtIndex];
        
        const matchMinutes = startMinutes + slotIndex * matchDuration;
        
        const h = Math.floor(matchMinutes / 60) % 24;
        const mins = matchMinutes % 60;
        const timeStr = `${h.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
        
        const mIndexInPrev = newMatches.findIndex(prevM => prevM.id === m.id);
        if (mIndexInPrev !== -1) {
          newMatches[mIndexInPrev] = { ...newMatches[mIndexInPrev], time: timeStr, court: courtName };
        }
      });
      
      return newMatches;
    });
  };

  const confirmTimeEdit = (matchId: string, newTime: string, currentMatchTime: string) => {
    if (!newTime || newTime === currentMatchTime) return;

    // Try to parse as time to optionally auto-shift following matches
    const timeRegex = /^(\d{1,2})[hH:](\d{2})?$/;
    const matchTime = newTime.trim().match(timeRegex);

    if (matchTime) {
      const startH = parseInt(matchTime[1], 10);
      const startM = matchTime[2] ? parseInt(matchTime[2], 10) : 0;
      const newMatchMinutes = startH * 60 + startM;

      const flatMatches = displayedSchedule.flatMap(r => r.matches);
      const matchesToSchedule = flatMatches.filter(m => m.isReal !== false && m.score !== 'BYE' && m.score !== 'Déplacé');
      
      const editIdx = matchesToSchedule.findIndex(m => m.id === matchId);
      if (editIdx === -1) return;

      const numCourts = Math.max(1, courtsConfig.length);
      const column = editIdx % numCourts;

      setMatches(prevMatches => {
        const newMatches = [...prevMatches];
        for (let i = editIdx; i < matchesToSchedule.length; i++) {
          if (i % numCourts === column) {
            const slotOffset = (i - editIdx) / numCourts;
            const mins = newMatchMinutes + slotOffset * matchDuration;
            const h = Math.floor(mins / 60) % 24;
            const remMins = mins % 60;
            const timeStr = `${h.toString().padStart(2, '0')}:${remMins.toString().padStart(2, '0')}`;
            
            const mRecord = matchesToSchedule[i];
            const mIndexInPrev = newMatches.findIndex(prevM => prevM.id === mRecord.id);
            if (mIndexInPrev !== -1) {
              newMatches[mIndexInPrev] = { 
                ...newMatches[mIndexInPrev], 
                time: timeStr,
                court: courtsConfig[column] || ''
              };
            }
          }
        }
        return newMatches;
      });
    } else {
      // If not a parseable time, just update this specific match
      setMatches(prevMatches => {
        const newMatches = [...prevMatches];
        const mIndexInPrev = newMatches.findIndex(m => m.id === matchId);
        if (mIndexInPrev !== -1) {
          newMatches[mIndexInPrev] = { ...newMatches[mIndexInPrev], time: newTime.trim() };
        }
        return newMatches;
      });
    }
  };

  if (isRemote) {
    return (
      <div className="fixed inset-0 bg-slate-950 flex flex-col items-center justify-center p-6 text-white font-sans overflow-hidden">
        <h1 className="text-3xl font-black text-amber-400 mb-2 font-cinzel text-center">Interactivité Live</h1>
        <p className="text-slate-400 mb-12 text-center text-sm font-bold uppercase tracking-widest">Envoie tes encouragements sur grand écran !</p>
        
        <div className="grid grid-cols-2 gap-6 w-full max-w-sm relative z-10">
          {['👏', '🔥', '🎾', '😱'].map(emoji => (
            <button
              key={emoji}
              onClick={() => sendEmojiEvent(emoji)}
              className="aspect-square bg-slate-900 border-2 border-slate-800 rounded-[2rem] text-6xl flex items-center justify-center shadow-xl hover:bg-slate-800 hover:scale-105 active:scale-95 transition-all"
            >
              <span className="drop-shadow-lg">{emoji}</span>
            </button>
          ))}
        </div>
        
        {/* Floating emojis layer for the remote user to see their own clicks */}
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
          <AnimatePresence>
            {floatingEmojis.filter(e => e.isLocal).map(emoji => (
              <motion.div
                key={emoji.id}
                initial={{ y: window.innerHeight, opacity: 1, scale: 0.5, x: emoji.left + '%' }}
                animate={{ y: -100, opacity: 0, scale: 2 }}
                transition={{ duration: 3, ease: 'easeOut' }}
                className="absolute text-5xl"
                style={{ left: `${emoji.left}%` }}
              >
                {emoji.emoji}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  // Setup background classes dynamically based on theme
  const getThemeBgClass = () => {
    if (activeTheme === 'terre-battue') return "bg-[#C15433]";
    if (activeTheme === 'midnight-padel') return "bg-[#09090b]";
    return "bg-[#007ad9] dark:bg-[#020b16]";
  };

  const getThemeHeaderClass = () => {
    if (activeTheme === 'terre-battue') return "bg-[#C15433]/80 border-white/20";
    if (activeTheme === 'midnight-padel') return "bg-[#09090b]/80 border-emerald-500/20";
    return "bg-[#007ad9]/80 dark:bg-[#020b16]/80 border-white/20";
  };

  const getThemeTVBgClass = () => {
    if (activeTheme === 'terre-battue') return "bg-[#8B3A22]";
    if (activeTheme === 'midnight-padel') return "bg-[#09090b]";
    return "bg-[#007ad9] dark:bg-[#020b16]";
  };

  // Search Jump Effect
  useEffect(() => {
    if (globalSearch && (activeTab === 'bracket' || activeTab === 'schedule' || activeTab === 'ranking')) {
      // Find the first highlighted element
      const timeoutId = setTimeout(() => {
        let elementId = null;
        if (activeTab === 'bracket' || activeTab === 'schedule') {
          const matchFound = matches.find(m => {
            const team1 = teams.find(t => t.id === m.team1Id);
            const team2 = teams.find(t => t.id === m.team2Id);
            return !m.isBye && (isTeamMatch(team1, globalSearch) || isTeamMatch(team2, globalSearch));
          });
          if (matchFound) elementId = `match-${matchFound.id}`;
        } else if (activeTab === 'ranking') {
          const rankFound = finalRanking.find(r => r.rank !== 9999 && r.isAcquired && isTeamMatch(r.team, globalSearch));
          if (rankFound) elementId = `rank-${rankFound.team?.id}`;
        }
        
        if (elementId) {
          const element = document.getElementById(elementId);
          if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
          }
        }
      }, 300); // 300ms delay to allow render/animation
      return () => clearTimeout(timeoutId);
    }
  }, [globalSearch, activeTab, matches, teams, finalRanking]);

  if (loadingAuth || isLoadingTournament) {
    return (
      <div className={`min-h-screen ${getThemeBgClass()} flex items-center justify-center p-8`}>
        <div className="flex flex-col items-center gap-6">
          <div className="relative">
            <div className="w-20 h-20 border-4 border-white/20 border-t-amber-400 rounded-full animate-spin" />
            <Trophy className="w-10 h-10 text-white absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
          </div>
          <div className="text-center">
            <h2 className="text-2xl font-black text-white tracking-widest uppercase mb-1 drop-shadow-lg">Chargement</h2>
            <p className="text-sky-200 text-sm font-bold animate-pulse">Initialisation de votre environnement...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="main-app-container" className={`min-h-screen ${getThemeBgClass()} text-white font-sans selection:bg-sky-200 dark:selection:bg-sky-900 selection:text-[#007ad9] transition-colors duration-300 relative`}>

      <div className="fixed inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.1),transparent_70%)]" />
      <header className={`${getThemeHeaderClass()} backdrop-blur-md border-b sticky top-0 z-50 transition-all print:static print:bg-transparent print:border-none`}>
        <input 
          type="file" 
          id="logo-upload" 
          className="hidden" 
          accept="image/*" 
          onChange={handleLogoUpload} 
        />
        {isSpectator && (
          <div className="bg-indigo-600 text-white text-center py-1.5 text-xs font-bold tracking-widest uppercase">
            Mode Spectateur - Lecture Seule
          </div>
        )}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 print:h-auto print:py-4">
          <div className="flex items-center justify-between w-full lg:w-auto">
                  <div className="flex items-center gap-4">
                    {activeTab !== 'dashboard' && showLogo && (
                      <div className="relative group">
                        <div 
                          className={`flex items-center justify-center ${!isSpectator ? 'cursor-pointer' : ''}`}
                          onClick={() => {
                            if (!isSpectator) {
                              document.getElementById('logo-upload')?.click();
                            }
                          }}
                          title={!isSpectator ? "Cliquez pour modifier le logo" : undefined}
                        >
                          <img 
                            src={customLogoUrl || "https://i.postimg.cc/dQkXH6X8/Picsart-26-04-27-16-41-10-348.png"} 
                            alt="Tournament Logo" 
                            style={{ width: `${logoSize}px`, height: logoShape === 'original' ? 'auto' : `${logoSize}px`, maxHeight: logoShape === 'original' ? `${logoSize * 1.5}px` : undefined }}
                            className={`${logoFit === 'cover' ? 'object-cover' : 'object-contain'} transition-transform group-hover:scale-105 ${logoShape === 'round' ? 'rounded-full' : logoShape === 'square' ? 'rounded-2xl' : ''}`} 
                            referrerPolicy="no-referrer" 
                            crossOrigin="anonymous"
                          />
                          {!isSpectator && (
                            <div className={`absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center ${logoShape === 'round' ? 'rounded-full' : logoShape === 'square' ? 'rounded-2xl' : ''}`}>
                              <span className="text-white text-[10px] font-bold text-center leading-tight">Modifier<br/>Logo</span>
                            </div>
                          )}
                        </div>
                        {!isSpectator && customLogoUrl && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleRemoveLogo();
                            }}
                            className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 shadow-lg hover:bg-red-600 transition-colors z-10"
                            title="Supprimer le logo personnalisé"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-3 flex-wrap">
                        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-amber-400 drop-shadow-sm uppercase">
                          {activeTab === 'dashboard' ? 'Padel Tournament Pro' : (tournamentName || 'Mon Tournoi')}
                        </h1>
                        {isStarted && !new URLSearchParams(window.location.search).get('edit') && !isUmpire && activeTab !== 'predictions' && (
                          <div 
                            className="animate-bounce bg-gradient-to-r from-rose-500 to-pink-500 text-white px-3 py-1 sm:px-4 sm:py-1.5 rounded-full shadow-[0_0_15px_rgba(244,63,94,0.6)] border-2 border-white/20 flex items-center gap-1.5 cursor-pointer hover:scale-105 transition-transform"
                            onClick={() => setActiveTab('predictions')}
                            title="Faire vos pronostics"
                          >
                            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> 
                            <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider">
                              Pensez à vos paris ! 🎯
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="inline-flex items-center gap-4 bg-slate-700 dark:bg-slate-800 px-3 py-1.5 rounded-xl mt-1.5 shadow-sm">
                        <span className="text-[10px] sm:text-xs font-bold text-amber-400 uppercase tracking-widest leading-none">
                          {activeTab === 'dashboard' ? 'Tableau de bord' : [tournamentType, category].filter(Boolean).join(' • ') || 'Nouvelle Édition'}
                        </span>
                        {activeTab !== 'dashboard' && refereeName && (
                          <div className="flex items-center gap-4 border-l border-amber-400/20 pl-4">
                            <span className="text-[9px] sm:text-[10px] font-bold text-amber-400/80 tracking-widest leading-none">
                              <span className="uppercase opacity-60">Juge arbitre : </span>
                              <span className="text-amber-400 font-black">{refereeName}</span>
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                <button 
                  onClick={() => setIsMenuOpen(!isMenuOpen)}
                  className="p-2.5 rounded-xl text-white/70 hover:bg-white/20 hover:text-white transition-colors print:hidden lg:hidden"
                  title={isMenuOpen ? "Masquer le menu" : "Afficher le menu"}
                >
                  {isMenuOpen ? <ChevronUp className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
              </div>
          
          <AnimatePresence>
            {isMenuOpen && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="flex flex-col lg:flex-row lg:items-center gap-4 w-full lg:w-auto overflow-hidden lg:!h-auto lg:!opacity-100 mt-4 lg:mt-0"
              >
                <div className="flex flex-col lg:flex-row lg:items-center gap-4 w-full lg:w-auto">
                  {isStarted && (activeTab !== 'config' && activeTab !== 'dashboard') && (
                    <div className="relative group w-full lg:w-80 print:hidden shrink-0">
                      <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center pointer-events-none">
                        <Search className={`w-4 h-4 transition-colors ${globalSearch ? 'text-sky-500' : 'text-slate-400'}`} />
                      </div>
                      <input 
                        type="text" 
                        placeholder="Chercher équipe / joueur..." 
                        value={globalSearch}
                        onChange={(e) => setGlobalSearch(e.target.value)}
                        className="w-full pl-11 pr-24 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 focus:border-sky-500 rounded-2xl text-sm font-bold shadow-sm focus:shadow-xl focus:shadow-sky-500/10 text-slate-700 dark:text-slate-200 transition-all outline-none"
                      />
                      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                        {globalSearch && (
                          <button 
                            onClick={() => setGlobalSearch('')}
                            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button className="bg-sky-600 text-white p-1.5 px-2.5 rounded-xl shadow-lg shadow-sky-500/20 hover:bg-sky-700 transition-all group-active:scale-95">
                          <Search className="w-4 h-4" />
                        </button>
                      </div>
                      
                      {/* Search results summary */}
                      {globalSearch && (
                        <div className="absolute -bottom-11 left-0 right-0 z-[100] animate-in fade-in slide-in-from-top-1 duration-200 pointer-events-none">
                          <div className="bg-slate-900 dark:bg-sky-900 border border-white/10 text-white text-[10px] font-black px-4 py-2 rounded-xl shadow-2xl flex items-center justify-between">
                            <span className="uppercase tracking-widest flex items-center gap-2">
                              <Trophy className="w-3 h-3 text-amber-400" />
                              {teams.filter(t => isTeamMatch(t, globalSearch)).length}
                              <span className="opacity-60">Résultats</span>
                            </span>
                            <span className="text-[8px] opacity-40 uppercase">Surlignés en bleu</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {(isStarted || !isSpectator || !!currentUser || !!tournamentId) && (
                    <nav className="flex flex-wrap items-center gap-2 bg-black/10 dark:bg-sky-900/40 p-1 rounded-[1.25rem] border border-white/20 dark:border-sky-800/50 print:hidden overflow-x-auto no-scrollbar">
                      {isStarted && (
                        <>
                          <button 
                            onClick={() => setActiveTab('bracket')}
                            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all ${activeTab === 'bracket' ? 'bg-white shadow-lg text-[#007ad9]' : 'text-white/80 dark:text-sky-400 hover:bg-white/20 dark:hover:bg-slate-800 hover:text-white'}`}
                          >
                            TABLEAU
                          </button>
                          <button 
                            onClick={() => setActiveTab('schedule')}
                            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all ${activeTab === 'schedule' ? 'bg-white shadow-lg text-[#007ad9]' : 'text-white/80 dark:text-sky-400 hover:bg-white/20 dark:hover:bg-slate-800 hover:text-white'}`}
                          >
                            PLANNING & RÉSULTATS
                          </button>
                          <button 
                            onClick={() => setActiveTab('ranking')}
                            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all ${activeTab === 'ranking' ? 'bg-white shadow-lg text-[#007ad9]' : 'text-white/80 dark:text-sky-400 hover:bg-white/20 dark:hover:bg-slate-800 hover:text-white'}`}
                          >
                            CLASSEMENT
                          </button>
                          <button 
                            onClick={() => setActiveTab('predictions')}
                            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all ${activeTab === 'predictions' ? 'bg-white shadow-lg text-[#007ad9]' : 'text-white/80 dark:text-sky-400 hover:bg-white/20 dark:hover:bg-slate-800 hover:text-white'}`}
                          >
                            PRONOSTICS 🎯
                          </button>
                        </>
                      )}
                      
                      {!isSpectator && (
                        <button 
                          onClick={() => setActiveTab('config')}
                          className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all ${activeTab === 'config' ? 'bg-white shadow-lg text-[#007ad9]' : 'text-white/80 dark:text-sky-400 hover:bg-white/20 dark:hover:bg-slate-800 hover:text-white'}`}
                        >
                          GESTION
                        </button>
                      )}

                      {!!currentUser && !isSpectator && (
                        <button 
                          onClick={() => setActiveTab('dashboard')}
                          className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all ${activeTab === 'dashboard' ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30' : 'bg-rose-500/20 text-rose-100 border border-rose-500/30 hover:bg-rose-500/30'}`}
                        >
                          MES TOURNOIS
                        </button>
                      )}

                      {(!!tournamentId || !isSpectator) && (
                        <a 
                          href={getInternalTournamentUrl(tournamentId, !isSpectator ? { edit: '1' } : {})}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-xl text-sky-300 hover:text-white hover:bg-white/10 dark:hover:bg-slate-800 transition-all"
                          title="Ouvrir dans un nouvel onglet"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </nav>
                  )}

                  {/* Admin/Action Icons - Moved inside mobile menu but also visible on desktop */}
                  <div className="flex flex-wrap items-center gap-1.5 print:hidden border-t border-slate-100 dark:border-slate-800 pt-4 lg:pt-0 lg:border-none lg:ml-auto">
                    {/* Cloud Sync Status Indicator */}
                    {!isSpectator && (
                      <div className="mr-2">
                        <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-2.5 transition-all ${tournamentId ? 'bg-white border-white/40 shadow-sm dark:bg-indigo-900/20 dark:border-indigo-800' : 'bg-white border-white/20 dark:bg-slate-900/20 dark:border-slate-800'}`}>
                          <div className={`w-2 h-2 rounded-full ${tournamentId ? 'bg-indigo-500 animate-pulse shadow-[0_0_8px_rgba(99,102,241,0.6)]' : 'bg-slate-400 dark:bg-slate-700'}`} />
                          <div className="flex flex-col">
                            <span className={`text-[9px] font-black uppercase tracking-wider leading-none ${tournamentId ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'}`}>
                              {tournamentId ? 'Cloud Sync On' : 'Mode Local'}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                    {isStarted && !isSpectator && (
                      <button onClick={() => setIsTVMode(true)} className="p-2.5 rounded-xl text-rose-300 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 hover:text-white transition-all flex items-center gap-2 group border border-rose-400/30" title="Mode TV">
                        <MonitorPlay className="w-5 h-5 group-hover:scale-110" />
                        <span className="text-xs font-bold lg:hidden">Mode TV</span>
                      </button>
                    )}
                    {!isSpectator && (
                      <>
                        <button onClick={exportData} className="p-2.5 rounded-xl text-white/70 dark:text-slate-400 hover:bg-white/20 hover:text-white dark:hover:bg-slate-800 transition-all flex items-center gap-2" title="Exporter les données (JSON)">
                          <Download className="w-5 h-5" />
                          <span className="text-xs font-bold lg:hidden">Exporter JSON</span>
                        </button>
                        <label className="p-2.5 rounded-xl text-white/70 dark:text-slate-400 hover:bg-white/20 hover:text-white dark:hover:bg-slate-800 transition-all cursor-pointer flex items-center gap-2" title="Importer des données (JSON, TXT, CSV)">
                          <Upload className="w-5 h-5" />
                          <span className="text-xs font-bold lg:hidden">Importer Données</span>
                          <input type="file" accept=".json,.txt,.csv" onChange={importData} className="hidden" />
                        </label>
                        <button onClick={() => setShowResetConfirm(true)} className="p-2.5 rounded-xl text-red-300 dark:text-red-400 hover:bg-white/20 hover:text-red-200 dark:hover:bg-red-900/20 transition-all flex items-center gap-2" title="Réinitialiser">
                          <Trash2 className="w-5 h-5" />
                          <span className="text-xs font-bold lg:hidden">Réinitialiser</span>
                        </button>
                      </>
                    )}
                    <button 
                      onClick={() => setShowTutorialModal(true)} 
                      className={`p-2.5 rounded-xl transition-all flex items-center gap-2 text-white bg-white/20 hover:bg-white/30 dark:text-indigo-400 dark:bg-indigo-900/30 dark:hover:bg-indigo-900/50`} 
                      title="Guide et Tutoriels"
                    >
                      <BookOpen className="w-5 h-5" />
                      <span className="text-xs font-bold lg:hidden">Tutoriel</span>
                    </button>
                    <button 
                      onClick={requestNotificationPermission} 
                      className={`p-2.5 rounded-xl transition-all flex items-center gap-2 group ${notificationsEnabled ? 'text-yellow-300 bg-white/20 border border-yellow-300/30' : 'text-white/70 hover:bg-white/20 hover:text-white dark:text-slate-400'}`} 
                      title={notificationsEnabled ? "Désactiver les notifications" : "Activer les notifications"}
                    >
                      {notificationsEnabled ? <BellRing className="w-5 h-5 animate-pulse text-yellow-400" /> : <Bell className="w-5 h-5 group-hover:scale-110" />}
                      <span className="text-xs font-bold lg:hidden">Notifications</span>
                    </button>
                    <button onClick={() => window.print()} className="p-2.5 rounded-xl text-white/70 dark:text-slate-400 hover:bg-white/20 hover:text-white dark:hover:bg-slate-800 transition-all flex items-center gap-2" title="Imprimer / Exporter PDF">
                      <Printer className="w-5 h-5" />
                      <span className="text-xs font-bold lg:hidden">Imprimer / PDF</span>
                    </button>
                    {installPrompt && (
                      <button onClick={handleInstallPwa} className="p-2.5 rounded-xl text-sky-200 dark:text-sky-400 hover:bg-white/20 hover:text-white dark:hover:bg-sky-900/30 transition-all flex items-center gap-2" title="Installer l'application">
                        <Smartphone className="w-5 h-5" />
                        <span className="text-xs font-bold lg:hidden">Installer App</span>
                      </button>
                    )}
                    <button onClick={() => {
                        const cycle = ['blue-master', 'terre-battue', 'midnight-padel'] as const;
                        setActiveTheme(cycle[(cycle.indexOf(activeTheme) + 1) % cycle.length]);
                      }} className="p-2.5 rounded-xl text-white/70 dark:text-slate-400 hover:bg-white/20 hover:text-white dark:hover:bg-slate-800 transition-all flex items-center gap-2" title="Changer de Thème (Surface)">
                      <Palette className="w-5 h-5" />
                      <span className="text-xs font-bold lg:hidden">Thème Surface</span>
                    </button>
                    {isStarted && (activeTab === 'bracket' || activeTab === 'ranking' || activeTab === 'schedule') && (
                      <>
                        <button onClick={generateGazette} disabled={isGeneratingGazette} className="p-2.5 rounded-xl text-amber-300 dark:text-amber-400 hover:bg-white/20 hover:text-amber-200 dark:hover:bg-amber-900/30 transition-all disabled:opacity-50 flex items-center gap-2" title="Générer La Gazette du Padel (IA)">
                          {isGeneratingGazette ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Newspaper className="w-5 h-5" />}
                          <span className="text-xs font-bold lg:hidden">La Gazette</span>
                        </button>
                        <button onClick={() => exportToImage(activeTab === 'bracket' ? 'bracket-view' : activeTab === 'schedule' ? 'schedule-view' : 'podium-view', `Tournoi-${activeTab}`)} disabled={isExporting} className="p-2.5 rounded-xl text-emerald-300 dark:text-emerald-400 hover:bg-white/20 hover:text-emerald-200 dark:hover:bg-emerald-900/30 transition-all disabled:opacity-50 flex items-center gap-2" title="Exporter en image (WhatsApp)">
                          <Camera className="w-5 h-5" />
                          <span className="text-xs font-bold lg:hidden">Partager Image</span>
                        </button>
                      </>
                    )}
                    {(tournamentId || !isSpectator) && (
                      <button 
                        onClick={() => tournamentId ? setShowShareModal(true) : createCloudTournament()} 
                        className={`p-2.5 rounded-2xl transition-all flex items-center gap-2 border-2 ${
                          tournamentId 
                            ? 'text-white bg-indigo-600 border-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.4)] animate-pulse' 
                            : 'text-white bg-white/10 border-white/20 hover:bg-white/20'
                        }`} 
                        title={tournamentId ? "Partager le tournoi (Live Scoring Actif)" : "Activer le Live Scoring"}
                      >
                        {isSyncing ? <Cloud className="w-5 h-5 animate-pulse" /> : tournamentId ? <Share2 className="w-5 h-5" /> : <Cloud className="w-5 h-5" />}
                        <span className="text-xs font-black lg:hidden">{tournamentId ? 'Lien de Partage' : 'Live Scoring'}</span>
                      </button>
                    )}
                    <button onClick={currentUser ? handleLogout : handleLogin} className="p-2.5 rounded-xl text-white/70 hover:bg-white/20 hover:text-white dark:text-slate-400 dark:hover:bg-slate-800 transition-all flex items-center gap-2" title={currentUser ? "Se déconnecter" : "Se connecter"}>
                      {currentUser ? <LogOut className="w-5 h-5" /> : <Users className="w-5 h-5" />}
                      <span className="text-xs font-bold lg:hidden">{currentUser ? 'Déconnexion' : 'Connexion'}</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-12 print:py-4">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' ? (
            <DashboardTab 
              currentUser={currentUser} 
              onSelectTournament={(id) => {
                if (id !== tournamentId) {
                  clearAllTournamentStates();
                  setTournamentId(id);
                }
                setActiveTab('bracket');
              }}
              onDeleteTournament={(id) => {
                setDeleteConfirmId(id);
              }}
              onCreateNew={() => {
                // To create a new tournament, we clear local states and set mode to config
                clearAllTournamentStates();
                setTournamentId(null);
                setActiveTab('config');
              }}
              activeTheme={activeTheme}
            />
          ) : (!isStarted && !isSpectator) || (activeTab === 'config' && !isSpectator) ? (
            <motion.div 
              key="config"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8"
            >
              {/* Configuration Card */}
              <div className="lg:col-span-4 space-y-6">
                <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-4 mb-8">
                    <div className="w-12 h-12 bg-sky-50 rounded-2xl flex items-center justify-center">
                      <Settings className="w-6 h-6 text-sky-600" />
                    </div>
                    <h2 className="text-2xl font-black text-slate-800 dark:text-white">Gestion</h2>
                  </div>

                  <div className="space-y-8">
                    <div>
                      <label className="block text-xs font-bold text-slate-400 mb-3 uppercase tracking-wider">Nom</label>
                      <input 
                        type="text"
                        value={tournamentName}
                        onChange={(e) => setTournamentName(e.target.value)}
                        className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500 font-bold text-slate-700 dark:text-slate-200 outline-none transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-400 mb-3 uppercase tracking-wider">Juge arbitre</label>
                      <input 
                        type="text"
                        value={refereeName}
                        onChange={(e) => setRefereeName(e.target.value)}
                        className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500 font-bold text-slate-700 dark:text-slate-200 outline-none transition-all"
                      />
                    </div>

                    <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
                      <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">Afficher le logo</label>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">Affiche le logo à gauche du nom du tournoi</p>
                      </div>
                      <button 
                        onClick={() => setShowLogo(!showLogo)}
                        className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors ${showLogo ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-600'}`}
                      >
                        <div className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${showLogo ? 'translate-x-6' : 'translate-x-0'}`} />
                      </button>
                    </div>

                    {showLogo && (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-6 bg-sky-50/50 dark:bg-sky-900/10 rounded-2xl border border-sky-100 dark:border-sky-800/30">
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <label className="block text-xs font-black text-sky-600 dark:text-sky-400 uppercase tracking-widest">Taille du Logo</label>
                            <span className="text-xs font-black text-sky-700 dark:text-sky-300">{logoSize}px</span>
                          </div>
                          <input 
                            type="range" 
                            min="40" 
                            max="160" 
                            step="5" 
                            value={logoSize} 
                            onChange={(e) => setLogoSize(parseInt(e.target.value))}
                            className="w-full h-2 bg-sky-200 dark:bg-sky-900 rounded-lg appearance-none cursor-pointer accent-sky-600"
                          />
                          <div className="flex justify-between text-[10px] font-bold text-sky-400">
                            <span>Petit</span>
                            <span>Grand</span>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <label className="block text-xs font-black text-sky-600 dark:text-sky-400 uppercase tracking-widest">Forme du Logo</label>
                          <div className="grid grid-cols-3 gap-2">
                            {(['original', 'square', 'round'] as const).map((shape) => (
                              <button
                                key={shape}
                                onClick={() => setLogoShape(shape)}
                                className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border ${
                                  logoShape === shape 
                                    ? 'bg-sky-600 text-white border-sky-500 shadow-lg shadow-sky-600/20' 
                                    : 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-400 border-sky-100 dark:border-sky-800 hover:bg-sky-50 dark:hover:bg-sky-900/30'
                                }`}
                              >
                                {shape === 'original' ? 'Rectangle' : shape === 'square' ? 'Carré' : 'Cercle'}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-4">
                          <label className="block text-xs font-black text-sky-600 dark:text-sky-400 uppercase tracking-widest">Ajustement</label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              onClick={() => setLogoFit('contain')}
                              className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border ${
                                logoFit === 'contain' 
                                  ? 'bg-sky-600 text-white border-sky-500 shadow-lg shadow-sky-600/20' 
                                  : 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-400 border-sky-100 dark:border-sky-800 hover:bg-sky-50 dark:hover:bg-sky-900/30'
                              }`}
                            >
                              Entier
                            </button>
                            <button
                              onClick={() => setLogoFit('cover')}
                              className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border ${
                                logoFit === 'cover' 
                                  ? 'bg-sky-600 text-white border-sky-500 shadow-lg shadow-sky-600/20' 
                                  : 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-400 border-sky-100 dark:border-sky-800 hover:bg-sky-50 dark:hover:bg-sky-900/30'
                              }`}
                            >
                              Remplir
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 mb-3 uppercase tracking-wider">Type</label>
                        <select 
                          value={tournamentType}
                          onChange={(e) => setTournamentType(e.target.value as TournamentType)}
                          className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 font-bold text-slate-700 dark:text-slate-200 outline-none transition-all"
                        >
                          <option value="">Sélectionner...</option>
                          {['P25', 'P50', 'P100', 'P250'].map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 mb-3 uppercase tracking-wider">Catégorie</label>
                        <select 
                          value={category}
                          onChange={(e) => setCategory(e.target.value as Category)}
                          className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 font-bold text-slate-700 dark:text-slate-200 outline-none transition-all"
                        >
                          <option value="">Sélectionner...</option>
                          {['Masculin', 'Féminin', 'Mixte'].map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between items-end mb-3">
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Taille du tableau (capacité)</label>
                        <span className="text-xs font-bold text-indigo-500 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 px-2 py-1 rounded-md">
                          {totalMatchesToPlay} matchs au total
                        </span>
                      </div>
                      <div className="flex items-center gap-6 bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <input 
                          type="range" 
                          min="4" 
                          max="64" 
                          value={numTeams} 
                          onChange={(e) => setNumTeams(parseInt(e.target.value))}
                          style={{ background: `linear-gradient(to right, #fbbf24 ${((numTeams - 4) / (64 - 4)) * 100}%, #334155 ${((numTeams - 4) / (64 - 4)) * 100}%)` }}
                          className="flex-1 h-2 rounded-lg appearance-none cursor-pointer accent-amber-400"
                        />
                        <input
                          type="number"
                          min="4"
                          max="64"
                          value={numTeams || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '') {
                              setNumTeams(0);
                            } else {
                              const parsed = parseInt(val);
                              if (!isNaN(parsed)) setNumTeams(parsed);
                            }
                          }}
                          onBlur={() => {
                            if (numTeams < 4) setNumTeams(4);
                            if (numTeams > 64) setNumTeams(64);
                          }}
                          className="text-2xl font-black w-20 text-center text-amber-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-400 mb-3 uppercase tracking-wider">Têtes de série</label>
                      <div className="flex items-center gap-6 bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <input 
                          type="range" 
                          min="0" 
                          max={Math.floor(numTeams / 2)} 
                          value={numSeeds} 
                          onChange={(e) => setNumSeeds(parseInt(e.target.value))}
                          style={{ background: `linear-gradient(to right, #fbbf24 ${(numSeeds / Math.max(1, Math.floor(numTeams / 2))) * 100}%, #334155 ${(numSeeds / Math.max(1, Math.floor(numTeams / 2))) * 100}%)` }}
                          className="flex-1 h-2 rounded-lg appearance-none cursor-pointer accent-amber-400"
                        />
                        <span className="text-2xl font-black w-12 text-center text-amber-400">{numSeeds}</span>
                      </div>
                    </div>

                    {numSeeds > 0 && (
                      <div className="space-y-4 p-4 bg-indigo-50/50 dark:bg-indigo-900/10 rounded-2xl border border-indigo-100 dark:border-indigo-900/30">
                        <label className="block text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2">Placement et Ordre des Têtes de Série</label>
                        <p className="text-xs text-slate-500 mb-4">L'ordre dans la liste définit les futures rencontres (le 1er en haut jouera le 2ème en haut lors des tours suivants, etc.).</p>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Haut de tableau */}
                          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/50">
                            <h4 className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-3 uppercase flex justify-between">
                              <span>Haut de tableau</span>
                              <span className="text-indigo-500">{seedPlacement.top.length} / {Math.max(1, (bracketFormat === 'staggered_16' && numTeams === 16 ? 32 : getNextPowerOfTwo(numTeams)) / 4)}</span>
                            </h4>
                            <div className="space-y-2">
                              {seedPlacement.top.map((seed, idx) => (
                                <div key={seed} className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 p-2 rounded-lg border border-slate-100 dark:border-slate-700">
                                  <div className="flex items-center gap-2">
                                    <span className="w-6 h-6 flex items-center justify-center bg-amber-400 text-white text-[10px] font-black rounded-full">{seed}</span>
                                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">TDS {seed}</span>
                                  </div>
                                  <div className="flex gap-0.5">
                                    <button onClick={() => moveSeed('top', idx, 'up')} disabled={idx === 0} className="p-1 text-slate-400 hover:text-indigo-600 disabled:opacity-30"><ChevronUp className="w-4 h-4"/></button>
                                    <button onClick={() => moveSeed('top', idx, 'down')} disabled={idx === seedPlacement.top.length - 1} className="p-1 text-slate-400 hover:text-indigo-600 disabled:opacity-30"><ChevronDown className="w-4 h-4"/></button>
                                    <button onClick={() => switchHalf('top', idx)} className="p-1 text-slate-400 hover:text-indigo-600" title="Déplacer vers le bas"><ArrowRight className="w-4 h-4"/></button>
                                    <button onClick={() => swapSeeds('top', idx)} className="p-1 text-slate-400 hover:text-indigo-600" title="Intervertir avec le bas"><ArrowLeftRight className="w-4 h-4"/></button>
                                  </div>
                                </div>
                              ))}
                              {seedPlacement.top.length === 0 && <div className="text-xs text-slate-400 italic text-center py-2">Aucune tête de série</div>}
                            </div>
                          </div>

                          {/* Bas de tableau */}
                          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/50">
                            <h4 className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-3 uppercase flex justify-between">
                              <span>Bas de tableau</span>
                              <span className="text-indigo-500">{seedPlacement.bottom.length} / {Math.max(1, (bracketFormat === 'staggered_16' && numTeams === 16 ? 32 : getNextPowerOfTwo(numTeams)) / 4)}</span>
                            </h4>
                            <div className="space-y-2">
                              {seedPlacement.bottom.map((seed, idx) => (
                                <div key={seed} className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 p-2 rounded-lg border border-slate-100 dark:border-slate-700">
                                  <div className="flex gap-0.5">
                                    <button onClick={() => switchHalf('bottom', idx)} className="p-1 text-slate-400 hover:text-indigo-600" title="Déplacer vers le haut"><ArrowLeft className="w-4 h-4"/></button>
                                    <button onClick={() => swapSeeds('bottom', idx)} className="p-1 text-slate-400 hover:text-indigo-600" title="Intervertir avec le haut"><ArrowLeftRight className="w-4 h-4"/></button>
                                    <button onClick={() => moveSeed('bottom', idx, 'up')} disabled={idx === 0} className="p-1 text-slate-400 hover:text-indigo-600 disabled:opacity-30"><ChevronUp className="w-4 h-4"/></button>
                                    <button onClick={() => moveSeed('bottom', idx, 'down')} disabled={idx === seedPlacement.bottom.length - 1} className="p-1 text-slate-400 hover:text-indigo-600 disabled:opacity-30"><ChevronDown className="w-4 h-4"/></button>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">TDS {seed}</span>
                                    <span className="w-6 h-6 flex items-center justify-center bg-amber-400 text-white text-[10px] font-black rounded-full">{seed}</span>
                                  </div>
                                </div>
                              ))}
                              {seedPlacement.bottom.length === 0 && <div className="text-xs text-slate-400 italic text-center py-2">Aucune tête de série</div>}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {[4, 5, 6, 7, 8, 9, 10, 16].includes(numTeams) && (
                      <div className="mb-6">
                        <label className="block text-xs font-bold text-slate-400 mb-3 uppercase tracking-wider">Format du tournoi</label>
                        <div className="flex flex-wrap gap-4">
                          <label className="flex-1 min-w-[200px] flex items-center justify-center gap-2 p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-indigo-300 transition-colors">
                            <input 
                              type="radio" 
                              name="bracketFormat" 
                              value="standard" 
                              checked={bracketFormat === 'standard'} 
                              onChange={() => setBracketFormat('standard')}
                              className="text-indigo-600 focus:ring-indigo-500"
                            />
                            <span className="font-bold text-slate-700 dark:text-slate-300 text-sm">Tableau Éliminatoire</span>
                          </label>
                          
                          {numTeams <= 10 && (
                            <label className="flex-1 min-w-[200px] flex items-center justify-center gap-2 p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-indigo-300 transition-colors">
                              <input 
                                type="radio" 
                                name="bracketFormat" 
                                value="poules" 
                                checked={bracketFormat === 'poules'} 
                                onChange={() => setBracketFormat('poules')}
                                className="text-indigo-600 focus:ring-indigo-500"
                              />
                              <span className="font-bold text-slate-700 dark:text-slate-300 text-sm">Mode Poules</span>
                            </label>
                          )}

                          {numTeams === 16 && (
                            <label className="flex-1 min-w-[200px] flex items-center justify-center gap-2 p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-indigo-300 transition-colors">
                              <input 
                                type="radio" 
                                name="bracketFormat" 
                                value="staggered_16" 
                                checked={bracketFormat === 'staggered_16'} 
                                onChange={() => setBracketFormat('staggered_16')}
                                className="text-indigo-600 focus:ring-indigo-500"
                              />
                              <span className="font-bold text-slate-700 dark:text-slate-300 text-sm">Échelonné (Top 4 en 1/4)</span>
                            </label>
                          )}
                          
                          {numTeams === 10 && (
                            <label className="flex-1 min-w-[200px] flex items-center justify-center gap-2 p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-indigo-300 transition-colors">
                              <input 
                                type="radio" 
                                name="bracketFormat" 
                                value="staggered_10" 
                                checked={bracketFormat === 'staggered_10'} 
                                onChange={() => setBracketFormat('staggered_10')}
                                className="text-indigo-600 focus:ring-indigo-500"
                              />
                              <span className="font-bold text-slate-700 dark:text-slate-300 text-sm">Échelonné (Top 2 en 1/2, Top 4 en 1/4)</span>
                            </label>
                          )}
                        </div>
                      </div>
                    )}

                    {has5TeamBracket && (
                      <div>
                        <label className="block text-xs font-bold text-slate-400 mb-3 uppercase tracking-wider">Format de la consolante (si 5 équipes éliminées)</label>
                        <div className="flex gap-4">
                          <label className="flex-1 flex items-center justify-center gap-2 p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-indigo-300 transition-colors">
                            <input 
                              type="radio" 
                              name="consolationFormat" 
                              value="barrage" 
                              checked={consolationFormat === 'barrage'} 
                              onChange={() => setConsolationFormat('barrage')}
                              className="text-indigo-600 focus:ring-indigo-500"
                            />
                            <span className="font-bold text-slate-700 dark:text-slate-300 text-sm">Matchs de barrage</span>
                          </label>
                          <label className="flex-1 flex items-center justify-center gap-2 p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-indigo-300 transition-colors">
                            <input 
                              type="radio" 
                              name="consolationFormat" 
                              value="poule" 
                              checked={consolationFormat === 'poule'} 
                              onChange={() => setConsolationFormat('poule')}
                              className="text-indigo-600 focus:ring-indigo-500"
                            />
                            <span className="font-bold text-slate-700 dark:text-slate-300 text-sm">Poule unique de 5</span>
                          </label>
                        </div>
                      </div>
                    )}

                    <button 
                      onClick={handleGenerateTeams}
                      className="w-full py-4 bg-gradient-to-r from-slate-800 to-slate-900 text-white rounded-2xl font-bold hover:from-slate-900 hover:to-black transition-all shadow-lg shadow-slate-900/20 flex items-center justify-center gap-3 transform hover:scale-[1.02]"
                    >
                      <Plus className="w-5 h-5" />
                      Générer la liste
                    </button>
                  </div>
                </div>

                {isStarted && (
                  <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-4 mb-6">
                      <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/50 rounded-2xl flex items-center justify-center">
                        <Clock className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                      </div>
                      <h2 className="text-xl font-black text-slate-800 dark:text-white">Générateur d'horaires</h2>
                    </div>
                    <p className="text-xs text-slate-500 mb-6">Génère automatiquement les heures de passage pour le tableau principal.</p>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">Heure de début</label>
                        <input
                          type="time"
                          value={autoStartTime}
                          onChange={(e) => setAutoStartTime(e.target.value)}
                          className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 font-bold text-slate-700 dark:text-slate-200 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">Durée estimée d'un match (min)</label>
                        <div className="flex items-center gap-4">
                          <input 
                            type="range" 
                            min="15" 
                            max="120" 
                            step="5"
                            value={matchDuration} 
                            onChange={(e) => setMatchDuration(parseInt(e.target.value))}
                            className="flex-1 h-2 rounded-lg appearance-none cursor-pointer bg-slate-200 dark:bg-slate-700 accent-indigo-500"
                          />
                          <span className="text-lg font-black w-16 text-center text-indigo-500">{matchDuration}m</span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">Terrains (séparés par virgule)</label>
                        <input 
                          type="text" 
                          value={courtsConfigInput}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCourtsConfigInput(val);
                            setCourtsConfig(val.split(',').map(s=>s.trim()).filter(Boolean));
                          }}
                          placeholder="Piste 1, Piste 2"
                          className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 font-bold text-slate-700 dark:text-slate-200 outline-none transition-all"
                        />
                      </div>
                      <button
                        onClick={handleAutoGenerateTimes}
                        className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg flex items-center justify-center gap-2 transform hover:scale-[1.02]"
                      >
                        <Clock className="w-5 h-5" />
                        Générer
                      </button>
                    </div>
                  </div>
                )}

                {teams.length > 0 && !isStarted && (
                  <div className="bg-gradient-to-br from-emerald-500 to-teal-600 rounded-3xl p-8 text-white shadow-xl shadow-emerald-500/30 relative overflow-hidden">
                    <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-white dark:bg-slate-900 opacity-10 rounded-full blur-2xl pointer-events-none"></div>
                    <h3 className="text-2xl font-black mb-2 relative z-10">Prêt à commencer ?</h3>
                    <p className="text-emerald-50 text-sm mb-8 font-medium relative z-10">Vérifiez la liste des équipes à droite avant de lancer le tableau.</p>
                    <button 
                      onClick={startTournament}
                      className="w-full py-4 bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 rounded-2xl font-black hover:bg-emerald-50 dark:hover:bg-slate-700 transition-all shadow-lg flex items-center justify-center gap-3 transform hover:scale-[1.02] relative z-10"
                    >
                      <Play className="w-6 h-6 fill-current" />
                      Lancer le Tournoi
                    </button>
                  </div>
                )}
              </div>

              {/* Teams List */}
              <div className="lg:col-span-8">
                <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-slate-800 min-h-[600px] flex flex-col">
                  <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center">
                        <Users className="w-6 h-6 text-blue-600" />
                      </div>
                      <h2 className="text-2xl font-black text-slate-800 dark:text-white">Liste des Équipes</h2>
                    </div>
                    <span className="px-4 py-2 bg-emerald-50 text-emerald-600 text-sm font-black rounded-xl uppercase tracking-wider border border-emerald-100">
                      {teams.length} sur {numTeams} Équipes
                    </span>
                  </div>

                  {teams.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-400 space-y-6 py-12">
                      <div className="w-24 h-24 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center">
                        <LayoutGrid className="w-12 h-12 text-slate-300" />
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold text-slate-600">Aucune équipe générée</p>
                        <p className="text-sm mt-2">Utilisez le panneau du tournoi pour générer la liste.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 auto-rows-max">
                      <AnimatePresence>
                        {teams.map((team, idx) => (
                          <motion.div 
                            key={team.id}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="group flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 hover:border-emerald-200 dark:hover:border-emerald-500 hover:shadow-md transition-all"
                          >
                            <div className="relative shrink-0">
                              <label className={`relative w-12 h-12 rounded-xl flex items-center justify-center font-black text-sm shadow-sm cursor-pointer overflow-hidden ${team.seed ? 'bg-gradient-to-br from-emerald-500 to-teal-500 text-white' : 'bg-white dark:bg-slate-700 text-slate-400 dark:text-slate-300 border border-slate-200 dark:border-slate-600'}`}>
                                {team.photoUrl ? (
                                  <img src={team.photoUrl} alt="Team" className="w-full h-full object-cover" />
                                ) : (
                                  <span>{team.seed || idx + 1}</span>
                                )}
                                <div className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 flex items-center justify-center transition-opacity">
                                  <Camera className="w-4 h-4 text-white" />
                                </div>
                                <input 
                                  type="file" 
                                  accept="image/*" 
                                  onChange={(e) => handleTeamPhotoUpload(idx, e)} 
                                  className="hidden" 
                                />
                              </label>
                              {team.photoUrl && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleRemoveTeamPhoto(idx);
                                  }}
                                  className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 shadow-lg hover:bg-red-600 transition-colors z-10"
                                  title="Supprimer la photo"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                            <div className="flex-1 flex flex-col gap-1 pr-6 relative">
                              <input 
                                type="text" 
                                value={team.player1}
                                onChange={(e) => {
                                  const newTeams = [...teams];
                                  newTeams[idx].player1 = e.target.value;
                                  newTeams[idx].name = `${e.target.value} / ${newTeams[idx].player2}`;
                                  setTeams(newTeams);
                                }}
                                placeholder="Joueur 1"
                                className="w-full bg-transparent font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:text-emerald-600 dark:focus:text-emerald-400 transition-colors text-sm"
                              />
                              <div className="h-px bg-slate-200 dark:bg-slate-600 w-full my-0.5" />
                              <input 
                                type="text" 
                                value={team.player2}
                                onChange={(e) => {
                                  const newTeams = [...teams];
                                  newTeams[idx].player2 = e.target.value;
                                  newTeams[idx].name = `${newTeams[idx].player1} / ${e.target.value}`;
                                  setTeams(newTeams);
                                }}
                                placeholder="Joueur 2"
                                className="w-full bg-transparent font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:text-emerald-600 dark:focus:text-emerald-400 transition-colors text-sm"
                              />
                            </div>
                            {team.seed ? (
                              <div className="shrink-0 flex flex-col items-center gap-1">
                                <span className="px-2 py-1 bg-emerald-500 text-white text-[9px] font-black rounded-lg uppercase tracking-wider shadow-sm">TDS {team.seed}</span>
                              </div>
                            ) : null}
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ) : activeTab === 'schedule' ? (
            <motion.div
              id="schedule-view"
              key="schedule"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-12 bg-white/60 dark:bg-transparent rounded-[40px] p-4 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl backdrop-blur-sm"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8 border-b border-slate-200 dark:border-slate-800 pb-8">
                <div className="flex items-center gap-6">
                  <div className="w-16 h-16 bg-amber-500 rounded-[2rem] flex items-center justify-center shrink-0 shadow-2xl shadow-amber-500/40">
                    <Clock className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <h2 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight">Planning & Résultats</h2>
                    <p className="text-slate-600 dark:text-slate-400 text-base font-bold tracking-wide">Planification optimisée pour un temps de jeu régulier</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 items-center mt-4 lg:mt-0">
                  <div className="flex bg-slate-100 dark:bg-slate-800/50 p-1.5 rounded-2xl shrink-0">
                    <button 
                      onClick={() => setScheduleViewMode('list')}
                      className={`px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all ${scheduleViewMode === 'list' ? 'bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}
                    >
                      Liste
                    </button>
                    <button 
                      onClick={() => setScheduleViewMode('gantt')}
                      className={`px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all ${scheduleViewMode === 'gantt' ? 'bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}
                    >
                      Vue Terrains
                    </button>
                  </div>

                  {!isSpectator && (
                    <div className="flex bg-slate-100 dark:bg-slate-800/50 p-1.5 rounded-2xl shrink-0">
                      <button
                        onClick={optimizeScheduleWaitTimes}
                        className="px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all text-indigo-500 hover:text-indigo-600 hover:bg-white dark:hover:bg-slate-700 shadow-sm flex items-center gap-2"
                        title="Répartir les temps de repos"
                      >
                        <Sparkles className="w-4 h-4 shrink-0" /> <span className="whitespace-nowrap">IA (Temps de Repos)</span>
                      </button>
                    </div>
                  )}

                  {!isSpectator && (
                    <button
                      onClick={() => {
                        setManualScheduleOrder(null);
                        handleAutoGenerateTimes();
                      }}
                      className="px-4 py-2 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-black rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-all flex items-center gap-2 shrink-0"
                    >
                      <RefreshCcw className="w-4 h-4 shrink-0" />
                      <span className="whitespace-nowrap">Réinitialiser</span>
                    </button>
                  )}
                </div>
              </div>



              {scheduleViewMode === 'gantt' ? (
                 <div className="w-full overflow-x-auto bg-slate-50 dark:bg-slate-900 rounded-[2rem] p-6 border border-slate-200 dark:border-slate-800 relative z-30 shadow-inner">
                    <div className="min-w-[800px]">
                      {/* Gantt Header */}
                      <div className="grid font-black text-xs text-slate-500 uppercase tracking-widest gap-4" style={{ gridTemplateColumns: `100px repeat(${courtsConfig.length}, minmax(200px, 1fr))` }}>
                        <div className="flex items-center justify-center border-b-2 border-slate-200 dark:border-slate-800 pb-4">Heure</div>
                        {courtsConfig.map((c, i) => (
                          <div key={i} className="flex items-center justify-center border-b-2 border-slate-200 dark:border-slate-800 pb-4 text-slate-800 dark:text-slate-200 font-black">
                             <MapPin className="w-4 h-4 mr-2 text-indigo-500"/> {c}
                          </div>
                        ))}
                      </div>

                      {/* Gantt Rows */}
                      {ganttGrid.length === 0 && (
                        <div className="py-12 text-center text-slate-500 font-medium">
                          Aucun match n'a encore d'horaire attribué.<br/>
                          Générez les horaires ou assignez un horaire manuellement depuis la liste.
                        </div>
                      )}
                      {ganttGrid.map((timeStr) => (
                        <div key={timeStr} className="grid gap-4 mt-4" style={{ gridTemplateColumns: `100px repeat(${courtsConfig.length}, minmax(200px, 1fr))` }}>
                          <div className="flex items-center justify-center font-bold text-slate-400 border-r border-slate-200 dark:border-slate-800 text-sm">
                             <Clock className="w-4 h-4 mr-2"/> {timeStr}
                          </div>
                          {courtsConfig.map((courtName) => {
                             const cellMatch = matches.find(m => m.time === timeStr && m.court === courtName && m.isReal && m.score !== 'BYE' && m.score !== 'Déplacé');
                             const team1 = cellMatch ? teams.find(t=>t.id===cellMatch.team1Id) : undefined;
                             const team2 = cellMatch ? teams.find(t=>t.id===cellMatch.team2Id) : undefined;
                             const isSearched = !!(globalSearch && cellMatch && (isTeamMatch(team1, globalSearch) || isTeamMatch(team2, globalSearch)));
                             const isCompleted = !!(cellMatch && (cellMatch.winnerId || cellMatch.matchStatus === 'finished' || cellMatch.score === 'Double Forfait'));

                             return (
                                <div 
                                    key={`${timeStr}-${courtName}`}
                                    className={`min-h-[100px] rounded-2xl border-2 transition-all p-3 flex flex-col items-center justify-center text-center relative ${cellMatch ? (isSearched ? 'bg-amber-200 dark:bg-amber-900/70 border-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.6)] z-10 scale-[1.02] cursor-pointer hover:border-amber-500 group' : isCompleted ? 'bg-emerald-100/90 dark:bg-emerald-500/20 border-emerald-500/40 shadow-md cursor-pointer hover:border-emerald-500 hover:shadow-lg group ring-2 ring-emerald-500/10' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 shadow-md cursor-pointer hover:border-amber-400 hover:shadow-lg group') : 'bg-slate-100/50 dark:bg-slate-800/30 border-dashed border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800/50'}`}
                                    onDragOver={!isSpectator ? (e) => e.preventDefault() : undefined}
                                    onDrop={!isSpectator ? (e) => {
                                        e.preventDefault();
                                        const dragMatchId = e.dataTransfer.getData('matchId');
                                        if (dragMatchId) {
                                            handleMatchMoveGantt(dragMatchId, timeStr, courtName);
                                        }
                                    } : undefined}
                                    onClick={() => { if (cellMatch) handleMatchClick(cellMatch); }}
                                >
                                    {cellMatch ? (
                                        <div 
                                            draggable={!isSpectator}
                                            onDragStart={!isSpectator ? (e) => {
                                                e.dataTransfer.setData('matchId', cellMatch.id);
                                            } : undefined}
                                            className="w-full flex flex-col justify-center items-center h-full cursor-grab active:cursor-grabbing pb-2"
                                        >
                                           <div className="text-[9px] font-black uppercase text-white bg-indigo-500 rounded-full px-2 py-0.5 mb-2 shadow-sm">{getMatchStageLabel(cellMatch)}</div>
                                            {isCompleted && (
                                              <div className="absolute top-2 left-2 bg-emerald-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded-lg uppercase tracking-tighter shadow-md z-[15] ring-2 ring-white/20">
                                                Terminé
                                              </div>
                                            )}
                                           <div className="text-sm font-black text-slate-800 dark:text-white truncate w-full flex items-center justify-center gap-2">
                                              {team1?.name || 'T1'}
                                              {cellMatch.winnerId === cellMatch.team1Id && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                                           </div>
                                           <div className="text-[10px] text-slate-400 font-bold italic my-1 tracking-widest">VS</div>
                                           <div className="text-sm font-black text-slate-800 dark:text-white truncate w-full flex items-center justify-center gap-2">
                                              {team2?.name || 'T2'}
                                              {cellMatch.winnerId === cellMatch.team2Id && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                                           </div>
                                           {cellMatch.score && (
                                              <div className="mt-2 text-[10px] font-bold text-amber-500 bg-amber-50 dark:bg-amber-900/30 px-2 py-1 rounded border border-amber-100 dark:border-amber-800">{cellMatch.score}</div>
                                           )}
                                           
                                           <div className="absolute top-2 right-2 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-20">
                                             {!isSpectator && (
                                                <GripHorizontal className="w-4 h-4 text-slate-300 self-end mb-1" />
                                             )}
                                             <button
                                               onClick={(e) => {
                                                 e.stopPropagation();
                                                 handleOpenPosterCreator(cellMatch);
                                               }}
                                               className="bg-gradient-to-r from-purple-600 to-pink-500 text-white p-1.5 rounded-lg hover:from-purple-500 hover:to-pink-400 active:scale-95 transition-all shadow-md flex items-center justify-center"
                                               title="Générer l'affiche Story Instagram/WhatsApp (Néon)"
                                             >
                                               <Camera className="w-3.5 h-3.5" />
                                             </button>
                                             {(() => {
                                               const stageLabel = getMatchStageLabel(cellMatch).toLowerCase();
                                               return (stageLabel.includes('demi') || stageLabel.includes('final')) && (
                                                <button
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleOpenWalkOnPresenter(cellMatch);
                                                  }}
                                                  className="bg-gradient-to-r from-indigo-600 to-cyan-500 text-white p-1.5 rounded-lg hover:from-indigo-500 hover:to-cyan-400 active:scale-95 transition-all shadow-md flex items-center justify-center border border-indigo-400/20"
                                                  title="Mode Entrée des Stars (Walk-On Presentation) 🌟"
                                                >
                                                  <Sparkles className="w-3.5 h-3.5 text-cyan-200" />
                                                </button>
                                               );
                                             })()}
                                           </div>
                                        </div>
                                    ) : (
                                        <span className="text-xs text-slate-300 dark:text-slate-600 font-bold uppercase tracking-widest">+</span>
                                    )}
                                </div>
                             )
                          })}
                        </div>
                      ))}
                    </div>
                 </div>
              ) : (
                <div className="space-y-12">
              {/* Matchs en cours section */}
              {matches.some(m => m.isReal && !m.winnerId && ((m.matchStatus && m.matchStatus !== 'waiting' && m.matchStatus !== 'finished') || m.liveScore)) && (
                <div className="mb-12">
                  <div className="flex items-center gap-4 mb-6 px-4">
                    <div className="flex items-center gap-2 bg-red-500 text-white px-4 py-2 rounded-2xl shadow-lg shadow-red-500/20 animate-pulse">
                      <div className="w-2 h-2 bg-white rounded-full animate-ping" />
                      <h3 className="text-sm font-black uppercase tracking-widest italic">Matchs en cours</h3>
                    </div>
                    <div className="h-0.5 flex-1 bg-gradient-to-r from-red-500/20 to-transparent rounded-full" />
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 px-2">
                    {matches
                      .filter(m => m.isReal && !m.winnerId && ((m.matchStatus && m.matchStatus !== 'waiting' && m.matchStatus !== 'finished') || m.liveScore))
                      .map((match) => {
                        const team1 = teams.find(t => t.id === match.team1Id);
                        const team2 = teams.find(t => t.id === match.team2Id);
                        return (
                          <motion.div
                            key={`live-${match.id}`}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            onClick={() => handleMatchClick(match)}
                            className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 sm:p-8 shadow-2xl border-2 border-red-500/30 cursor-pointer hover:border-red-500 transition-all group relative overflow-hidden"
                          >
                            <div className="absolute top-0 right-0 w-48 h-48 bg-red-500/5 rounded-full -mr-24 -mt-24 blur-3xl" />
                            
                            <div className="flex flex-col gap-5 mb-6">
                              <div className="flex flex-col items-center gap-4">
                                <div className="w-full flex items-center justify-center relative min-h-[40px]">
                                  <span className="absolute left-0 text-[10px] sm:text-xs font-black text-red-500 uppercase tracking-widest flex items-center gap-1.5 sm:gap-2">
                                    <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-red-500 rounded-full animate-pulse" />
                                    {match.matchStatus === 'called' ? 'Appelés' : 
                                     match.matchStatus === 'warming_up' ? 'Échauffement' : 'En jeu'}
                                  </span>
                                  
                                  {match.time && (
                                    <div 
                                      className={`flex items-center gap-1.5 bg-slate-900 dark:bg-slate-800 text-white px-3 py-1.5 rounded-xl text-[10px] font-black border-2 border-slate-700 shadow-sm ${!isSpectator ? 'cursor-pointer hover:bg-slate-700' : ''}`}
                                      onClick={(e) => {
                                        if (!isSpectator) {
                                          e.stopPropagation();
                                          setTimeEditModal({ matchId: match.id, time: match.time || '' });
                                        }
                                      }}
                                    >
                                      <Clock className="w-3 h-3 text-amber-400" />
                                      <span>{match.time}</span>
                                    </div>
                                  )}

                                  {match.court && (
                                    <span className="absolute right-0 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-4 py-1.5 rounded-xl text-[10px] font-black uppercase border-2 border-slate-200 dark:border-slate-700 shadow-sm">
                                      {match.court}
                                    </span>
                                  )}
                                </div>
                                
                                <div className="text-xs font-black text-sky-600 dark:text-sky-400 uppercase tracking-widest bg-sky-50 dark:bg-sky-900/30 px-6 py-2.5 rounded-full border-2 border-sky-100 dark:border-sky-800/50 shadow-sm text-center">
                                  {getMatchStageLabel(match)}
                                </div>
                              </div>
                            </div>
                            
                            <div className="flex flex-col gap-6">
                              <div className="flex items-center justify-between gap-4">
                                <div className="font-black text-slate-800 dark:text-white text-lg sm:text-xl leading-tight flex-1 break-words flex items-center gap-3">
                                  {team1?.photoUrl && (
                                    <img src={team1.photoUrl} alt="" className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shadow-sm" />
                                  )}
                                  {team1?.name}
                                </div>
                                {match.liveScore ? (
                                  <div className="flex items-center gap-3 shrink-0">
                                    <span className="text-4xl sm:text-5xl font-black text-amber-500 dark:text-amber-400 font-mono drop-shadow-sm">
                                      {match.liveScore.team1.points}
                                    </span>
                                    <span className="text-lg sm:text-xl font-black text-slate-800 dark:text-white">
                                      {match.liveScore.team1.games} {match.liveScore.team1.games <= 1 ? 'jeu' : 'jeux'}
                                    </span>
                                    {(match.liveScore.team1.sets > 0 || match.liveScore.team2.sets > 0) && (
                                      <span className="text-lg sm:text-xl font-black text-slate-400 dark:text-slate-500">
                                        {match.liveScore.team1.sets} {match.liveScore.team1.sets <= 1 ? 'set' : 'sets'}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center shrink-0">
                                    <span className="text-xs font-bold text-slate-300 italic">Vs</span>
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center justify-between gap-4">
                                <div className="font-black text-slate-800 dark:text-white text-lg sm:text-xl leading-tight flex-1 break-words flex items-center gap-3">
                                  {team2?.photoUrl && (
                                    <img src={team2.photoUrl} alt="" className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shadow-sm" />
                                  )}
                                  {team2?.name}
                                </div>
                                {match.liveScore ? (
                                  <div className="flex items-center gap-3 shrink-0">
                                    <span className="text-4xl sm:text-5xl font-black text-amber-500 dark:text-amber-400 font-mono drop-shadow-sm">
                                      {match.liveScore.team2.points}
                                    </span>
                                    <span className="text-lg sm:text-xl font-black text-slate-800 dark:text-white">
                                      {match.liveScore.team2.games} {match.liveScore.team2.games <= 1 ? 'jeu' : 'jeux'}
                                    </span>
                                    {(match.liveScore.team1.sets > 0 || match.liveScore.team2.sets > 0) && (
                                      <span className="text-lg sm:text-xl font-black text-slate-400 dark:text-slate-500">
                                        {match.liveScore.team2.sets} {match.liveScore.team2.sets <= 1 ? 'set' : 'sets'}
                                      </span>
                                    )}
                                  </div>
                                ) : null}
                              </div>
                            </div>
                            
                          </motion.div>
                        );
                      })}
                  </div>
                </div>
              )}

              {displayedSchedule.map((round, rIdx) => (
                <div key={round.id} className="space-y-6">
                  <div className="flex items-center gap-6 px-4">
                    <div className="bg-indigo-600 dark:bg-indigo-900 px-6 py-3 rounded-2xl flex items-center gap-4 shadow-xl shadow-indigo-600/20 border border-indigo-500/30">
                      <span className="w-10 h-10 bg-white/20 text-white rounded-xl flex items-center justify-center text-lg font-black backdrop-blur-sm border border-white/10 italic">R{rIdx + 1}</span>
                      <span className="text-lg font-black text-white uppercase tracking-[0.2em]">{round.name}</span>
                    </div>
                    <div className="h-0.5 flex-1 bg-gradient-to-r from-indigo-500/30 to-transparent rounded-full" />
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:gap-6 p-1">
                    {round.matches.map((match, mIdxInRound) => {
                      const team1 = teams.find(t => t.id === match.team1Id);
                      const team2 = teams.find(t => t.id === match.team2Id);
                      const isBye = !match.isReal;
                      const isAutomated = match.score === 'BYE' || match.score === 'Déplacé';
                      const isCompleted = !!(match.winnerId || match.score === 'Double Forfait');
                      const isSearched = !!(globalSearch && !isBye && (isTeamMatch(team1, globalSearch) || isTeamMatch(team2, globalSearch)));
                      
                      return (
                        <motion.div 
                          key={match.id}
                          id={`match-${match.id}`}
                          initial={{ opacity: 0, y: 30 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.5, delay: mIdxInRound * 0.1, ease: 'easeOut' }}
                          onClick={() => !isBye && handleMatchClick(match)}
                          className={`rounded-2xl sm:rounded-[2rem] p-3 sm:p-6 border-2 sm:border-[3px] transition-all duration-300 relative overflow-hidden group/card ${
                            isSearched ? '!border-amber-400 dark:!border-amber-500 scale-[1.03] shadow-[0_0_25px_rgba(245,158,11,0.6)] ring-4 ring-amber-400/80 animate-pulse z-30' : ''
                          } ${
                            isBye ? 'bg-white dark:bg-slate-900 opacity-50 grayscale cursor-not-allowed border-slate-100 dark:border-slate-800' :
                            isCompleted ? 'bg-slate-100/40 dark:bg-slate-800/20 border-slate-200/50 dark:border-slate-700/30 opacity-60 hover:opacity-100 mix-blend-luminosity hover:mix-blend-normal cursor-pointer shadow-none hover:shadow-xl hover:-translate-y-1' :
                            !isSearched ? ('bg-white dark:bg-slate-900 shadow-xl border-slate-50 dark:border-slate-800 hover:border-indigo-400 hover:shadow-2xl hover:-translate-y-1 cursor-pointer ' + (isAutomated ? '!border-amber-400 dark:!border-amber-500/50' : '')) : ''
                          }`}
                        >
                           {/* Decorative number */}
                           <div className="absolute -right-2 -bottom-2 sm:-right-4 sm:-bottom-4 text-5xl sm:text-[6rem] font-black text-slate-100 dark:text-slate-800/10 select-none pointer-events-none group-hover/card:scale-105 transition-transform duration-500 italic">
                              {mIdxInRound + 1}
                           </div>

                          {/* Round & Type Indicators */}
                          <div className="absolute left-2 top-2 sm:left-6 sm:top-6 flex flex-col sm:flex-row items-start sm:items-center gap-1 sm:gap-2 z-20">
                            {/* Round Indicator */}
                            <div className="bg-amber-500 text-white px-2 py-0.5 sm:px-3 sm:py-1 rounded-lg sm:rounded-xl text-[8px] sm:text-[10px] font-black uppercase tracking-widest shadow-md sm:shadow-xl shadow-amber-500/40 flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                              <span className="hidden sm:inline">Tour</span> {getGlobalRound(match) + 1}
                            </div>
                            
                            {/* Type Badge */}
                            <div className={`px-2 sm:px-4 py-0.5 sm:py-1 rounded-lg sm:rounded-xl text-[8px] sm:text-[10px] font-black uppercase tracking-[0.1em] shadow-md sm:shadow-lg ${match.type === 'main' ? 'bg-indigo-600 text-white shadow-indigo-600/30 italic' : 'bg-slate-800 text-slate-200 shadow-slate-900/40'}`}>
                              {match.type === 'main' ? 'Prin.' : 'Class.'}
                            </div>
                          </div>

                          {/* Top Right Action Buttons */}
                          {team1 && team2 && !isBye && (
                            <div className="absolute top-2 right-2 sm:top-6 sm:right-6 flex flex-col items-end gap-1 sm:gap-1.5 z-20">
                              <div className="flex flex-row items-center gap-1 focus-within:z-30">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenPosterCreator(match);
                                  }}
                                  className="p-1.5 bg-gradient-to-r from-purple-600 to-pink-500 hover:from-purple-500 hover:to-pink-400 active:scale-95 text-white rounded-lg shadow-md hover:shadow-lg transition-all flex items-center justify-center cursor-pointer"
                                  title="Générer l'affiche Story Instagram/WhatsApp (Néon)"
                                >
                                  <Camera className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenWalkOnPresenter(match);
                                  }}
                                  className="p-1.5 bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 active:scale-95 text-white rounded-lg shadow-md hover:shadow-lg transition-all flex items-center justify-center cursor-pointer border border-indigo-400/20 shadow-indigo-600/20"
                                  title="Mode Entrée des Stars (Walk-On Presentation) 🌟"
                                >
                                  <Sparkles className="w-3.5 h-3.5 text-cyan-200" />
                                </button>
                              </div>
                              
                              {/* Status Badges Container - Now horizontal */}
                              <div className="flex flex-row items-center justify-end gap-1 sm:gap-1.5">
                                {/* Live Badge */}
                                {match.liveScore && !match.winnerId && (
                                  <div className="flex items-center gap-1 bg-red-500 text-white px-1.5 sm:px-2 py-0.5 rounded-lg text-[8px] sm:text-[9px] font-black uppercase tracking-wider shadow-sm shadow-red-500/20 animate-pulse ring-1 ring-white/10">
                                    <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 bg-white rounded-full"></span>
                                    Live
                                  </div>
                                )}
                                {/* Real-time Status Badge */}
                                {!match.winnerId && match.matchStatus && ['called', 'warming_up', 'in_progress'].includes(match.matchStatus) && match.score !== 'Double Forfait' && (
                                  <div className={`flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-lg text-[8px] sm:text-[9px] font-black uppercase tracking-wider shadow-sm whitespace-nowrap border ${
                                    match.matchStatus === 'called' ? 'bg-amber-100 text-amber-700 border-amber-300' :
                                    match.matchStatus === 'warming_up' ? 'bg-orange-500 text-white border-orange-400' :
                                    'bg-emerald-500 text-white border-emerald-400'
                                  }`}>
                                    {match.matchStatus === 'called' ? 'Appelés' : 
                                     match.matchStatus === 'warming_up' ? 'Échauffement' : 
                                     'En Cours'}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}


                          <div className="mt-8 sm:mt-12 mb-4 sm:mb-6 flex flex-col items-center gap-2">
                            {!isSpectator && !isBye && (
                              <button 
                                onClick={(e) => { e.stopPropagation(); moveMatchSchedule(match.id, 'up'); }}
                                className="p-1 bg-slate-100/80 dark:bg-slate-800/80 text-slate-400 hover:text-emerald-500 rounded-full hover:bg-emerald-50 transition-all active:scale-125 border border-slate-200 dark:border-slate-700 z-30"
                                title="Monter"
                              >
                                <ChevronUp className="w-3 h-3 sm:w-4 sm:h-4" />
                              </button>
                            )}
                            <div className="flex items-center justify-center gap-2 sm:gap-4 px-2 w-full">
                              {!isSpectator && !isBye && (
                                <button 
                                  onClick={(e) => { e.stopPropagation(); moveMatchSchedule(match.id, 'left'); }}
                                  className="p-1.5 sm:p-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 rounded-xl transition-all active:scale-125 border border-indigo-200/50 dark:border-indigo-800/50 shadow-sm z-30"
                                  title="Avancer"
                                >
                                  <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                                </button>
                              )}
                              <div className="flex-1 max-w-[200px] sm:max-w-[320px] text-[10px] sm:text-xs font-black text-white dark:text-slate-900 uppercase tracking-widest bg-indigo-600 dark:bg-indigo-300 px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl shadow-lg shadow-indigo-600/20 border-b-2 border-indigo-700 dark:border-indigo-400 text-center leading-tight">
                                {getMatchStageLabel(match)}
                              </div>
                              {!isSpectator && !isBye && (
                                <button 
                                  onClick={(e) => { e.stopPropagation(); moveMatchSchedule(match.id, 'right'); }}
                                  className="p-1.5 sm:p-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 rounded-xl transition-all active:scale-125 border border-indigo-200/50 dark:border-indigo-800/50 shadow-sm z-30"
                                  title="Reculer"
                                >
                                  <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                                </button>
                              )}
                            </div>
                            {!isSpectator && !isBye && (
                              <button 
                                onClick={(e) => { e.stopPropagation(); moveMatchSchedule(match.id, 'down'); }}
                                className="p-1 bg-slate-100/80 dark:bg-slate-800/80 text-slate-400 hover:text-rose-500 rounded-full hover:bg-rose-50 transition-all active:scale-125 border border-slate-200 dark:border-slate-700 z-30"
                                title="Descendre"
                              >
                                <ChevronDown className="w-3 h-3 sm:w-4 sm:h-4" />
                              </button>
                            )}
                          </div>

                          <div className="space-y-2 sm:space-y-4 relative z-10">
                            {[team1, team2].map((team, idx) => (
                              <React.Fragment key={idx}>
                                <div className={`p-2 sm:p-4 rounded-xl sm:rounded-[1.5rem] flex items-center gap-2 sm:gap-4 transition-all border sm:border-2 ${match.winnerId && match.winnerId === team?.id ? 'bg-emerald-500 border-emerald-400 text-white shadow-md sm:shadow-lg shadow-emerald-500/20' : 'bg-slate-50 dark:bg-slate-800 border-slate-100 dark:border-slate-700/50 text-slate-900 dark:text-slate-100 shadow-sm'}`}>
                                  {/* Left margin equivalent - Status Dot or Avatar */}
                                  <div className="w-8 sm:w-12 flex justify-center shrink-0">
                                    {team?.photoUrl ? (
                                      <img src={team.photoUrl} alt="" className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg object-cover border border-white/20 shadow-lg" />
                                    ) : (
                                      <div className={`w-1.5 h-1.5 sm:w-2.5 sm:h-2.5 rounded-full shrink-0 ${match.winnerId && match.winnerId === team?.id ? 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'bg-slate-300 dark:bg-slate-600'}`} />
                                    )}
                                  </div>

                                  {/* Centered Name Container */}
                                  <div className="flex-1 text-center min-w-0">
                                    <span className="font-bold text-sm sm:text-lg leading-tight block break-words">
                                      {team?.name || (
                                        <span className="text-slate-400 animate-pulse italic">Attente...</span>
                                      )}
                                    </span>
                                  </div>

                                  {/* Right margin equivalent - Seed and Checkmark */}
                                  <div className="w-8 sm:w-16 flex justify-end items-center gap-1 sm:gap-2 shrink-0">
                                    {team?.seed && (
                                      <span className={`text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-wider ${match.winnerId && match.winnerId === team?.id ? 'bg-white/20 text-white' : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400'}`}>
                                        #{team.seed}
                                      </span>
                                    )}
                                    {match.winnerId && match.winnerId === team?.id && (
                                      <CheckCircle2 className="w-4 h-4 sm:w-6 sm:h-6 text-white" />
                                    )}
                                  </div>
                                </div>
                                 {idx === 0 && (
                                   <div className="flex items-center justify-center w-full my-4 p-2 sm:px-2 sm:py-3 bg-slate-50/50 dark:bg-slate-900/20 rounded-2xl border border-slate-100/50 dark:border-slate-800/50 shadow-sm gap-4 sm:gap-8">
                                       <div className="flex items-center gap-1.5 shrink-0">
                                         {match.time && (
                                           <div 
                                             className={`flex items-center gap-1.5 bg-slate-900 dark:bg-slate-800 text-white px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl text-[10px] sm:text-xs shadow-md border-b-2 border-slate-700 ${!isSpectator ? 'cursor-pointer hover:bg-slate-700 transition-all' : ''}`}
                                             onClick={(e) => {
                                               if (!isSpectator) {
                                                 e.stopPropagation();
                                                 setTimeEditModal({ matchId: match.id, time: match.time || '' });
                                               }
                                             }}
                                           >
                                             <Clock className="w-3 h-3 text-amber-400" />
                                             <span className="font-black tracking-tight text-white">{match.time}</span>
                                           </div>
                                         )}
                                       </div>
                                       
                                       <div className="px-3 py-1 rounded-full bg-slate-100/50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-700 shadow-sm">
                                         <span className="text-[10px] sm:text-xs font-black text-slate-400 dark:text-slate-500 tracking-widest italic uppercase">VS</span>
                                       </div>
                                       
                                       <div className="flex items-center gap-1.5 shrink-0">
                                         {match.court && (
                                           <div className="flex items-center gap-1.5 bg-sky-500 text-white px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl border-b-2 border-sky-600 text-[10px] sm:text-xs shadow-md font-black italic">
                                             <MapPin className="w-3 h-3 text-sky-100" />
                                             <span className="uppercase tracking-tight text-white">{match.court}</span>
                                           </div>
                                         )}
                                       </div>
                                   </div>
                                 )}
                              </React.Fragment>
                            ))}
                          </div>

                          {/* Prediction Stats Bar */}
                          {!isBye && !isCompleted && (() => {
                            const stats = getMatchPredictionStats(match.id, match.team1Id, match.team2Id);
                            return (
                              <div className="mt-4 pt-4 border-t border-dashed border-slate-200 dark:border-slate-800 flex flex-col gap-1.5 font-sans relative z-30">
                                <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-wider text-slate-400">
                                  <span>Préféré par le public :</span>
                                  <span className="text-amber-500 font-bold">{stats ? `${stats.total} vote(s)` : '0 vote'}</span>
                                </div>
                                <div className="relative w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                                  {stats ? (
                                    <>
                                      <div className="bg-indigo-500 h-full transition-all" style={{ width: `${stats.pct1}%` }} />
                                      <div className="bg-sky-500 h-full transition-all" style={{ width: `${stats.pct2}%` }} />
                                    </>
                                  ) : (
                                    <div className="w-full bg-slate-200 dark:bg-slate-700 h-full" />
                                  )}
                                </div>
                                <div className="flex justify-between items-center text-xs font-bold text-slate-500 dark:text-slate-400 mt-1">
                                  <span className="text-indigo-500 font-black">{stats ? `${stats.pct1}%` : '50%'}</span>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveTab('predictions');
                                    }}
                                    className="text-[10px] font-black bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500 hover:text-white px-3 py-1 rounded-xl border border-indigo-500/20 active:scale-95 transition-all uppercase"
                                  >
                                    {stats?.userVotedTeamId ? 'Modifier vote 🎯' : 'Voter 🎯'}
                                  </button>
                                  <span className="text-sky-500 font-black">{stats ? `${stats.pct2}%` : '50%'}</span>
                                </div>
                              </div>
                            );
                          })()}

                          {/* Match UI Content */}
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              ))}
              </div>
              )}
            </motion.div>
          ) : activeTab === 'bracket' ? (
            <motion.div 
              key="bracket"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col gap-24 relative"
            >
              {mainRounds.length > 0 && mainRounds[0].length > 0 && (
                <div id="bracket-view" className={`overflow-x-auto drag-to-scroll pb-8 relative z-10 print:break-after-page ${bracketFormat === 'poules' ? 'order-3 pt-8 border-t border-black/5 dark:border-white/5' : 'order-1'}`}>
                  <div className="inline-flex items-center gap-4 mb-8 bg-slate-800 pr-6 rounded-2xl shadow-sm">
                    <div className="w-12 h-12 bg-slate-800 rounded-2xl flex items-center justify-center transform transition-transform hover:scale-105">
                      <img src="https://i.postimg.cc/0jjwhYMz/20260324-101049.png" alt="Icon" className="h-12 w-auto -rotate-45 object-contain" referrerPolicy="no-referrer" />
                    </div>
                    <h2 className="text-3xl font-black tracking-tight text-white flex items-center gap-4 py-2">
                      {bracketFormat === 'poules' ? 'Phase Finale' : 'Tableau Principal'}
                    </h2>
                  </div>
                  
                  <div className="inline-flex min-w-full p-4 bracket-container">
                  {mainRounds.map((roundMatches, rIdx) => {
                    // Calculate how many rounds are left after this one
                    let roundsLeft = mainRounds.length - 1 - rIdx;

                    let roundName = `Tour ${rIdx + 1}`;
                    if (roundsLeft === 0) roundName = 'Finale';
                    else if (roundsLeft === 1) roundName = 'Demi-Finales';
                    else if (roundsLeft === 2) roundName = '1/4 de finale';
                    else if (roundsLeft === 3) roundName = '1/8 de finale';
                    else if (roundsLeft === 4) roundName = '1/16 de finale';
                    else if (roundsLeft === 5) roundName = '1/32 de finale';

                    return (
                      <div key={rIdx} className="flex flex-col min-w-[320px] print:min-w-[150px] print:flex-1">
                        <div className="flex items-center gap-2 mb-4 px-2 h-8">
                          <span className="w-6 h-6 bg-gray-900 text-white text-[10px] font-bold flex items-center justify-center rounded-lg">
                            {rIdx + 1}
                          </span>
                          <h3 className="text-sm font-black uppercase tracking-widest text-gray-800 dark:text-gray-200">
                            {roundName}
                          </h3>
                        </div>
                        
                        <div className="flex flex-col flex-1">
                          {roundMatches.map((match, mIdx) => {
                            const team1 = teams.find(t => t.id === match.team1Id);
                            const team2 = teams.find(t => t.id === match.team2Id);
                            const isBye = !match.isReal;
                            const isAutomated = match.score === 'BYE' || match.score === 'Déplacé';
                            
                            const getTeamStatus = (teamId?: string) => {
                              if (!teamId) return 'pending';
                              if (match.score === 'Double Forfait') return 'eliminated';
                              if (!match.winnerId) return 'pending';
                              return match.winnerId === teamId ? 'qualified' : 'eliminated';
                            };

                            const status1 = getTeamStatus(team1?.id);
                            const status2 = getTeamStatus(team2?.id);
                            const isSearched = !!(globalSearch && !isBye && (isTeamMatch(team1, globalSearch) || isTeamMatch(team2, globalSearch)));

                            return (
                              <div key={match.id} className={`flex-1 flex flex-col justify-center relative py-4 pr-8 pl-10 transition-all ${isSearched ? 'z-[100]' : ''}`}>
                                {/* Side Indicator */}
                                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-8 flex flex-col items-center justify-center">
                                  <div className={`w-1.5 h-16 rounded-full ${match.winnerId ? 'bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.6)]' : 'bg-slate-200 dark:bg-slate-700'}`} />
                                </div>
                                <div className="relative group/match z-10">
                                  <div 
                                    onClick={() => !isBye && handleMatchClick(match)}
                                    className={`bg-white dark:bg-slate-800 rounded-2xl shadow-md hover:shadow-lg border transition-all duration-300 overflow-hidden ${isBye ? 'opacity-50 grayscale cursor-not-allowed' : 'cursor-pointer'} ${isAutomated ? 'border-amber-300 dark:border-amber-500/50 shadow-amber-100/50 dark:shadow-none' : match.winnerId ? 'border-emerald-300 dark:border-emerald-500/50 shadow-emerald-100/50 dark:shadow-none' : 'border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-500'} ${isSearched ? '!border-amber-400 dark:!border-amber-500 scale-[1.03] shadow-[0_0_25px_rgba(245,158,11,0.6)] ring-4 ring-amber-400/80 animate-pulse' : ''}`}
                                  >
                                    <div className="bg-slate-900 px-3 py-3 flex flex-col items-center justify-center border-b border-slate-800 shadow-inner relative overflow-hidden">
                                      {/* Subtle background pattern or glow for more contrast */}
                                      <div className="absolute inset-0 bg-indigo-500/5" />
                                      <div className="text-[10px] sm:text-[11px] font-black text-indigo-400 uppercase tracking-[0.2em] text-center mb-1 drop-shadow-sm relative z-10 px-16">{getMatchStageLabel(match)}</div>
                                      {team1 && team2 && !isBye && (
                                        <div className="absolute right-2 top-2 flex items-center gap-1 z-20">
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleOpenPosterCreator(match);
                                            }}
                                            className="bg-gradient-to-r from-purple-600 to-pink-500 text-white p-1 rounded-lg hover:from-purple-500 hover:to-pink-400 active:scale-95 transition-all shadow-md hover:shadow-lg cursor-pointer flex items-center justify-center"
                                            title="Générer l'affiche Story Instagram/WhatsApp (Néon)"
                                          >
                                            <Camera className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleOpenWalkOnPresenter(match);
                                            }}
                                            className="bg-gradient-to-r from-indigo-600 to-cyan-500 text-white p-1 rounded-lg hover:from-indigo-500 hover:to-cyan-400 active:scale-95 transition-all shadow-md hover:shadow-lg cursor-pointer flex items-center justify-center border border-indigo-400/20"
                                            title="Mode Entrée des Stars (Walk-On Presentation) 🌟"
                                          >
                                            <Sparkles className="w-3.5 h-3.5 text-cyan-200" />
                                          </button>
                                        </div>
                                      )}
                                      {(match.time || match.court) && (
                                        <div className="flex items-center gap-3 mt-1.5 relative z-10">
                                          {match.time && (
                                            <span className="text-[10px] sm:text-[11px] font-black text-slate-100 tracking-tight flex items-center gap-1.5">
                                              <Clock className="w-3 h-3 text-amber-400" />
                                              {match.time}
                                            </span>
                                          )}
                                          {match.court && (
                                            <span className="text-[10px] sm:text-[11px] font-black text-sky-400 tracking-tight flex items-center gap-1.5 bg-sky-950/50 px-2 py-0.5 rounded-md border border-sky-900/50">
                                              <MapPin className="w-3 h-3" />
                                              {match.court}
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                {/* Team 1 */}
                                <div 
                                  onClick={(e) => {
                                    if (team1) {
                                      e.stopPropagation();
                                      handleMatchClick(match);
                                    }
                                  }}
                                  className={`p-4 flex items-center justify-between transition-all duration-300 ${status1 === 'qualified' ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white' : status1 === 'eliminated' ? 'bg-slate-100 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'}`}
                                >
                                  <div className="flex items-center gap-3 overflow-hidden">
                                    {team1 && team1.photoUrl ? (
                                      <img src={team1.photoUrl} alt="" className={`shrink-0 w-6 h-6 rounded-full object-cover shadow-sm ${status1 === 'eliminated' ? 'opacity-50 grayscale' : ''}`} />
                                    ) : (
                                      <div className={`shrink-0 w-2 h-2 rounded-full transition-colors ${status1 === 'qualified' ? 'bg-white dark:bg-emerald-400 shadow-[0_0_8px_rgba(255,255,255,0.8)] dark:shadow-[0_0_8px_rgba(52,211,153,0.8)]' : status1 === 'eliminated' ? 'bg-slate-300 dark:bg-slate-600' : 'bg-slate-200 dark:bg-slate-600 group-hover/match:bg-emerald-300 dark:group-hover/match:bg-emerald-500'}`} />
                                    )}
                                    <span 
                                      className={`min-w-0 font-bold line-clamp-2 leading-tight break-words whitespace-normal text-[11px] sm:text-sm ${status1 === 'qualified' ? 'text-white' : status1 === 'eliminated' ? 'text-slate-400 dark:text-slate-500 line-through decoration-slate-300 dark:decoration-slate-600' : team1 ? 'text-slate-700 dark:text-slate-200' : 'text-slate-300 dark:text-slate-600 italic font-medium'}`}
                                      title={team1?.name || ''}
                                    >
                                      {team1?.name || 'En attente...'}
                                    </span>
                                    {team1 && renderRankBadge(team1.id)}
                                    {team1?.seed && <span className={`shrink-0 text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider ${status1 === 'qualified' ? 'bg-white/20 text-white' : status1 === 'eliminated' ? 'bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500' : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400'}`}>#{team1.seed}</span>}
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    {!match.winnerId && match.liveScore && (
                                      <div className="flex items-center gap-1">
                                        {(match.liveScore.team1.sets > 0 || match.liveScore.team2.sets > 0) && (
                                          <span className="w-3 text-center font-black text-slate-400 dark:text-slate-500 text-[10px]">{match.liveScore.team1.sets}</span>
                                        )}
                                        <span className="w-3 text-center font-black text-slate-800 dark:text-slate-100 text-[10px]">{match.liveScore.team1.games}</span>
                                        <span className="w-6 text-center font-black text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30 rounded py-0.5 text-[10px]">{match.liveScore.team1.points}</span>
                                      </div>
                                    )}
                                    {status1 === 'qualified' && <TennisBall className="w-6 h-6 text-yellow-300 drop-shadow-md" />}
                                  </div>
                                </div>

                                <div className="h-px bg-slate-100 dark:bg-slate-700 mx-4" />

                                {/* Team 2 */}
                                <div 
                                  onClick={(e) => {
                                    if (team2) {
                                      e.stopPropagation();
                                      handleMatchClick(match);
                                    }
                                  }}
                                  className={`p-4 flex items-center justify-between transition-all duration-300 ${status2 === 'qualified' ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white' : status2 === 'eliminated' ? 'bg-slate-100 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'}`}
                                >
                                  <div className="flex items-center gap-3 overflow-hidden">
                                    {team2 && team2.photoUrl ? (
                                      <img src={team2.photoUrl} alt="" className={`shrink-0 w-6 h-6 rounded-full object-cover shadow-sm ${status2 === 'eliminated' ? 'opacity-50 grayscale' : ''}`} />
                                    ) : (
                                      <div className={`shrink-0 w-2 h-2 rounded-full transition-colors ${status2 === 'qualified' ? 'bg-white dark:bg-emerald-400 shadow-[0_0_8px_rgba(255,255,255,0.8)] dark:shadow-[0_0_8px_rgba(52,211,153,0.8)]' : status2 === 'eliminated' ? 'bg-slate-300 dark:bg-slate-600' : 'bg-slate-200 dark:bg-slate-600 group-hover/match:bg-emerald-300 dark:group-hover/match:bg-emerald-500'}`} />
                                    )}
                                    <span 
                                      className={`min-w-0 font-bold line-clamp-2 leading-tight break-words whitespace-normal text-[11px] sm:text-sm ${status2 === 'qualified' ? 'text-white' : status2 === 'eliminated' ? 'text-slate-400 dark:text-slate-500 line-through decoration-slate-300 dark:decoration-slate-600' : team2 ? 'text-slate-700 dark:text-slate-200' : 'text-slate-300 dark:text-slate-600 italic font-medium'}`}
                                      title={team2?.name || ''}
                                    >
                                      {team2?.name || 'En attente...'}
                                    </span>
                                    {team2 && renderRankBadge(team2.id)}
                                    {team2?.seed && <span className={`shrink-0 text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider ${status2 === 'qualified' ? 'bg-white/20 text-white' : status2 === 'eliminated' ? 'bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500' : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400'}`}>#{team2.seed}</span>}
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    {!match.winnerId && match.liveScore && (
                                      <div className="flex items-center gap-1">
                                        {(match.liveScore.team1.sets > 0 || match.liveScore.team2.sets > 0) && (
                                          <span className="w-3 text-center font-black text-slate-400 dark:text-slate-500 text-[10px]">{match.liveScore.team2.sets}</span>
                                        )}
                                        <span className="w-3 text-center font-black text-slate-800 dark:text-slate-100 text-[10px]">{match.liveScore.team2.games}</span>
                                        <span className="w-6 text-center font-black text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30 rounded py-0.5 text-[10px]">{match.liveScore.team2.points}</span>
                                      </div>
                                    )}
                                    {status2 === 'qualified' && <TennisBall className="w-6 h-6 text-yellow-300 drop-shadow-md" />}
                                  </div>
                                </div>

                                {isBye && (
                                  <div className="bg-gradient-to-r from-emerald-400 to-teal-400 px-4 py-1.5 text-[10px] font-black text-white uppercase tracking-widest text-center shadow-inner">
                                    Exempté
                                  </div>
                                )}
                                {!isBye && match.score && (
                                  <div className={`bg-slate-50 dark:bg-slate-800/50 px-4 py-2 text-xs font-bold text-center border-t border-slate-100 dark:border-slate-700 ${match.score === 'Double Forfait' ? 'text-red-500 dark:text-red-400' : 'text-slate-600 dark:text-slate-400'}`}>
                                    {match.score}
                                  </div>
                                )}
                              </div>
                            </div>
                              
                              {rIdx < mainRounds.length - 1 && (
                                <>
                                  <div className={`absolute top-1/2 right-4 w-4 h-[3px] transition-colors duration-300 ${match.winnerId ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-slate-200 dark:bg-slate-700'}`} />
                                  <div className={`absolute right-4 w-[3px] transition-colors duration-300 ${match.winnerId ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-slate-200 dark:bg-slate-700'} ${mIdx % 2 === 0 ? 'top-1/2 bottom-0' : 'top-0 bottom-1/2'}`} />
                                  {mIdx % 2 === 0 && (
                                    <div className={`absolute -bottom-[1.5px] right-0 w-4 h-[3px] transition-colors duration-300 ${(match.winnerId || roundMatches[mIdx+1]?.winnerId) ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-slate-200 dark:bg-slate-700'}`} />
                                  )}
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>
              )}

              {/* Consolation Matches */}
              {consolationTrees.length > 0 && (
                <div className={`pt-8 border-t border-black/5 space-y-16 print:break-before-page print:break-inside-avoid ${bracketFormat === 'poules' ? 'order-4' : 'order-2'}`}>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4">
                    <div className="inline-flex items-center gap-4 bg-amber-600 pr-6 rounded-2xl shadow-sm">
                      <div className="w-12 h-12 bg-amber-600 rounded-2xl flex items-center justify-center transform transition-transform hover:scale-105">
                        <img src="https://i.postimg.cc/0jjwhYMz/20260324-101049.png" alt="Icon" className="h-12 w-auto -rotate-45 object-contain" referrerPolicy="no-referrer" crossOrigin="anonymous" />
                      </div>
                      <h2 className="text-3xl font-black tracking-tight text-white flex items-center gap-4 py-2">
                        Matchs de Classement / Barrages
                      </h2>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => exportToImage('consolation-trees-view', 'Tournoi-Classement')}
                        disabled={isExporting}
                        className="p-2.5 rounded-xl text-emerald-500 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-colors disabled:opacity-50" 
                        title="Exporter les matchs de classement en image (WhatsApp)"
                      >
                        <Camera className="w-5 h-5" />
                      </button>
                      {has5TeamBracket && hasSelectedBye && consolationFormat === 'barrage' && (
                        <button
                          onClick={() => {
                            const realR0Matches = matches.filter(m => m.type === 'main' && m.round === 0 && !(m.score === 'BYE' && !m.team1Id && !m.team2Id));
                            const allFinished = realR0Matches.every(m => m.winnerId || m.score === 'Double Forfait' || m.score === 'Ex-æquo / Non-joué' || m.score === 'Déplacé');
                            if (!allFinished) {
                              alert("Veuillez terminer tous les matchs du premier tour avant de modifier l'équipe exemptée.");
                              return;
                            }
                            const loserTeams = realR0Matches.map(m => teams.find(t => t.id === (m.winnerId === m.team1Id ? m.team2Id : m.team1Id))).filter(Boolean) as Team[];
                            setByeSelectionState({ isOpen: true, losers: loserTeams });
                          }}
                          className="px-4 py-2 bg-amber-100 text-amber-700 rounded-lg text-sm font-medium hover:bg-amber-200 transition-colors"
                        >
                          Modifier l'équipe exemptée
                        </button>
                      )}
                    </div>
                  </div>
                  
                  <div id="consolation-trees-view" className="space-y-16">
                    {consolationTrees.map((tree, treeIdx) => (
                      <div key={treeIdx} className="overflow-x-auto drag-to-scroll pb-8 bg-slate-100 dark:bg-slate-950">
                        <h3 className="text-lg font-bold text-amber-700 mb-6 px-4">{tree.name}</h3>
                      <div className="inline-flex min-w-full p-4 bracket-container">
                        {tree.matches.map((roundMatches, rIdx) => {
                          // Calculate how many rounds are left after this one
                          let roundsLeft = tree.matches.length - 1 - rIdx;

                          let roundName = `Tour ${rIdx + 1}`;
                          if (roundMatches.some(m => m.classificationRank?.startsWith('Barrages'))) {
                            roundName = 'Barrages';
                          } else if (roundsLeft === 0) {
                            roundName = 'Finale';
                          } else if (roundsLeft === 1) {
                            roundName = 'Demi-Finales';
                          } else if (roundsLeft === 2) {
                            roundName = '1/4 de finale';
                          }

                          return (
                            <div key={rIdx} className="flex flex-col min-w-[320px] print:min-w-[150px] print:flex-1">
                              <div className="flex items-center gap-2 mb-4 px-2 h-8">
                                <span className="w-6 h-6 bg-amber-100 text-amber-700 text-[10px] font-bold flex items-center justify-center rounded-lg">
                                  {rIdx + 1}
                                </span>
                                <h4 className="text-sm font-black uppercase tracking-widest text-gray-800 dark:text-gray-200">
                                  {roundName}
                                </h4>
                              </div>
                              
                              <div className="flex flex-col flex-1">
                                {roundMatches.map((match, mIdx) => {
                                  const team1 = teams.find(t => t.id === match.team1Id);
                                  const team2 = teams.find(t => t.id === match.team2Id);
                                  const isBye = !match.isReal;
                                  const isAutomated = match.score === 'BYE' || match.score === 'Déplacé';
                                  
                                  const getTeamStatus = (teamId?: string) => {
                                    if (!teamId) return 'pending';
                                    if (match.score === 'Double Forfait') return 'eliminated';
                                    if (!match.winnerId) return 'pending';
                                    return match.winnerId === teamId ? 'qualified' : 'eliminated';
                                  };

                                  const status1 = getTeamStatus(team1?.id);
                                  const status2 = getTeamStatus(team2?.id);
                                  const isSearched = !!(globalSearch && !isBye && (isTeamMatch(team1, globalSearch) || isTeamMatch(team2, globalSearch)));

                                  return (
                                    <div key={match.id} className={`flex-1 flex flex-col justify-center relative py-4 pr-8 pl-10 transition-all ${isSearched ? 'z-[100]' : ''}`}>
                                      {/* Side Indicator */}
                                      <div className="absolute left-0 top-1/2 -translate-y-1/2 w-8 flex flex-col items-center justify-center">
                                        <div className={`w-1.5 h-16 rounded-full ${match.winnerId ? 'bg-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.6)]' : 'bg-slate-200 dark:bg-slate-700'}`} />
                                      </div>
                                      <div className="relative group/match z-10">
                                        <div 
                                          onClick={() => !isBye && handleMatchClick(match)}
                                          className={`bg-white dark:bg-slate-800 rounded-2xl shadow-md hover:shadow-lg border transition-all duration-300 overflow-hidden ${isBye ? 'opacity-50 grayscale cursor-not-allowed' : 'cursor-pointer'} ${isAutomated ? 'border-amber-300 dark:border-amber-500/50 shadow-amber-100/50 dark:shadow-none' : match.winnerId ? 'border-amber-300 dark:border-amber-500/50 shadow-amber-100/50 dark:shadow-none' : 'border-slate-200 dark:border-slate-700 hover:border-amber-400 dark:hover:border-amber-500'} ${isSearched ? '!border-amber-400 dark:!border-amber-500 scale-[1.03] shadow-[0_0_25px_rgba(245,158,11,0.6)] ring-4 ring-amber-400/80 animate-pulse' : ''}`}
                                        >
                                          <div className="bg-slate-900 px-3 py-3 flex flex-col items-center justify-center border-b border-slate-800 shadow-inner relative overflow-hidden">
                                            {/* Subtle background glow */}
                                            <div className="absolute inset-0 bg-amber-500/5" />
                                            <div className="text-[10px] sm:text-[11px] font-black text-amber-400 uppercase tracking-[0.2em] text-center mb-1 drop-shadow-sm relative z-10 px-16">{getMatchStageLabel(match)}</div>
                                            {team1 && team2 && !isBye && (
                                              <div className="absolute right-2 top-2 flex items-center gap-1 z-20">
                                                <button
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleOpenPosterCreator(match);
                                                  }}
                                                  className="bg-gradient-to-r from-purple-600 to-pink-500 text-white p-1 rounded-lg hover:from-purple-500 hover:to-pink-400 active:scale-95 transition-all shadow-md hover:shadow-lg cursor-pointer flex items-center justify-center"
                                                  title="Générer l'affiche Story Instagram/WhatsApp (Néon)"
                                                >
                                                  <Camera className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleOpenWalkOnPresenter(match);
                                                  }}
                                                  className="bg-gradient-to-r from-indigo-600 to-cyan-500 text-white p-1 rounded-lg hover:from-indigo-500 hover:to-cyan-400 active:scale-95 transition-all shadow-md hover:shadow-lg cursor-pointer flex items-center justify-center border border-indigo-400/20"
                                                  title="Mode Entrée des Stars (Walk-On Presentation) 🌟"
                                                >
                                                  <Sparkles className="w-3.5 h-3.5 text-cyan-200" />
                                                </button>
                                              </div>
                                            )}
                                            {(match.time || match.court) && (
                                              <div className="flex items-center gap-3 mt-1.5 relative z-10">
                                                {match.time && (
                                                  <span className="text-[10px] sm:text-[11px] font-black text-slate-100 tracking-tight flex items-center gap-1.5">
                                                    <Clock className="w-3 h-3 text-amber-500" />
                                                    {match.time}
                                                  </span>
                                                )}
                                                {match.court && (
                                                  <span className="text-[10px] sm:text-[11px] font-black text-sky-400 tracking-tight flex items-center gap-1.5 bg-sky-950/50 px-2 py-0.5 rounded-md border border-sky-900/50">
                                                    <MapPin className="w-3 h-3" />
                                                    {match.court}
                                                  </span>
                                                )}
                                              </div>
                                            )}
                                          </div>
                                      {/* Team 1 */}
                                      <div 
                                        onClick={(e) => {
                                          if (team1) {
                                            e.stopPropagation();
                                            handleMatchClick(match);
                                          }
                                        }}
                                        className={`p-4 flex items-center justify-between transition-all duration-300 ${status1 === 'qualified' ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-white' : status1 === 'eliminated' ? 'bg-slate-100 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'}`}
                                      >
                                        <div className="flex items-center gap-3 overflow-hidden">
                                          {team1 && team1.photoUrl ? (
                                            <img src={team1.photoUrl} alt="" className={`shrink-0 w-6 h-6 rounded-full object-cover shadow-sm ${status1 === 'eliminated' ? 'opacity-50 grayscale' : ''}`} />
                                          ) : (
                                            <div className={`shrink-0 w-2 h-2 rounded-full transition-colors ${status1 === 'qualified' ? 'bg-white dark:bg-amber-400 shadow-[0_0_8px_rgba(255,255,255,0.8)] dark:shadow-[0_0_8px_rgba(251,191,36,0.8)]' : status1 === 'eliminated' ? 'bg-slate-300 dark:bg-slate-600' : 'bg-slate-200 dark:bg-slate-600 group-hover/match:bg-amber-300 dark:group-hover/match:bg-amber-500'}`} />
                                          )}
                                          <span className={`min-w-0 font-bold line-clamp-2 leading-tight break-words whitespace-normal text-[11px] sm:text-sm ${status1 === 'qualified' ? 'text-white' : status1 === 'eliminated' ? 'text-slate-400 dark:text-slate-500 line-through decoration-slate-300 dark:decoration-slate-600' : team1 ? 'text-slate-700 dark:text-slate-200' : 'text-slate-300 dark:text-slate-600 italic font-medium'}`}>
                                            {team1?.name || 'En attente...'}
                                          </span>
                                          {team1 && renderRankBadge(team1.id)}
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                          {!match.winnerId && match.liveScore && (
                                            <div className="flex items-center gap-1.5 ml-2">
                                              {(match.liveScore.team1.sets > 0 || match.liveScore.team2.sets > 0) && (
                                                <span className="w-4 text-center font-bold text-slate-400 dark:text-slate-500">{match.liveScore.team1.sets}</span>
                                              )}
                                              <span className="w-4 text-center font-black text-slate-800 dark:text-slate-100">{match.liveScore.team1.games}</span>
                                              <span className="w-6 text-center font-black text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30 rounded py-0.5 text-[10px]">{match.liveScore.team1.points}</span>
                                            </div>
                                          )}
                                          {status1 === 'qualified' && <TennisBall className="w-6 h-6 text-yellow-300 drop-shadow-md" />}
                                        </div>
                                      </div>

                                      <div className="h-px bg-slate-100 dark:bg-slate-700 mx-4" />

                                      {/* Team 2 */}
                                      <div 
                                        onClick={(e) => {
                                          if (team2) {
                                            e.stopPropagation();
                                            handleMatchClick(match);
                                          }
                                        }}
                                        className={`p-4 flex items-center justify-between transition-all duration-300 ${status2 === 'qualified' ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-white' : status2 === 'eliminated' ? 'bg-slate-100 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'}`}
                                      >
                                        <div className="flex items-center gap-3 overflow-hidden">
                                          {team2 && team2.photoUrl ? (
                                            <img src={team2.photoUrl} alt="" className={`shrink-0 w-6 h-6 rounded-full object-cover shadow-sm ${status2 === 'eliminated' ? 'opacity-50 grayscale' : ''}`} />
                                          ) : (
                                            <div className={`shrink-0 w-2 h-2 rounded-full transition-colors ${status2 === 'qualified' ? 'bg-white dark:bg-amber-400 shadow-[0_0_8px_rgba(255,255,255,0.8)] dark:shadow-[0_0_8px_rgba(251,191,36,0.8)]' : status2 === 'eliminated' ? 'bg-slate-300 dark:bg-slate-600' : 'bg-slate-200 dark:bg-slate-600 group-hover/match:bg-amber-300 dark:group-hover/match:bg-amber-500'}`} />
                                          )}
                                          <span className={`min-w-0 font-bold line-clamp-2 leading-tight break-words whitespace-normal text-[11px] sm:text-sm ${status2 === 'qualified' ? 'text-white' : status2 === 'eliminated' ? 'text-slate-400 dark:text-slate-500 line-through decoration-slate-300 dark:decoration-slate-600' : team2 ? 'text-slate-700 dark:text-slate-200' : 'text-slate-300 dark:text-slate-600 italic font-medium'}`}>
                                            {team2?.name || 'En attente...'}
                                          </span>
                                          {team2 && renderRankBadge(team2.id)}
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                          {!match.winnerId && match.liveScore && (
                                            <div className="flex items-center gap-1.5 ml-2">
                                              {(match.liveScore.team1.sets > 0 || match.liveScore.team2.sets > 0) && (
                                                <span className="w-4 text-center font-bold text-slate-400 dark:text-slate-500">{match.liveScore.team2.sets}</span>
                                              )}
                                              <span className="w-4 text-center font-black text-slate-800 dark:text-slate-100">{match.liveScore.team2.games}</span>
                                              <span className="w-6 text-center font-black text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30 rounded py-0.5 text-[10px]">{match.liveScore.team2.points}</span>
                                            </div>
                                          )}
                                          {status2 === 'qualified' && <TennisBall className="w-6 h-6 text-yellow-300 drop-shadow-md" />}
                                        </div>
                                      </div>

                                      {isBye && (
                                        <div className="bg-gradient-to-r from-amber-300 to-orange-300 px-4 py-1.5 text-[10px] font-black text-white uppercase tracking-widest text-center shadow-inner">
                                          Exempté
                                        </div>
                                      )}
                                      {!isBye && match.score && (
                                        <div className={`bg-slate-50 dark:bg-slate-800/50 px-4 py-2 text-xs font-bold text-center border-t border-slate-100 dark:border-slate-700 ${match.score === 'Double Forfait' ? 'text-red-500 dark:text-red-400' : 'text-slate-600 dark:text-slate-400'}`}>
                                          {match.score}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  
                                  {rIdx < tree.matches.length - 1 && (
                                      <>
                                        <div className={`absolute top-1/2 right-4 w-4 h-[3px] transition-colors duration-300 ${match.winnerId ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]' : 'bg-slate-200 dark:bg-slate-700'}`} />
                                        <div className={`absolute right-4 w-[3px] transition-colors duration-300 ${match.winnerId ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]' : 'bg-slate-200 dark:bg-slate-700'} ${mIdx % 2 === 0 ? 'top-1/2 bottom-0' : 'top-0 bottom-1/2'}`} />
                                        {mIdx % 2 === 0 && (
                                          <div className={`absolute -bottom-[1.5px] right-0 w-4 h-[3px] transition-colors duration-300 ${(match.winnerId || roundMatches[mIdx+1]?.winnerId) ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]' : 'bg-slate-200 dark:bg-slate-700'}`} />
                                        )}
                                      </>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  </div>
                </div>
              )}

              {/* Poules */}
              {poules.length > 0 && (
                <div className={`pt-8 border-t border-black/5 space-y-16 print:break-before-page print:break-inside-avoid ${bracketFormat === 'poules' ? 'order-2' : 'order-3'}`}>
                  <div className="flex items-center gap-4 mb-8">
                    <ListOrdered className="w-6 h-6 text-amber-600" />
                    <h2 className="text-xl font-bold">Poules de Classement</h2>
                  </div>
                  
                  {poules.map((poule, pIdx) => {
                    const pouleMatches = matches.filter(m => m.pouleId === poule.id);
                    return (
                      <div key={pIdx} className="overflow-x-auto drag-to-scroll pb-8">
                        <h3 className="text-lg font-bold text-amber-700 mb-6 px-4">{poule.name}</h3>
                        {(() => {
                          const pouleRanking = finalRanking.filter(r => r.team && poule.teamIds.includes(r.team.id)).sort((a,b) => (a.pouleRank || a.rank) - (b.pouleRank || b.rank));
                          if (pouleRanking.length === 0) return null;
                          return (
                            <div className="px-4 mb-6 relative z-10 w-full overflow-x-auto drag-to-scroll">
                              <div className="min-w-[600px] overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm">
                                <table className="w-full text-left text-sm">
                                  <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
                                    <tr>
                                      <th className="px-4 py-3 font-black text-slate-500 uppercase tracking-wider w-16">#</th>
                                      <th className="px-4 py-3 font-black text-slate-500 uppercase tracking-wider">Équipe</th>
                                      <th className="px-4 py-3 font-black text-slate-500 uppercase tracking-wider text-center w-20" title="Matchs Joués">J</th>
                                      <th className="px-4 py-3 font-black text-slate-500 uppercase tracking-wider text-center w-20" title="Victoires">V</th>
                                      <th className="px-4 py-3 font-black text-slate-500 uppercase tracking-wider text-center w-24" title="Différence de Sets">Diff S</th>
                                      <th className="px-4 py-3 font-black text-slate-500 uppercase tracking-wider text-center w-24" title="Différence de Jeux">Diff J</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {pouleRanking.map((r, i) => {
                                      const diffSets = (r.stats?.setsWon || 0) - (r.stats?.setsLost || 0);
                                      const diffGames = (r.stats?.gamesWon || 0) - (r.stats?.gamesLost || 0);
                                      const isFirst = r.pouleRank === poule.startRank && r.stats?.played && r.stats.played > 0;
                                      return (
                                        <tr key={r.team!.id} className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${isFirst ? 'bg-amber-50/50 dark:bg-amber-900/10' : ''}`}>
                                          <td className="px-4 py-3 font-black text-slate-400">
                                            {r.pouleRank ? (r.pouleRank - poule.startRank + 1) : '-'}
                                          </td>
                                          <td className="px-4 py-3 font-bold text-slate-700 dark:text-slate-300">
                                            <div className="flex items-center gap-2">
                                              {r.team!.photoUrl && (
                                                <img src={r.team!.photoUrl} alt="" className="w-5 h-5 rounded-full object-cover shrink-0 shadow-sm" />
                                              )}
                                              {r.team!.name}
                                              {isFirst ? <Medal className="w-4 h-4 text-amber-500" /> : null}
                                            </div>
                                          </td>
                                          <td className="px-4 py-3 font-bold text-slate-600 dark:text-slate-400 text-center">{r.stats?.played || 0}</td>
                                          <td className="px-4 py-3 font-bold text-sky-600 dark:text-sky-400 text-center">{r.stats?.wins || 0}</td>
                                          <td className="px-4 py-3 font-bold text-slate-600 dark:text-slate-400 text-center">{diffSets > 0 ? `+${diffSets}` : diffSets}</td>
                                          <td className="px-4 py-3 font-bold text-slate-600 dark:text-slate-400 text-center">{diffGames > 0 ? `+${diffGames}` : diffGames}</td>
                                        </tr>
                                      )
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          );
                        })()}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 px-4">
                          {pouleMatches.map((match, mIdx) => {
                            const team1 = teams.find(t => t.id === match.team1Id);
                            const team2 = teams.find(t => t.id === match.team2Id);
                            const n = poule.endRank - poule.startRank + 1;
                            const matchesPerRound = Math.floor(n / 2);
                            const isSearched = !!(globalSearch && (isTeamMatch(team1, globalSearch) || isTeamMatch(team2, globalSearch)));
                            return (
                              <motion.div 
                                id={`match-${match.id}`}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.4, delay: mIdx * 0.05, ease: 'easeOut' }}
                                key={match.id} 
                                onClick={(e) => {
                                  // Prevent double click on the button vs the card
                                  if (!isSpectator || isUmpire) handleMatchClick(match);
                                }}
                                className={`bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 relative pl-14 transition-all duration-300 ${!isSpectator || isUmpire ? 'cursor-pointer hover:border-amber-400 dark:hover:border-amber-500 hover:shadow-md' : ''} ${isSearched ? '!border-amber-400 dark:!border-amber-500 scale-[1.03] shadow-[0_0_25px_rgba(245,158,11,0.6)] ring-4 ring-amber-400/80 animate-pulse z-[100]' : ''}`}
                              >
                                {/* Round Indicator */}
                                <div className="absolute left-0 top-0 bottom-0 w-10 bg-slate-50 dark:bg-slate-900/50 border-r border-slate-100 dark:border-slate-700 flex flex-col items-center justify-center rounded-l-2xl">
                                  <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-tighter mb-1">R{getGlobalRound(match) + 1}</span>
                                  <div className="w-1 h-8 bg-amber-200 dark:bg-amber-900/50 rounded-full" />
                                </div>

                                {(match.time || match.court) && (
                                  <div className="bg-slate-800 dark:bg-slate-700 text-white px-3 py-1.5 flex items-center justify-center gap-2 border-b border-slate-700 dark:border-slate-600 rounded-t-2xl -mt-4 -mx-4 mb-4">
                                    {match.time && (
                                      <span className="text-sm font-black tracking-wider bg-slate-900/50 px-2 py-0.5 rounded-md">
                                        {match.time}
                                      </span>
                                    )}
                                    {match.court && (
                                      <span className="text-sm font-black tracking-wider text-sky-400 bg-sky-900/30 px-2 py-0.5 rounded-md border border-sky-800/50">
                                        {match.court}
                                      </span>
                                    )}
                                  </div>
                                )}
                                <div className="text-[10px] font-black text-slate-400 dark:text-slate-500 mb-2 uppercase tracking-widest flex items-center gap-2">
                                  <span>Match {mIdx + 1}</span>
                                  <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
                                  <span className="text-amber-600 dark:text-amber-500">Rencontre {getGlobalRound(match) + 1}</span>
                                </div>
                                <div className="space-y-2">
                                  <div className={`flex items-center justify-between p-2 rounded-xl ${match.winnerId === team1?.id ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-900 dark:text-amber-100' : 'bg-slate-50 dark:bg-slate-700/50 text-slate-700 dark:text-slate-300'}`}>
                                    <div className="flex items-center gap-2 overflow-hidden flex-1">
                                      {team1?.photoUrl && (
                                        <img src={team1.photoUrl} alt="" className="w-5 h-5 rounded-md object-cover border border-slate-200 dark:border-slate-700 shadow-xs shrink-0" />
                                      )}
                                      <span className="font-bold min-w-0 line-clamp-2 leading-tight break-words whitespace-normal text-sm">
                                        {team1?.name || 'En attente...'}
                                      </span>
                                      {team1 && renderRankBadge(team1.id)}
                                      {team1?.seed && (
                                        <span className="shrink-0 text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-600 text-white uppercase tracking-wider shadow-sm">
                                          #{team1.seed}
                                        </span>
                                      )}
                                    </div>
                                    {!match.winnerId && match.liveScore && (
                                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                        {(match.liveScore.team1.sets > 0 || match.liveScore.team2.sets > 0) && (
                                          <span className="w-4 text-center font-bold text-slate-400 dark:text-slate-500">{match.liveScore.team1.sets}</span>
                                        )}
                                        <span className="w-4 text-center font-black text-slate-800 dark:text-slate-100">{match.liveScore.team1.games}</span>
                                        <span className="w-6 text-center font-black text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30 rounded py-0.5 text-[10px]">{match.liveScore.team1.points}</span>
                                      </div>
                                    )}
                                  </div>
                                  <div className={`flex items-center justify-between p-2 rounded-xl ${match.winnerId === team2?.id ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-900 dark:text-amber-100' : 'bg-slate-50 dark:bg-slate-700/50 text-slate-700 dark:text-slate-300'}`}>
                                    <div className="flex items-center gap-2 overflow-hidden flex-1">
                                      {team2?.photoUrl && (
                                        <img src={team2.photoUrl} alt="" className="w-5 h-5 rounded-md object-cover border border-slate-200 dark:border-slate-700 shadow-xs shrink-0" />
                                      )}
                                      <span className="font-bold min-w-0 line-clamp-2 leading-tight break-words whitespace-normal text-sm">
                                        {team2?.name || 'En attente...'}
                                      </span>
                                      {team2 && renderRankBadge(team2.id)}
                                      {team2?.seed && (
                                        <span className="shrink-0 text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-600 text-white uppercase tracking-wider shadow-sm">
                                          #{team2.seed}
                                        </span>
                                      )}
                                    </div>
                                    {!match.winnerId && match.liveScore && (
                                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                        {(match.liveScore.team1.sets > 0 || match.liveScore.team2.sets > 0) && (
                                          <span className="w-4 text-center font-bold text-slate-400 dark:text-slate-500">{match.liveScore.team2.sets}</span>
                                        )}
                                        <span className="w-4 text-center font-black text-slate-800 dark:text-slate-100">{match.liveScore.team2.games}</span>
                                        <span className="w-6 text-center font-black text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30 rounded py-0.5 text-[10px]">{match.liveScore.team2.points}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="mt-4 flex justify-between items-center">
                                  {match.score ? (
                                    <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-2.5 py-1 rounded-lg border border-emerald-100 dark:border-emerald-800/40 shadow-sm flex items-center gap-1.5 animate-pulse-slow">
                                      <CheckCircle2 className="w-3.5 h-3.5" /> {match.score}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Score en attente</span>
                                  )}
                                  {(!isSpectator || isUmpire) && !(match.score || match.winnerId) && (
                                    <button onClick={(e) => { e.stopPropagation(); handleMatchClick(match); }} className="text-sm font-bold text-amber-600 dark:text-amber-500 hover:text-amber-700 dark:hover:text-amber-400">Saisir le score</button>
                                  )}
                                </div>
                              </motion.div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-12 p-6 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-center gap-8 print:hidden">
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-300">Équipe qualifiée</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-slate-300 dark:bg-slate-600" />
                  <span className="text-sm font-bold text-slate-400 dark:text-slate-500 line-through decoration-slate-300 dark:decoration-slate-600">Équipe éliminée</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-slate-200 dark:bg-slate-600" />
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-300">En attente de résultat</span>
                </div>
              </div>

              {/* Team Summary Section - Moved to bottom */}
              <div className="bg-slate-900 dark:bg-indigo-950/40 rounded-[3rem] p-10 text-white shadow-3xl relative overflow-hidden ring-1 ring-white/10 mt-16 mb-8 print:break-before-page">
                <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/20 rounded-full -mr-48 -mt-48 blur-[100px]" />
                <div className="absolute bottom-0 left-0 w-80 h-80 bg-indigo-500/20 rounded-full -ml-40 -mb-40 blur-[100px]" />
                
                <div className="relative">
                  <div 
                    className="flex items-center justify-between mb-10 cursor-pointer group"
                    onClick={() => setShowFirstMatchTimes(!showFirstMatchTimes)}
                  >
                    <div className="flex items-center gap-4 overflow-hidden pr-4">
                      <div className="w-3 h-10 bg-amber-500 rounded-full shadow-[0_0_15px_rgba(245,158,11,0.5)] shrink-0 transition-shadow group-hover:shadow-[0_0_20px_rgba(245,158,11,0.8)]" />
                      <h3 className="text-xl sm:text-2xl font-black tracking-tighter uppercase italic group-hover:text-amber-400 transition-colors truncate">Horaires des premiers matchs par équipes</h3>
                    </div>
                    <button className="p-2 text-white/50 hover:bg-white/10 hover:text-white rounded-xl transition-colors shrink-0">
                      {showFirstMatchTimes ? <ChevronUp className="w-6 h-6" /> : <ChevronDown className="w-6 h-6" />}
                    </button>
                  </div>
                  
                  <AnimatePresence>
                    {showFirstMatchTimes && (
                      <motion.div 
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-4">
                          {teams.map((team, index) => {
                            const firstMatch = teamFirstMatchTimes.get(team.id);
                            const isSearched = !!(globalSearch && isTeamMatch(team, globalSearch));
                            return (
                              <div 
                                key={team.id} 
                                className={`flex items-center justify-between p-4 rounded-xl border transition-all group/team hover:translate-y-[-2px] hover:shadow-lg ${
                                  isSearched 
                                    ? 'border-amber-400 bg-amber-500/15 dark:bg-amber-950/40 shadow-[0_0_15px_rgba(245,158,11,0.5)] ring-2 ring-amber-400' 
                                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  {team.photoUrl ? (
                                    <img src={team.photoUrl} alt="" className="w-8 h-8 rounded-lg object-cover border border-white/20 shrink-0 shadow-inner group-hover/team:shadow-[0_0_15px_rgba(79,70,229,0.5)] transition-all" />
                                  ) : (
                                    <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-xs font-black border border-white/20 shrink-0 shadow-inner group-hover/team:bg-indigo-600 transition-colors uppercase">
                                      {index + 1}
                                    </div>
                                  )}
                                  <span className="font-bold min-w-0 line-clamp-2 leading-tight break-words whitespace-normal text-sm text-slate-200">{team.name}</span>
                                  <button 
                                    onClick={() => toggleTeamSubscription(team.id)}
                                    className="ml-2 focus:outline-none flex-shrink-0"
                                    title={subscribedTeamIds.includes(team.id) ? "Désactiver les notifications pour cette équipe" : "Recevoir les notifications de cette équipe"}
                                  >
                                    {subscribedTeamIds.includes(team.id) ? (
                                      <BellRing className="w-4 h-4 text-emerald-400" />
                                    ) : (
                                      <Bell className="w-4 h-4 text-slate-400 hover:text-emerald-400 transition-colors" />
                                    )}
                                  </button>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {firstMatch ? (
                                    <div className="flex items-center gap-1 sm:gap-2">
                                      {firstMatch.court && (
                                        <div className="flex items-center gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded bg-sky-100 dark:bg-sky-900/30 text-sky-800 dark:text-sky-300 text-[9px] sm:text-[10px] font-bold border border-sky-200 dark:border-sky-800">
                                          <MapPin className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                          {firstMatch.court}
                                        </div>
                                      )}
                                      <div className="bg-amber-500 text-slate-900 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg text-xs sm:text-sm font-black shadow-md shadow-amber-500/20 ring-1 ring-amber-400">
                                        {firstMatch.time}
                                      </div>
                                    </div>
                                  ) : (
                                    <span className="text-[9px] sm:text-[10px] font-bold text-white/30 uppercase tracking-widest bg-white/5 px-2 py-1 rounded italic">À venir</span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          ) : activeTab === 'ranking' ? (
            <motion.div 
              id="podium-view"
              key="ranking"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="max-w-4xl mx-auto"
            >
              <div className="bg-white dark:bg-slate-900 rounded-[40px] p-12 shadow-2xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-slate-800 relative overflow-hidden">
                {/* Decorative background elements */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-50 rounded-full -mr-32 -mt-32 blur-3xl opacity-50" />
                <div className="absolute bottom-0 left-0 w-64 h-64 bg-amber-50 rounded-full -ml-32 -mb-32 blur-3xl opacity-50" />

                <div className="relative">
                  <div className="flex flex-col items-center text-center mb-16">
                    <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mb-6 shadow-xl shadow-slate-200/50 dark:shadow-none border-4 border-slate-100 dark:border-slate-800 overflow-hidden">
                      <img src="https://i.postimg.cc/SKkmJZxk/Screenshot-20260324-212405-Chrome.jpg" alt="Champions League Trophy" className="w-full h-full object-cover" referrerPolicy="no-referrer" crossOrigin="anonymous" />
                    </div>
                    <h2 className="text-4xl font-black tracking-tight text-slate-900 dark:text-white">Classement</h2>
                    <p className="text-slate-400 font-bold mt-3 uppercase tracking-widest text-sm">Podium & Résultats</p>
                  </div>

                  {/* Final Ranking Podium */}
                  {!finalRanking.some(r => r.rank !== 9999 && r.isAcquired) ? (
                    <div className="text-center py-24 bg-slate-50 dark:bg-slate-800/50 rounded-[40px] border-2 border-dashed border-slate-200 dark:border-slate-700">
                      <div className="w-20 h-20 bg-white dark:bg-slate-800 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-sm border border-slate-100 dark:border-slate-700">
                        <Play className="w-10 h-10 text-slate-300 dark:text-slate-600 fill-current" />
                      </div>
                      <p className="text-xl font-black text-slate-800 dark:text-white">Le tournoi est en cours</p>
                      <p className="text-slate-500 dark:text-slate-400 font-medium mt-2">Le classement s'affichera ici au fur et à mesure que les matchs seront terminés.</p>
                    </div>
                  ) : (
                    <div className="space-y-16">
                      {/* Visual Podium - Grandiose 3D Monument Style */}
                      <div className="relative mt-20 mb-32 p-12 rounded-[60px] bg-[#000a1a] overflow-hidden border-8 border-[#001a33] shadow-[0_0_100px_rgba(0,0,0,0.8)] min-h-[700px] flex items-end justify-center gap-4 sm:gap-20 [perspective:1000px]">
                        {/* Immersive Background Elements */}
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,#003366_0%,transparent_70%)] opacity-50" />
                        
                        {/* Floor Reflection Effect */}
                        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-blue-900/20 to-transparent border-t border-white/5" />

                        {/* Enhanced Projectors */}
                        {[1, 2, 3].map((i) => (
                          <div key={i} className={`absolute top-0 ${i === 1 ? 'left-1/2' : i === 2 ? 'left-1/4' : 'left-3/4'} -translate-x-1/2 w-full h-full pointer-events-none`}>
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-8 bg-blue-400/40 blur-md rounded-full z-30" />
                            <div 
                              className="absolute top-0 left-1/2 -translate-x-1/2 w-[400px] h-[800px] bg-gradient-to-b from-blue-400/20 via-blue-500/5 to-transparent blur-[60px] opacity-60" 
                              style={{ clipPath: 'polygon(48% 0%, 52% 0%, 100% 100%, 0% 100%)' }}
                            />
                          </div>
                        ))}

                        {/* Animated Sparkles / Particles */}
                        <div className="absolute inset-0 pointer-events-none">
                          {[...Array(25)].map((_, i) => (
                            <motion.div
                              key={i}
                              initial={{ opacity: 0, y: 600, x: Math.random() * 1000 }}
                              animate={{ 
                                opacity: [0, 1, 0], 
                                y: -100,
                                x: (Math.random() * 1000) + (Math.random() - 0.5) * 200
                              }}
                              transition={{ 
                                duration: 4 + Math.random() * 4, 
                                repeat: Infinity, 
                                delay: Math.random() * 5 
                              }}
                              className="absolute w-1 h-1 bg-amber-200 rounded-full blur-[1px]"
                            />
                          ))}
                        </div>
                        
                        {/* 2nd Place - Silver 3D Monolith */}
                        <div className="flex flex-col items-center w-1/3 max-w-[280px] relative z-10">
                          <motion.div 
                            animate={{ y: [0, -15, 0] }}
                            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                            className="relative w-full flex flex-col items-center"
                          >
                            {/* Team Name - Top visibility */}
                            <div 
                              className="mb-2 px-3 py-2 bg-white rounded-lg shadow-2xl border-b-2 border-slate-300 w-max min-w-full max-w-[140%] sm:max-w-[400px] text-center z-30 flex flex-col items-center gap-2"
                              title={finalRanking.find(r => r.rank === 2)?.team?.name || '-'}
                            >
                              {(() => {
                                const team = finalRanking.find(r => r.rank === 2)?.team;
                                return team?.photoUrl && (
                                  <img src={team.photoUrl} alt="" className="w-10 h-10 sm:w-16 sm:h-16 rounded-xl object-cover border-2 border-slate-100 shadow-lg" />
                                );
                              })()}
                              <p className="text-[10px] sm:text-lg font-sans font-black text-black leading-tight break-words">
                                {(() => {
                                  const name = finalRanking.find(r => r.rank === 2)?.team?.name || '-';
                                  if (name.includes(' / ')) {
                                    const parts = name.split(' / ');
                                    return (
                                      <>
                                        <span className="block">{parts[0]} /</span>
                                        <span className="block">{parts[1]}</span>
                                      </>
                                    );
                                  }
                                  return name;
                                })()}
                              </p>
                            </div>

                            {/* Rank Label */}
                            <div className="mb-4 relative flex flex-col items-center">
                              <span className="text-3xl sm:text-4xl font-playfair font-bold italic tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-slate-100 to-slate-400 drop-shadow-[0_0_10px_rgba(255,255,255,0.3)]">2ième</span>
                              <div className="w-12 h-[1px] bg-gradient-to-r from-transparent via-slate-400 to-transparent mt-1 opacity-50" />
                            </div>

                            <div className="relative w-full group [transform-style:preserve-3d] [transform:rotateY(-20deg)]">
                              {/* 3D Faces */}
                              <div className="absolute inset-0 -inset-x-4 bg-slate-400/20 blur-2xl rounded-2xl opacity-50 group-hover:opacity-100 transition-opacity" />
                              
                              {/* Side Face */}
                              <div className="absolute top-0 -right-4 bottom-0 w-4 bg-slate-800 border-r border-slate-600 [transform:rotateY(90deg)] origin-left" />
                              
                              {/* Front Face */}
                              <div className="relative w-full h-48 rounded-l-2xl border-2 border-slate-400/50 flex flex-col items-center justify-center shadow-2xl overflow-hidden bg-slate-900">
                                <img src="https://i.postimg.cc/CLyzfRtP/20260421-113841.png" alt="2" className="absolute inset-0 w-full h-full object-cover" referrerPolicy="no-referrer" />
                                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-slate-200 to-transparent z-10" />
                              </div>
                            </div>
                          </motion.div>
                        </div>

                        {/* 1st Place - Golden 3D Monolith */}
                        <div className="flex flex-col items-center w-1/3 max-w-[350px] relative z-20">
                          <motion.div 
                            animate={{ y: [0, -25, 0] }}
                            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                            className="relative w-full flex flex-col items-center"
                          >
                            {/* Team Name - Champion visibility */}
                            <div 
                              className="mb-3 px-4 py-3 bg-white rounded-xl shadow-[0_15px_40px_rgba(245,158,11,0.6)] border-b-4 border-amber-400 w-max min-w-full max-w-[140%] sm:max-w-[550px] text-center z-30 flex flex-col items-center gap-3"
                              title={finalRanking.find(r => r.rank === 1)?.team?.name || '-'}
                            >
                              {(() => {
                                const team = finalRanking.find(r => r.rank === 1)?.team;
                                return team?.photoUrl && (
                                  <img src={team.photoUrl} alt="" className="w-14 h-14 sm:w-24 sm:h-24 rounded-2xl object-cover border-4 border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.4)]" />
                                );
                              })()}
                              <p className="text-xs sm:text-2xl font-sans font-black text-black leading-tight break-words">
                                {(() => {
                                  const name = finalRanking.find(r => r.rank === 1)?.team?.name || '-';
                                  if (name.includes(' / ')) {
                                    const parts = name.split(' / ');
                                    return (
                                      <>
                                        <span className="block">{parts[0]} /</span>
                                        <span className="block">{parts[1]}</span>
                                      </>
                                    );
                                  }
                                  return name;
                                })()}
                              </p>
                            </div>

                            {/* Rank Label */}
                            <div className="mb-6 relative flex flex-col items-center">
                              <div className="absolute -inset-4 bg-amber-500/20 blur-xl rounded-full animate-pulse" />
                              <span className="relative text-4xl sm:text-6xl font-playfair font-bold italic tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 drop-shadow-[0_0_20px_rgba(245,158,11,0.6)]">1er</span>
                              <div className="w-20 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent mt-2" />
                            </div>

                            <div className="relative w-full group [transform-style:preserve-3d] [transform:rotateY(0deg)]">
                              {/* 3D Faces */}
                              <div className="absolute -inset-4 bg-amber-500/30 blur-3xl rounded-3xl opacity-60 group-hover:opacity-100 transition-opacity" />
                              
                              {/* Front Face */}
                              <div className="relative w-full h-64 rounded-3xl border-4 border-amber-500/70 flex flex-col items-center justify-center shadow-[0_0_80px_rgba(245,158,11,0.4)] overflow-hidden bg-slate-900">
                                <img src="https://i.postimg.cc/FsJ3M55Q/20260421-114441.png" alt="1" className="absolute inset-0 w-full h-full object-cover transform scale-150 translate-y-10" referrerPolicy="no-referrer" />
                                <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-transparent via-amber-300 to-transparent z-10" />
                              </div>
                            </div>
                          </motion.div>
                        </div>

                        {/* 3rd Place - Bronze 3D Monolith */}
                        <div className="flex flex-col items-center w-1/3 max-w-[280px] relative z-10">
                          <motion.div 
                            animate={{ y: [0, -10, 0] }}
                            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                            className="relative w-full flex flex-col items-center"
                          >
                            {/* Team Name - Top visibility */}
                            <div 
                              className="mb-2 px-3 py-2 bg-white rounded-lg shadow-2xl border-b-2 border-orange-300 w-max min-w-full max-w-[140%] sm:max-w-[400px] text-center z-30 flex flex-col items-center gap-2"
                              title={finalRanking.find(r => r.rank === 3)?.team?.name || '-'}
                            >
                              {(() => {
                                const team = finalRanking.find(r => r.rank === 3)?.team;
                                return team?.photoUrl && (
                                  <img src={team.photoUrl} alt="" className="w-10 h-10 sm:w-16 sm:h-16 rounded-xl object-cover border-2 border-orange-100 shadow-lg" />
                                );
                              })()}
                              <p className="text-[10px] sm:text-lg font-sans font-black text-black leading-tight break-words">
                                {(() => {
                                  const name = finalRanking.find(r => r.rank === 3)?.team?.name || '-';
                                  if (name.includes(' / ')) {
                                    const parts = name.split(' / ');
                                    return (
                                      <>
                                        <span className="block">{parts[0]} /</span>
                                        <span className="block">{parts[1]}</span>
                                      </>
                                    );
                                  }
                                  return name;
                                })()}
                              </p>
                            </div>

                            {/* Rank Label */}
                            <div className="mb-4 relative flex flex-col items-center">
                              <span className="text-2xl sm:text-3xl font-playfair font-bold italic tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-orange-200 to-orange-500 drop-shadow-[0_0_12px_rgba(234,88,12,0.4)]">3ième</span>
                              <div className="w-10 h-[1px] bg-gradient-to-r from-transparent via-orange-400 to-transparent mt-1 opacity-40" />
                            </div>

                            <div className="relative w-full group [transform-style:preserve-3d] [transform:rotateY(20deg)]">
                              {/* 3D Faces */}
                              <div className="absolute inset-0 -inset-x-4 bg-orange-600/20 blur-2xl rounded-2xl opacity-40 group-hover:opacity-100 transition-opacity" />
                              
                              {/* Side Face */}
                              <div className="absolute top-0 -left-4 bottom-0 w-4 bg-orange-950 border-l border-orange-800 [transform:rotateY(-90deg)] origin-right" />
                              
                              {/* Front Face */}
                              <div className="relative w-full h-40 rounded-r-2xl border-2 border-orange-600/50 flex flex-col items-center justify-center shadow-2xl overflow-hidden bg-slate-900">
                                <img src="https://i.postimg.cc/5tPXHndK/20260421-113902.png" alt="3" className="absolute inset-0 w-full h-full object-cover" referrerPolicy="no-referrer" />
                                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-orange-400 to-transparent z-10" />
                              </div>
                            </div>
                          </motion.div>
                        </div>
                      </div>

                      {/* Detailed Ranking List */}
                      <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {finalRanking
                          .filter(r => r.rank !== 9999 && r.isAcquired)
                          .map((rank, idx) => {
                          const isExAequo = finalRanking.filter(r => r.rank === rank.rank).length > 1;
                          const isSearched = !!(globalSearch && isTeamMatch(rank.team, globalSearch));
                          
                          return (
                            <div 
                              key={rank.team?.id || `rank-${idx}`}
                              id={`rank-${rank.team?.id}`}
                              className={`group relative flex flex-col p-6 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 overflow-hidden rounded-[2rem] border-2 transition-all duration-300 ${isSearched ? 'border-amber-400 dark:border-amber-500 scale-105 shadow-[0_0_40px_rgba(251,191,36,0.3)] z-10 !bg-amber-50 dark:!bg-amber-900/40 ring-4 ring-amber-400 ring-offset-2 dark:ring-offset-slate-900' : 'border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-500 shadow-lg hover:shadow-2xl hover:shadow-emerald-500/10 hover:-translate-y-1'}`}
                            >
                              {/* Texture overlay */}
                              <div className="absolute inset-0 opacity-[0.03] dark:opacity-10 pointer-events-none mix-blend-overlay" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23000000\' fill-opacity=\'1\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")' }}></div>
                              
                              <div className="relative z-10 flex items-start justify-between mb-8">
                                <div className="relative">
                                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-black border-2 shadow-md ${
                                    rank.rank === 1 ? 'bg-gradient-to-br from-amber-200 to-amber-400 border-amber-300 text-amber-900' :
                                    rank.rank === 2 ? 'bg-gradient-to-br from-slate-200 to-slate-400 border-slate-300 text-slate-900' :
                                    rank.rank === 3 ? 'bg-gradient-to-br from-orange-200 to-orange-400 border-orange-300 text-orange-950' :
                                    'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-600 text-slate-500 dark:text-slate-400'
                                  }`}>
                                    {rank.rank === 9999 ? '-' : rank.rank}
                                  </div>
                                  {isExAequo && rank.rank !== 9999 && (
                                    <span className="absolute -top-2 -right-2 bg-slate-900 text-white text-[9px] font-black px-1.5 py-0.5 rounded uppercase tracking-tighter shadow-sm border border-slate-700">
                                      =
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  {!isSpectator && rank.team && idx > 0 && rank.rank !== 9999 && (
                                    <button
                                      onClick={() => {
                                        setManualExAequo(prev => 
                                          prev.includes(rank.team!.id) 
                                            ? prev.filter(id => id !== rank.team!.id)
                                            : [...prev, rank.team!.id]
                                        );
                                      }}
                                      className={`text-[10px] font-black px-3 py-1.5 rounded-xl border uppercase tracking-widest transition-all ${
                                        manualExAequo.includes(rank.team.id)
                                          ? 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800'
                                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                                      }`}
                                      title="Lier (ex-æquo) à l'équipe précédente"
                                    >
                                      = Lier
                                    </button>
                                  )}
                                  {rank.team && (
                                    <button
                                      onClick={() => setFutCardTeam({ team: rank.team!, stats: generateFutStats(rank.team!, rank) })}
                                      className="text-[10px] font-black px-3 py-1.5 rounded-xl border bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-500 border-amber-200 dark:border-amber-800 uppercase tracking-widest transition-all hover:bg-amber-200 dark:hover:bg-amber-900/50 flex items-center gap-1 shadow-sm"
                                      title="Générer Carte FUT / Joueur"
                                    >
                                      <Star className="w-3.5 h-3.5" /> FUT
                                    </button>
                                  )}
                                  {rank.team && (
                                    <div className="flex items-center gap-1.5 bg-emerald-100 dark:bg-emerald-900/30 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800">
                                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                      <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-widest">Classé</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                              
                                <div className="flex items-center gap-4 flex-1 min-w-0">
                                  {rank.team?.photoUrl && (
                                    <img src={rank.team.photoUrl} alt="" className="w-12 h-12 rounded-2xl object-cover border-2 border-white dark:border-slate-700 shadow-lg shrink-0" />
                                  )}
                                  <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <h3 className="font-black text-slate-800 dark:text-white text-2xl leading-tight tracking-tight break-words whitespace-normal line-clamp-2">{rank.team?.name || '-'}</h3>
                                    {rank.team && (
                                      <button 
                                        onClick={() => toggleTeamSubscription(rank.team!.id)}
                                        className="focus:outline-none flex-shrink-0"
                                        title={subscribedTeamIds.includes(rank.team.id) ? "Désactiver les notifications pour cette équipe" : "Recevoir les notifications de cette équipe"}
                                      >
                                        {subscribedTeamIds.includes(rank.team.id) ? (
                                          <BellRing className="w-6 h-6 text-emerald-400" />
                                        ) : (
                                          <Bell className="w-6 h-6 text-slate-400 hover:text-emerald-400 transition-colors" />
                                        )}
                                      </button>
                                    )}
                                  </div>
                                </div>

                              {rank.stats && (
                                <div className="relative z-10 mt-auto pt-6 border-t-2 border-slate-200 dark:border-slate-700">
                                  <div className="grid grid-cols-2 gap-4">
                                    <div className="flex flex-col">
                                      <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">M. Joués / G.</span>
                                      <span className="text-lg font-black text-slate-700 dark:text-slate-200">{rank.stats.played} / <span className="text-indigo-600 dark:text-indigo-400">{rank.stats.wins}</span></span>
                                    </div>
                                    <div className="flex flex-col">
                                      <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">Sets Diff.</span>
                                      <span className={`text-lg font-black ${rank.stats.setsWon - rank.stats.setsLost > 0 ? 'text-emerald-500' : rank.stats.setsWon - rank.stats.setsLost < 0 ? 'text-red-500' : 'text-slate-500'}`}>
                                        {rank.stats.setsWon - rank.stats.setsLost > 0 ? '+' : ''}{rank.stats.setsWon - rank.stats.setsLost}
                                        <span className="text-xs text-slate-400 ml-1">({rank.stats.setsWon}G/{rank.stats.setsLost}P)</span>
                                      </span>
                                    </div>
                                    <div className="flex flex-col col-span-2 bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-700">
                                      <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">Jeux Diff. (Goal Avg)</span>
                                      <span className={`text-xl font-black ${rank.stats.gamesWon - rank.stats.gamesLost > 0 ? 'text-emerald-500' : rank.stats.gamesWon - rank.stats.gamesLost < 0 ? 'text-red-500' : 'text-slate-500'}`}>
                                        {rank.stats.gamesWon - rank.stats.gamesLost > 0 ? '+' : ''}{rank.stats.gamesWon - rank.stats.gamesLost}
                                        <span className="text-xs text-slate-400 ml-2">({rank.stats.gamesWon}G/{rank.stats.gamesLost}P)</span>
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ) : activeTab === 'predictions' ? (
            <motion.div
              key="predictions"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="max-w-6xl mx-auto px-4 animate-fade-in"
            >
              <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-6 sm:p-10 shadow-2xl border border-slate-100 dark:border-slate-800 relative overflow-hidden text-slate-900 dark:text-white">
                {/* Decorative gradients */}
                <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/5 rounded-full -mr-32 -mt-32 blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-80 h-80 bg-indigo-500/5 rounded-full -ml-32 -mb-32 blur-3xl pointer-events-none" />
                
                <div className="relative">
                  {/* Title Header */}
                  <div className="flex flex-col items-center text-center mb-8">
                    <div className="w-16 h-16 bg-amber-100 dark:bg-amber-950/40 rounded-2xl flex items-center justify-center mb-4 border border-amber-200 dark:border-amber-800">
                      <Zap className="w-8 h-8 text-amber-500 animate-pulse" />
                    </div>
                    <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">Pronostics Live Spectateurs</h2>
                    <p className="text-slate-500 dark:text-slate-400 font-bold mt-2 uppercase tracking-widest text-xs">Pari express, classement en temps réel !</p>
                    
                    <button
                      onClick={() => setShowPronoNoticeModal(true)}
                      className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-indigo-50 hover:bg-indigo-100 dark:bg-slate-800 dark:hover:bg-slate-700 border border-indigo-100/30 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 text-xs font-bold transition-all shadow-sm cursor-pointer hover:shadow"
                    >
                      <BookOpen className="w-4 h-4 text-indigo-500" />
                      <span>📜 Notice & Règlement des Pronostics</span>
                    </button>
                  </div>

                  {/* Responsive Mobile Sub-Tab Bar */}
                  <div className="flex lg:hidden bg-slate-100 dark:bg-slate-800/60 p-1.5 rounded-2xl mb-8 border border-slate-200/50 dark:border-slate-700/50 max-w-sm mx-auto">
                    <button
                      onClick={() => setPronoSubTab('matches')}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                        pronoSubTab === 'matches'
                          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                      }`}
                    >
                      🗳️ Matchs à voter
                    </button>
                    <button
                      onClick={() => setPronoSubTab('leaderboard')}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                        pronoSubTab === 'leaderboard'
                          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                      }`}
                    >
                      🏆 Classement Étoiles
                    </button>
                  </div>

                  {/* Grid Layout: Config/Leaderboard & Match voting */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Left Column - Voter Profile & Leaderboard (hidden/toggleable on mobile) */}
                    <div className={`lg:col-span-5 space-y-6 ${pronoSubTab === 'leaderboard' ? 'block' : 'hidden lg:block'}`}>
                      {/* Pseudo Configuration and Stats */}
                      <div className="bg-slate-50 dark:bg-slate-800/40 rounded-3xl p-6 border border-slate-100 dark:border-slate-800">
                        <h3 className="text-lg font-black text-slate-800 dark:text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                          <Users className="w-5 h-5 text-indigo-500" /> Mon Profil Pronos
                        </h3>
                        
                        <div className="space-y-4">
                          <div>
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1.5">Ton Pseudo de parieur :</label>
                            <input
                              type="text"
                              placeholder="Pseudo (ex: Charles Padel, PadelMaster)"
                              value={profileNickname}
                              onChange={(e) => {
                                const val = e.target.value;
                                setProfileNickname(val);
                                if (val.trim() && !isNicknameTaken(val)) {
                                  updateVoterNickname(val);
                                }
                              }}
                              className={`w-full bg-white dark:bg-slate-900 border rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 dark:text-white focus:outline-none focus:ring-2 transition-all shadow-sm ${
                                isNicknameTaken(profileNickname)
                                  ? 'border-rose-500 focus:ring-rose-500 focus:border-rose-500'
                                  : 'border-slate-200 dark:border-slate-700 focus:ring-indigo-500 focus:border-indigo-500'
                              }`}
                            />
                            {isNicknameTaken(profileNickname) ? (
                              <span className="text-[10px] text-rose-500 mt-1.5 block font-bold leading-relaxed">
                                ⚠️ Ce pseudo est déjà utilisé par un autre joueur. Le changement n'a pas été enregistré.
                              </span>
                            ) : !profileNickname.trim() ? (
                              <span className="text-[10px] text-amber-500 mt-1.5 block font-bold leading-relaxed">
                                ⚠️ Le pseudo ne peut pas être vide pour voter.
                              </span>
                            ) : (
                              <span className="text-[10px] text-emerald-500 mt-1.5 block font-semibold leading-relaxed">
                                ✓ Pseudo disponible et enregistré !
                              </span>
                            )}
                          </div>

                          {/* Personal Stats Badge */}
                          {(() => {
                            const myVotes = allPredictions.filter(p => p.voterId === voterId);
                            const nameToMatch = voterNickname?.trim() || 'Spectateur Anonyme';
                            const myStats = leaderboard.find(l => l.name === nameToMatch) || {
                              correct: 0,
                              total: 0,
                              points: 0
                            };
                            return (
                              <div className="grid grid-cols-3 gap-3 pt-2">
                                <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-100 dark:border-slate-800 text-center shadow-sm">
                                  <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider block mb-1">Votes</span>
                                  <span className="text-lg sm:text-xl font-black text-slate-800 dark:text-white">{myVotes.length}</span>
                                </div>
                                <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-100 dark:border-slate-800 text-center shadow-sm">
                                  <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider block mb-1">Corrects</span>
                                  <span className="text-lg sm:text-xl font-black text-emerald-500 dark:text-emerald-400">{myStats.correct}</span>
                                </div>
                                <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-100 dark:border-slate-800 text-center shadow-sm">
                                  <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider block mb-1">Score</span>
                                  <span className="text-lg sm:text-xl font-black text-amber-500">{myStats.points} pts</span>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Experts Leaderboard */}
                      <div className="bg-slate-50 dark:bg-slate-800/40 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 flex flex-col min-h-[300px]">
                        <h3 className="text-lg font-black text-slate-800 dark:text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                          <Trophy className="w-5 h-5 text-amber-500" /> Experts du Club 🏆
                        </h3>
                        
                        {leaderboard.length === 0 ? (
                          <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-slate-400 italic">
                            <span className="text-2xl mb-2">🎯</span>
                            Aucun pronostic enregistré pour le moment. Soyez le premier à voter !
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                            {leaderboard.map((user, idx) => {
                              const isTop1 = idx === 0;
                              const isTop2 = idx === 1;
                              const isTop3 = idx === 2;
                              return (
                                <button
                                  key={idx} 
                                  onClick={() => setSelectedBettorProfile(user)}
                                  className={`w-full flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-slate-900 border ${isTop1 ? 'border-amber-300 dark:border-amber-800/60 shadow-[0_4px_12px_rgba(251,191,36,0.1)]' : 'border-slate-100 dark:border-slate-800 hover:border-indigo-200 dark:hover:border-slate-700'} transition-all text-left cursor-pointer active:scale-[0.98]`}
                                >
                                  <div className="flex items-center gap-3">
                                    <span className={`w-6 h-6 shrink-0 rounded-lg font-black text-xs flex items-center justify-center ${
                                      isTop1 ? 'bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400' :
                                      isTop2 ? 'bg-slate-100 dark:bg-slate-800 text-slate-500' :
                                      isTop3 ? 'bg-amber-50/50 dark:bg-amber-950/20 text-amber-700' :
                                      'bg-slate-50 dark:bg-slate-800/50 text-slate-400'
                                    }`}>
                                      {isTop1 ? '🥇' : isTop2 ? '🥈' : isTop3 ? '🥉' : idx + 1}
                                    </span>
                                    <div className="flex flex-col items-start overflow-hidden">
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[120px]">{user.name}</span>
                                        {user.currentStreak >= 3 && (
                                          <div className="flex items-center gap-0.5 bg-rose-50 dark:bg-rose-950/40 text-rose-500 text-[9px] px-1.5 py-0.5 rounded font-black tracking-wider uppercase" title={`Série en cours: ${user.currentStreak} victoires !`}>
                                            <Flame className="w-3 h-3" /> {user.currentStreak}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-3 font-bold text-xs shrink-0">
                                    <span className="text-slate-400 text-[10px] hidden sm:inline">{user.correct}/{user.total} prono(s)</span>
                                    <span className="text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 py-1 rounded-lg font-black">{user.points} pts</span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right Column - Active matches & upcoming match lists */}
                    <div className={`lg:col-span-7 space-y-6 ${pronoSubTab === 'matches' ? 'block' : 'hidden lg:block'}`}>
                      <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-wider">Matchs à Pronostiquer</h3>
                          <span className="text-xs bg-indigo-600 text-white font-black px-3 py-1 rounded-full">{matches.filter(m => m.isReal && !m.winnerId && m.team1Id && m.team2Id).length} Actif(s)</span>
                        </div>

                        {/* Chic filter pills underneath the header */}
                        <div className="flex flex-wrap items-center gap-2 mt-4">
                          <button
                            onClick={() => setMatchFilter('all')}
                            className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider transition-all border ${
                              matchFilter === 'all'
                                ? 'bg-indigo-600 text-white border-transparent shadow-md shadow-indigo-600/10'
                                : 'bg-slate-50 dark:bg-slate-800/50 border-slate-150 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                            }`}
                          >
                            Tous les matchs
                          </button>
                          <button
                            onClick={() => setMatchFilter('my_votes')}
                            className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider transition-all border flex items-center gap-2 ${
                              matchFilter === 'my_votes'
                                ? 'bg-indigo-600 text-white border-transparent shadow-md shadow-indigo-600/10'
                                : 'bg-slate-50 dark:bg-slate-800/50 border-slate-150 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                            }`}
                          >
                            <span>🎯 Mes Pronostics</span>
                            <span className={`px-1.5 py-0.5 text-[10px] rounded-md font-bold transition-all ${
                              matchFilter === 'my_votes' ? 'bg-white/20 text-white' : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500'
                            }`}>
                              {allPredictions.filter(p => p.voterId === voterId).length}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* Filtered Matches Rendering */}
                      {(() => {
                        const activeMatches = matches.filter(m => {
                          const isReal = m.isReal && m.team1Id && m.team2Id;
                          if (!isReal) return false;
                          if (matchFilter === 'my_votes') {
                            return allPredictions.some(p => p.voterId === voterId && p.matchId === m.id);
                          }
                          return true;
                        });
                        
                        if (activeMatches.length === 0) {
                          return (
                            <div className="text-center py-16 bg-slate-50 dark:bg-slate-800/40 rounded-3xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-400">
                              <Zap className="w-10 h-10 mx-auto mb-4 text-slate-300 animate-pulse" />
                              <p className="font-black text-slate-700 dark:text-slate-300 text-lg">
                                {matchFilter === 'my_votes' ? "Aucun pronostic à afficher" : "Le tournoi n'a pas encore de matchs générés"}
                              </p>
                              <p className="text-xs mt-1 text-slate-500">
                                {matchFilter === 'my_votes' ? "Basculez sur 'Tous les matchs' pour placer vos premiers pronostics !" : "Les pronostics s'activeront dès que le planning sera prêt !"}
                              </p>
                            </div>
                          );
                        }

                        // Split inside Pending / Completed matches
                        const pendingMatches = activeMatches.filter(m => !m.winnerId);
                        const completedMatches = activeMatches.filter(m => !!m.winnerId);

                        return (
                          <div className="space-y-8 animate-fade-in-up">
                            {/* Pending area */}
                            <div className="space-y-4">
                              <h4 className="text-xs font-black uppercase text-slate-400 tracking-widest flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" /> Matchs En Cours ou à Venir
                              </h4>
                              {pendingMatches.length === 0 ? (
                                <div className="text-center py-10 bg-slate-50 dark:bg-slate-800/20 rounded-2xl border border-slate-100 dark:border-slate-800 text-slate-400 text-xs italic">
                                  {matchFilter === 'my_votes' ? "Aucun de vos matchs pronostiqués n'est actif." : "Tous les matchs générés sont terminés ! Regardez le classement des Experts pour désigner les parieurs gagnants !"}
                                </div>
                              ) : (
                                <div className="space-y-4">
                                  {pendingMatches.map(match => {
                                    const team1 = teams.find(t => t.id === match.team1Id);
                                    const team2 = teams.find(t => t.id === match.team2Id);
                                    const stats = getMatchPredictionStats(match.id, match.team1Id, match.team2Id);
                                    const hasVotedFor1 = stats?.userVotedTeamId === match.team1Id;
                                    const hasVotedFor2 = stats?.userVotedTeamId === match.team2Id;
                                    const isVotingLocked = match.matchStatus === 'in_progress' || match.matchStatus === 'finished' || !!match.winnerId;

                                    return (
                                      <div key={match.id} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-md rounded-[2rem] p-5 sm:p-6 hover:shadow-lg hover:border-indigo-200 dark:hover:border-slate-700 transition-all relative overflow-hidden text-slate-900 dark:text-white">
                                        {/* Stage label and hour */}
                                        <div className="flex justify-between items-center mb-4">
                                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">
                                            {getMatchStageLabel(match)}
                                          </span>
                                          {match.time && (
                                            <span className="text-[10px] font-bold text-amber-500 bg-amber-500/10 px-2.5 py-1 rounded-lg">
                                              ⏰ {match.time}
                                            </span>
                                          )}
                                        </div>

                                        {/* Predictable buttons */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                          {/* Team 1 Button */}
                                          <button
                                            onClick={() => voteForMatch(match.id, match.team1Id!)}
                                            disabled={isVotingLocked}
                                            className={`p-4 rounded-2xl border-2 text-left flex items-center justify-between gap-3 transition-all ${
                                              isVotingLocked ? 'opacity-75 cursor-not-allowed' : 'active:scale-[0.98] cursor-pointer'
                                            } ${
                                              hasVotedFor1 
                                                ? 'bg-indigo-600 text-white border-indigo-400 shadow-lg shadow-indigo-600/30' 
                                                : isVotingLocked 
                                                  ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400' 
                                                  : 'bg-slate-50 dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-indigo-400 dark:hover:border-slate-600'
                                            }`}
                                          >
                                            <div className="flex flex-col overflow-hidden max-w-[65%]">
                                              <span className="font-extrabold text-sm sm:text-base leading-tight truncate block">{team1?.name}</span>
                                              <span className={`text-[10px] font-black uppercase tracking-widest mt-0.5 ${hasVotedFor1 ? 'text-indigo-200' : (isVotingLocked ? 'text-slate-400' : 'text-slate-400 dark:text-slate-500')}`}>
                                                Côte: +{stats?.points1 ?? 10} pts
                                              </span>
                                            </div>
                                            {hasVotedFor1 ? (
                                              <div className="flex items-center gap-1.5 shrink-0 text-white bg-black/20 hover:bg-black/45 px-2.5 py-1 rounded-xl transition-all">
                                                {isVotingLocked ? <Lock className="w-3.5 h-3.5 text-indigo-200 shrink-0" /> : <CheckCircle2 className="w-4 h-4 text-indigo-200 shrink-0" />}
                                                <span className="text-[9px] font-bold uppercase tracking-wider">{isVotingLocked ? "VERROUILLÉ" : "ANNULER"}</span>
                                              </div>
                                            ) : (
                                              <span className={`text-[10px] font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-xl flex items-center gap-1 ${
                                                isVotingLocked ? 'text-slate-400 bg-slate-200 dark:bg-slate-800' : 'text-indigo-500 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40'
                                              }`}>
                                                {isVotingLocked ? <><Lock className="w-3 h-3" /> Verrouillé</> : "Voter"}
                                              </span>
                                            )}
                                          </button>

                                          {/* Team 2 Button */}
                                          <button
                                            onClick={() => voteForMatch(match.id, match.team2Id!)}
                                            disabled={isVotingLocked}
                                            className={`p-4 rounded-2xl border-2 text-left flex items-center justify-between gap-3 transition-all ${
                                              isVotingLocked ? 'opacity-75 cursor-not-allowed' : 'active:scale-[0.98] cursor-pointer'
                                            } ${
                                              hasVotedFor2 
                                                ? 'bg-sky-600 text-white border-sky-400 shadow-lg shadow-sky-600/30' 
                                                : isVotingLocked 
                                                  ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400' 
                                                  : 'bg-slate-50 dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-sky-450 dark:hover:border-slate-600'
                                            }`}
                                          >
                                            <div className="flex flex-col overflow-hidden max-w-[65%]">
                                              <span className="font-extrabold text-sm sm:text-base leading-tight truncate block">{team2?.name}</span>
                                              <span className={`text-[10px] font-black uppercase tracking-widest mt-0.5 ${hasVotedFor2 ? 'text-sky-200' : (isVotingLocked ? 'text-slate-400' : 'text-slate-400 dark:text-slate-500')}`}>
                                                Côte: +{stats?.points2 ?? 10} pts
                                              </span>
                                            </div>
                                            {hasVotedFor2 ? (
                                              <div className="flex items-center gap-1.5 shrink-0 text-white bg-black/20 hover:bg-black/45 px-2.5 py-1 rounded-xl transition-all">
                                                {isVotingLocked ? <Lock className="w-3.5 h-3.5 text-sky-200 shrink-0" /> : <CheckCircle2 className="w-4 h-4 text-sky-200 shrink-0" />}
                                                <span className="text-[9px] font-bold uppercase tracking-wider">{isVotingLocked ? "VERROUILLÉ" : "ANNULER"}</span>
                                              </div>
                                            ) : (
                                              <span className={`text-[10px] font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-xl flex items-center gap-1 ${
                                                isVotingLocked ? 'text-slate-400 bg-slate-200 dark:bg-slate-800' : 'text-sky-500 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40'
                                              }`}>
                                                {isVotingLocked ? <><Lock className="w-3 h-3" /> Verrouillé</> : "Voter"}
                                              </span>
                                            )}
                                          </button>
                                        </div>

                                        {/* Shared prediction progress bar */}
                                        <div className="mt-4 pt-4 border-t border-dashed border-slate-100 dark:border-slate-800/60">
                                          <div className="flex justify-between items-center text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                                            <span>Pronostics du Public</span>
                                            <span className="text-indigo-500 font-bold">{stats ? `${stats.total} vote(s)` : 'Aucun vote'}</span>
                                          </div>
                                          
                                          <div className="relative w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex animate-pulse-slow">
                                            {stats ? (
                                              <>
                                                <div className="bg-indigo-500 h-full transition-all flex items-center justify-center text-[9px] font-black text-white shrink-0" style={{ width: `${stats.pct1}%` }}>
                                                  {stats.pct1 >= 20 && `${stats.pct1}%`}
                                                </div>
                                                <div className="bg-sky-500 h-full transition-all flex items-center justify-center text-[9px] font-black text-white shrink-0" style={{ width: `${stats.pct2}%` }}>
                                                  {stats.pct2 >= 20 && `${stats.pct2}%`}
                                                </div>
                                              </>
                                            ) : (
                                              <div className="w-full bg-slate-200 dark:bg-slate-700/50 h-full transition-all flex items-center justify-center text-[8px] font-black text-slate-400 uppercase tracking-wider">
                                                50% / 50-50%
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Completed area */}
                            {completedMatches.length > 0 && (
                              <div className="space-y-4 pt-4">
                                <h4 className="text-xs font-black uppercase text-slate-400 tracking-widest">Derniers Matchs Terminés</h4>
                                <div className="space-y-3">
                                  {completedMatches.slice(0, 10).map(match => {
                                    const team1 = teams.find(t => t.id === match.team1Id);
                                    const team2 = teams.find(t => t.id === match.team2Id);
                                    const stats = getMatchPredictionStats(match.id, match.team1Id, match.team2Id);
                                    const myVote = stats?.userVotedTeamId;
                                    const isCorrect = myVote && myVote === match.winnerId;

                                    return (
                                      <div key={match.id} className="bg-slate-50 dark:bg-slate-800/10 border border-slate-100 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-slate-900 dark:text-white transition-all hover:bg-slate-100 dark:hover:bg-slate-800/20">
                                        <div className="flex flex-col gap-1 text-center sm:text-left">
                                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">
                                            {getMatchStageLabel(match)} • Terminé
                                          </span>
                                          <div className="flex flex-wrap justify-center sm:justify-start items-center gap-1.5 font-bold text-sm text-slate-800 dark:text-slate-200">
                                            <span className={match.winnerId === match.team1Id ? 'font-black text-indigo-500' : 'opacity-70'}>{team1?.name}</span>
                                            <span className="text-xs text-slate-400 mx-1">vs</span>
                                            <span className={match.winnerId === match.team2Id ? 'font-black text-sky-500' : 'opacity-70'}>{team2?.name}</span>
                                          </div>
                                          {match.score && (
                                            <span className="text-xs font-black text-emerald-500 dark:text-emerald-400">Score Final : {match.score}</span>
                                          )}
                                        </div>

                                        {/* Status of my prediction */}
                                        <div className="shrink-0 flex items-center gap-2">
                                          {myVote ? (
                                            isCorrect ? (
                                              <span className="bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 border border-emerald-300 dark:border-emerald-800/40 animate-pulse">
                                                {(() => {
                                                  const nameToMatch = voterNickname?.trim() || 'Spectateur Anonyme';
                                                  const myStats = leaderboard.find(l => l.name === nameToMatch);
                                                  const historyItem = myStats?.history.find(h => h.match.id === match.id);
                                                  return historyItem && historyItem.pointsAwarded ? `🎯 Prono Correct (+${historyItem.pointsAwarded} pts)` : `🎯 Prono Correct`;
                                                })()}
                                              </span>
                                            ) : (
                                              <span className="bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 border border-red-200 dark:border-red-900/30">
                                                ❌ Incorrect
                                              </span>
                                            )
                                          ) : (
                                            <span className="text-[10px] font-bold text-slate-450 dark:text-slate-500 uppercase tracking-wider italic">
                                              Pas de prono enregistré
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </main>

      {/* Automatic BYE repair if any was missed during generation or state changes */}
      <ByeRepairEffect 
        matches={matches} 
        isStarted={isStarted} 
        isSpectator={isSpectator} 
        tournamentId={tournamentId} 
        tournamentAdminId={tournamentAdminId}
        updateMatchResult={updateMatchResult}
      />

      {/* Footer info */}
      <footer className="max-w-7xl mx-auto px-6 py-12 border-t border-slate-200/50 dark:border-slate-700/50 print:hidden">
        <div className="flex flex-col items-center gap-6">
          <p className="text-sm font-medium text-slate-400 dark:text-slate-500 text-center">
            © {new Date().getFullYear()} {tournamentName}. Système de gestion automatisé par Charles.
          </p>
          <a
            href={getInternalTournamentUrl(tournamentId, !isSpectator ? { edit: '1' } : {})}
            target="_blank"
            rel="noopener noreferrer"
            className="opacity-20 hover:opacity-100 text-[10px] text-slate-400 dark:text-slate-600 transition-opacity p-2 flex items-center gap-1 mx-auto w-fit"
          >
            <ExternalLink className="w-3 h-3" />
            Ouvrir dans un nouvel onglet
          </a>
        </div>
      </footer>

      {/* BYE Selection Modal */}
      <AnimatePresence>
        {byeSelectionState.isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm print:hidden"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white dark:bg-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-100 dark:border-slate-700"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-black text-slate-800 dark:text-white">Choisir l'équipe exemptée</h3>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                Sélectionnez l'équipe qui sera exemptée du premier tour de barrage et qui ira directement dans la poule de classement.
              </p>
              
              <div className="space-y-3">
                {byeSelectionState.losers.map(team => (
                  <button
                    key={team.id}
                    onClick={() => handleSelectBye(team.id)}
                    className="w-full text-left p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-slate-700 transition-colors flex items-center justify-between group"
                  >
                    <div>
                      <div className="font-bold text-slate-800 dark:text-white">{team.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{team.player1} / {team.player2}</div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-indigo-600" />
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Exported Image Modal */}
      <AnimatePresence>
        {exportedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm print:hidden"
            onClick={() => setExportedImage(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-slate-800 dark:text-white">Image générée</h3>
                <button onClick={() => setExportedImage(null)} className="p-2 bg-slate-100 dark:bg-slate-800 rounded-full text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <div className="flex-1 overflow-auto bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-2 flex justify-center items-start">
                <img src={exportedImage} alt="Export" className="max-w-full h-auto shadow-sm rounded-lg" />
              </div>
              
              <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center sm:text-left">
                  <span className="block font-bold text-indigo-500 mb-1">Astuce : Appuyez longuement sur l'image pour l'enregistrer ou la partager.</span>
                  Sur certains appareils, le bouton de téléchargement peut ne pas fonctionner.
                </p>
                <button
                  onClick={() => {
                    const link = document.createElement('a');
                    link.download = `Tournoi-${new Date().toISOString().split('T')[0]}.png`;
                    link.href = exportedImage;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                  }}
                  className="w-full sm:w-auto px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition-colors flex items-center justify-center gap-2"
                >
                  <Download className="w-5 h-5" />
                  Télécharger
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Time Edit Modal */}
      <AnimatePresence>
        {timeEditModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm print:hidden"
            onClick={() => setTimeEditModal(null)}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl overflow-hidden w-full max-w-sm"
              onClick={e => e.stopPropagation()}
            >
              <div className="bg-indigo-600 p-6 text-white flex justify-between items-center relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white opacity-10 rounded-full -mr-16 -mt-16 blur-2xl"></div>
                <div>
                  <h3 className="text-xl font-black mb-1">Modifier l'horaire</h3>
                  <p className="text-indigo-100 text-sm">Gérez l'heure de ce match</p>
                </div>
                <button onClick={() => setTimeEditModal(null)} className="p-2 hover:bg-white/20 rounded-full transition-colors relative z-10">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-6">
                <div className="mb-6">
                  <label className="block text-xs font-bold text-slate-400 dark:text-slate-500 mb-2 uppercase tracking-wider">Nouvel horaire</label>
                  <input 
                    type="time" 
                    value={timeEditModal.time}
                    onChange={(e) => setTimeEditModal({ ...timeEditModal, time: e.target.value })}
                    className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 font-bold text-xl text-center text-slate-700 dark:text-slate-200 outline-none transition-all"
                  />
                  <p className="text-xs text-slate-500 mt-3 text-center">Format: HH:mm. Les matchs suivants de la même colonne seront décalés proportionnellement si possible.</p>
                </div>
                
                <div className="flex gap-3">
                  <button 
                    onClick={() => setTimeEditModal(null)}
                    className="flex-1 py-3 px-4 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  >
                    Annuler
                  </button>
                  <button 
                    onClick={() => {
                      const match = displayedSchedule.flatMap(r => r.matches).find(m => m.id === timeEditModal.matchId);
                      confirmTimeEdit(timeEditModal.matchId, timeEditModal.time, match?.time || '');
                      setTimeEditModal(null);
                    }}
                    className="flex-1 py-3 px-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-md shadow-indigo-600/20"
                  >
                    Confirmer
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FUT Card Modal */}
      <AnimatePresence>
        {futCardTeam && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] overflow-y-auto bg-slate-900/80 backdrop-blur-sm print:hidden perspective-[1000px]"
            onClick={() => setFutCardTeam(null)}
          >
            <div className="min-h-full min-h-[100vh] flex flex-col p-4 py-8" onClick={(e) => {
              if (e.target === e.currentTarget) setFutCardTeam(null);
            }}>
              <motion.div
                initial={{ opacity: 0, rotateY: -90, scale: 0.8 }}
                animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                exit={{ opacity: 0, rotateY: 90, scale: 0.8 }}
                transition={{ type: "spring", damping: 20, stiffness: 100 }}
                className="relative max-w-5xl w-full flex flex-col md:flex-row items-center md:items-stretch gap-6 bg-slate-900/40 backdrop-blur-md p-6 rounded-[3rem] border border-white/10 m-auto"
                onClick={(e) => e.stopPropagation()}
              >
              {/* Left Column: Digital FUT Card */}
              <div 
                className="flex flex-col items-center perspective-[1500px]"
                onMouseMove={(e) => {
                   const rect = e.currentTarget.getBoundingClientRect();
                   const x = e.clientX - rect.left - rect.width/2;
                   const y = e.clientY - rect.top - rect.height/2;
                   const rx = -(y / (rect.height/2)) * 15;
                   const ry = (x / (rect.width/2)) * 15;
                   
                   const card = document.getElementById('fut-card-export');
                   const foil = document.getElementById('fut-card-export-foil');
                   if (card) {
                      card.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) translateZ(30px)`;
                   }
                   if (foil) {
                      foil.style.backgroundPosition = `${50 + (x/(rect.width/2))*50}% ${50 + (y/(rect.height/2))*50}%`;
                      foil.style.opacity = '1';
                   }
                }}
                onMouseLeave={(e) => {
                   const card = document.getElementById('fut-card-export');
                   const foil = document.getElementById('fut-card-export-foil');
                   if (card) {
                      card.style.transform = `rotateX(0deg) rotateY(0deg) translateZ(0px)`;
                   }
                   if (foil) {
                      foil.style.opacity = '0';
                   }
                }}
                // Device orientation fallback roughly
                onTouchMove={(e) => {
                   if (e.touches.length > 0) {
                     const rect = e.currentTarget.getBoundingClientRect();
                     const x = e.touches[0].clientX - rect.left - rect.width/2;
                     const y = e.touches[0].clientY - rect.top - rect.height/2;
                     const rx = -(y / (rect.height/2)) * 15;
                     const ry = (x / (rect.width/2)) * 15;
                     const card = document.getElementById('fut-card-export');
                     const foil = document.getElementById('fut-card-export-foil');
                     if (card) { card.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) translateZ(30px)`; }
                     if (foil) { foil.style.backgroundPosition = `${50 + (x/(rect.width/2))*50}% ${50 + (y/(rect.height/2))*50}%`; foil.style.opacity = '1'; }
                   }
                }}
              >
                <FutCardView team={futCardTeam.team} stats={futCardTeam.stats} themeColor="amber" id="fut-card-export" />

              {/* Controls under the card */}
              <div className="mt-6 flex justify-center gap-4 relative z-20">
                <button 
                  onClick={() => setFutCardTeam(null)}
                    className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold backdrop-blur-md transition-all border border-white/20"
                  >
                    Fermer
                  </button>
                  <button 
                    disabled={isExporting}
                    onClick={() => {
                      setIsExporting(true);
                      const node = document.getElementById('fut-card-export');
                      if (node) {
                        toPng(node as HTMLElement, { skipFonts: false, pixelRatio: 2, cacheBust: true, backgroundColor: 'transparent' })
                          .then((dataUrl) => {
                            const link = document.createElement('a');
                            link.download = `fut-card-${futCardTeam.team.name.replace(/\s+/g, '-')}.png`;
                            link.href = dataUrl;
                            link.click();
                            setIsExporting(false);
                            triggerConfetti();
                          })
                          .catch((err) => {
                            console.error('oops, something went wrong!', err);
                            setIsExporting(false);
                          });
                      }
                    }}
                    className="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-slate-900 rounded-xl font-black transition-all flex items-center gap-2 shadow-lg shadow-amber-500/20 disabled:opacity-50"
                  >
                    {isExporting ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
                    {isExporting ? "Création..." : "Télécharger"}
                  </button>
                </div>
              </div>

              {/* Right Column: Profile & Nickname Generator */}
              {(() => {
                const profile = getTeamProfile(futCardTeam.team, futCardTeam.stats);
                const isCustom = !!sharedProfiles[futCardTeam.team.id];

                return (
                  <div className="w-[340px] md:w-[380px] flex flex-col justify-between bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-2xl relative overflow-hidden text-slate-900 dark:text-white shrink-0">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-505/10 rounded-full -mr-16 -mt-16 blur-2xl pointer-events-none" />
                    
                    <div className="space-y-6">
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Profil d'Équipe & Surnoms</span>
                      </div>

                      {/* Display Nickname Header */}
                      <div className="flex items-start gap-4">
                        <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-950/40 rounded-2xl flex items-center justify-center text-3xl shadow-sm border border-indigo-100 dark:border-indigo-900">
                          {profile.badge}
                        </div>
                        <div>
                          <h4 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                            "{profile.nickname}"
                          </h4>
                          <p className="text-[10px] font-extrabold text-indigo-500 dark:text-indigo-400 uppercase tracking-widest mt-1">
                            Surnom d'équipe
                          </p>
                        </div>
                      </div>

                      {/* Display Description */}
                      <div className="p-4 bg-slate-50 dark:bg-slate-950/40 rounded-2xl border border-slate-100 dark:border-slate-800">
                        <p className="text-xs sm:text-sm font-bold leading-relaxed text-slate-600 dark:text-slate-350 italic">
                          "{profile.description}"
                        </p>
                      </div>

                    </div>

                    {/* AI Generation action button */}
                    <div className="pt-6 border-t border-slate-100 dark:border-slate-800 mt-6 md:mt-0">
                      <button
                        disabled={isGeneratingProfile}
                        onClick={() => triggerAiProfileGeneration(futCardTeam.team, futCardTeam.stats)}
                        className="w-full py-3.5 bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 text-white rounded-xl font-black text-xs uppercase tracking-widest transition-all shadow-md shadow-indigo-600/10 active:scale-95 flex items-center justify-center gap-2 border border-indigo-500/40"
                      >
                        {isGeneratingProfile ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            Génération en cours...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 animate-pulse text-yellow-300 fill-yellow-300" />
                            Surnom unique
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })()}
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Gazette Modal */}
      <AnimatePresence>
        {gazetteArticle && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm print:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) setGazetteArticle(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-[#fdfbf7] dark:bg-slate-900 w-full max-w-2xl max-h-[90vh] rounded-[2rem] shadow-2xl flex flex-col overflow-hidden border border-slate-200 dark:border-slate-700"
            >
              <div className="bg-[#1a2e35] dark:bg-slate-950 p-6 flex items-center justify-between shadow-md relative overflow-hidden shrink-0">
                <div className="flex items-center gap-4 relative z-10">
                  <div className="w-12 h-12 bg-amber-500 rounded-full flex items-center justify-center shadow-lg transform -rotate-12 outline outline-2 outline-offset-2 outline-amber-500/50">
                    <Newspaper className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-amber-500 font-cinzel leading-none tracking-wider">LA GAZETTE</h2>
                    <p className="text-white/70 text-sm font-bold tracking-widest uppercase">Édition Spéciale</p>
                  </div>
                </div>
                <button 
                  onClick={() => setGazetteArticle(null)}
                  className="p-2 rounded-full hover:bg-white/10 text-white/70 transition-colors relative z-10"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <div id="gazette-export" className="flex-1 overflow-y-auto p-4 sm:p-8 custom-scrollbar bg-[#fdfbf7] dark:bg-slate-900">
                <div className="prose prose-slate dark:prose-invert max-w-none prose-headings:font-cinzel prose-headings:font-black prose-p:font-serif prose-p:text-lg prose-p:leading-relaxed prose-a:text-amber-600">
                  <Markdown>{gazetteArticle}</Markdown>
                </div>
              </div>

              <div className="p-6 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex justify-center gap-4 shrink-0">
                <button 
                  onClick={() => setGazetteArticle(null)}
                  className="px-6 py-3 font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors"
                >
                  Fermer
                </button>
                <button 
                  onClick={() => {
                    exportToImage('gazette-export', 'LaGazette');
                  }}
                  disabled={isExporting}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-900 px-6 py-3 rounded-xl font-black shadow-lg shadow-amber-500/30 flex items-center gap-2 transition-transform active:scale-95 disabled:opacity-50"
                  title="Télécharger l'article"
                >
                  <Download className="w-5 h-5" />
                  {isExporting ? "Création..." : "Télécharger"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Score Modal */}
      <AnimatePresence>
        {scoreModalMatch && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm print:hidden"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 dark:border-slate-800 flex flex-col max-h-[92vh]"
            >
              <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-sky-50 dark:bg-sky-900/40 rounded-2xl flex items-center justify-center">
                    <Trophy className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight italic">Score du Match</h3>
                    <p className="text-xs font-black text-sky-500 uppercase tracking-widest">{getMatchStageLabel(scoreModalMatch)}</p>
                  </div>
                </div>
                <button onClick={() => setScoreModalMatch(null)} className="p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-6 space-y-5 overflow-y-auto flex-1 custom-scrollbar">
                {scoreModalMatch.type !== 'poule' && (
                  <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl shrink-0">
                    <button
                      onClick={() => setScoreMode('manual')}
                      className={`flex-1 py-2.5 text-xs font-black rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 ${scoreMode === 'manual' ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 border border-slate-200 dark:border-slate-600' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      RÉSULTAT
                    </button>
                    <button
                      onClick={() => setScoreMode('live')}
                      className={`flex-1 py-2.5 text-xs font-black rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 ${scoreMode === 'live' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 border border-slate-200 dark:border-slate-600' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      LIVE SCORE
                    </button>
                  </div>
                )}

                {scoreMode === 'manual' || scoreModalMatch.type === 'poule' ? (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Horaire</label>
                        <div className="relative">
                          <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          <input 
                            type="text" 
                            value={timeInput}
                            onChange={(e) => setTimeInput(e.target.value)}
                            placeholder="ex: 09:00"
                            className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 font-bold text-sm text-slate-700 dark:text-slate-200 outline-none transition-all"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Piste</label>
                        <div className="relative">
                          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          <input 
                            type="text" 
                            value={courtInput}
                            onChange={(e) => setCourtInput(e.target.value)}
                            placeholder="ex: Piste 1"
                            className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 font-bold text-sm text-slate-700 dark:text-slate-200 outline-none transition-all"
                          />
                        </div>
                      </div>
                    </div>
                    
                    <div className="space-y-1.5 flex-1">
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Statut du Match</label>
                      <div className="flex gap-2">
                        <select 
                          value={matchStatusInput}
                          onChange={(e: any) => setMatchStatusInput(e.target.value)}
                          className="flex-1 p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 font-bold text-sm text-slate-700 dark:text-slate-200 outline-none transition-all cursor-pointer appearance-none"
                        >
                          <option value="waiting">En attente</option>
                          <option value="called">Appelés au terrain</option>
                          <option value="warming_up">À l'échauffement</option>
                          <option value="in_progress">En cours</option>
                        </select>
                        <button
                          onClick={() => {
                            const team1 = teams.find(t => t.id === scoreModalMatch.team1Id);
                            const team2 = teams.find(t => t.id === scoreModalMatch.team2Id);
                            if (!team1 || !team2) return;
                            
                            const playJingleAndSpeak = async () => {
                              const Ctx = window.AudioContext || (window as any).webkitAudioContext;
                              if (Ctx) {
                                const ctx = new Ctx();
                                const playTone = (freq: number, type: OscillatorType, duration: number, startTime: number) => {
                                  const osc = ctx.createOscillator();
                                  const gain = ctx.createGain();
                                  osc.type = type;
                                  osc.frequency.value = freq;
                                  osc.connect(gain);
                                  gain.connect(ctx.destination);
                                  gain.gain.setValueAtTime(0, startTime);
                                  gain.gain.linearRampToValueAtTime(0.3, startTime + 0.05);
                                  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
                                  osc.start(startTime);
                                  osc.stop(startTime + duration);
                                };
                                const now = ctx.currentTime;
                                playTone(523.25, 'sine', 1, now);
                                playTone(659.25, 'sine', 1, now + 0.4);
                                playTone(440.00, 'sine', 1.5, now + 0.8);
                                await new Promise(r => setTimeout(r, 2000));
                              }
                              
                              const text = `Les joueurs ${team1.name}, et ${team2.name}. Sont attendus immédiatement sur la ${courtInput || 'piste'}... Je répète... Les joueurs ${team1.name}, et ${team2.name}. Sont attendus sur la ${courtInput || 'piste'}.`;
                              const utterance = new SpeechSynthesisUtterance(text);
                              utterance.lang = 'fr-FR';
                              utterance.rate = 0.9;
                              window.speechSynthesis.speak(utterance);
                              
                              if (matchStatusInput === 'waiting') {
                                setMatchStatusInput('called');
                              }
                            };
                            playJingleAndSpeak();
                          }}
                          className="bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 p-2.5 rounded-xl hover:bg-indigo-200 dark:hover:bg-indigo-900/50 transition-colors flex items-center justify-center border border-indigo-200 dark:border-indigo-800/50 shrink-0"
                          title="Appeler au micro (Synthèse vocale)"
                        >
                          <Mic className="w-5 h-5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Équipe Gagnante</label>
                      <div className="grid grid-cols-1 gap-2">
                        {[scoreModalMatch.team1Id, scoreModalMatch.team2Id].map(teamId => {
                          const team = teams.find(t => t.id === teamId);
                          if (!team) return null;
                          const isSelected = winnerInput === team.id;
                          return (
                            <button
                              key={team.id}
                              onClick={() => setWinnerInput(winnerInput === team.id ? null : team.id)}
                              className={`w-full p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between group ${isSelected ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 shadow-sm scale-[1.01]' : 'border-slate-50 dark:border-white/5 bg-slate-50 dark:bg-white/5 hover:border-slate-200 dark:hover:border-white/10'}`}
                            >
                              <div className="flex items-center gap-3">
                                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${isSelected ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 dark:border-slate-600'}`}>
                                  {isSelected && <Check className="w-3 h-3" />}
                                </div>
                                <span className={`font-black tracking-tight ${isSelected ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}`}>{team.name}</span>
                              </div>
                              {team.seed && <span className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-lg text-[8px] font-black border border-emerald-500/20">TDS {team.seed}</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center px-1">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Score</label>
                        {scoreModalMatch.type !== 'poule' && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                if (scoreInput === 'Ex-æquo / Non-joué') {
                                  setScoreInput("");
                                } else {
                                  setScoreInput("Ex-æquo / Non-joué");
                                  setWinnerInput(null);
                                  setMatchStatusInput('finished');
                                }
                              }}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all whitespace-nowrap ${
                                scoreInput === 'Ex-æquo / Non-joué' 
                                  ? 'bg-amber-500 text-white shadow-lg' 
                                  : 'bg-amber-50 dark:bg-amber-900/20 text-amber-500 border border-amber-200 dark:border-amber-800/30'
                              }`}
                            >
                              <AlertTriangle className="w-3 h-3" />
                              {scoreInput === 'Ex-æquo / Non-joué' ? 'Annuler Ex-æquo' : 'Ex-æquo'}
                            </button>
                            <button
                              onClick={() => {
                                if (scoreInput === 'Double Forfait') {
                                  setScoreInput("");
                                } else {
                                  setScoreInput("Double Forfait");
                                  setWinnerInput(null);
                                  setMatchStatusInput('finished');
                                }
                              }}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all whitespace-nowrap ${
                                scoreInput === 'Double Forfait' 
                                  ? 'bg-red-500 text-white shadow-lg' 
                                  : 'bg-red-50 dark:bg-red-900/20 text-red-500 border border-red-200 dark:border-red-800/30'
                              }`}
                            >
                              <AlertTriangle className="w-3 h-3" />
                              {scoreInput === 'Double Forfait' ? 'Annuler Forfait' : 'Double Forfait'}
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {scoreModalMatch.type === 'poule' ? (
                          <div className="flex gap-2 w-full">
                            <input 
                              type="number" 
                              min="0"
                              value={team1ScoreInput}
                              onChange={(e) => setTeam1ScoreInput(e.target.value)}
                              placeholder="Jeux"
                              className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 font-black text-center text-slate-800 dark:text-white"
                            />
                            <div className="flex items-center text-slate-400 px-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
                            </div>
                            <input 
                              type="number" 
                              min="0"
                              value={team2ScoreInput}
                              onChange={(e) => setTeam2ScoreInput(e.target.value)}
                              placeholder="Jeux"
                              className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 font-black text-center text-slate-800 dark:text-white"
                            />
                          </div>
                        ) : (
                          <div className="space-y-4">
                            <div className="flex justify-between items-center px-1">
                              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Score du Set (ex: 6/4 7/5)</label>
                            </div>
                            <input 
                              type="text" 
                              value={scoreInput}
                              onChange={(e) => setScoreInput(e.target.value)}
                              placeholder="6/4 7/6"
                              className="w-full px-5 py-4 bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-100 dark:border-slate-800 focus:border-indigo-500 shadow-sm font-black text-xl text-center text-indigo-600 dark:text-indigo-400 outline-none transition-all"
                            />
                          </div>
                        )}
                      </div>

                      <div className="px-1 min-h-[1.5rem]">
                        {scoreModalMatch.type !== 'poule' && !winnerInput && scoreInput !== 'Double Forfait' && scoreInput !== 'Ex-æquo / Non-joué' && (
                          <p className="text-[9px] font-bold text-amber-500 flex items-center gap-1.5">
                            <AlertCircle className="w-3 h-3" />
                            Match en attente : vous pouvez enregistrer sans vainqueur.
                          </p>
                        )}
                        {!isScoreValid && (
                          <p className="text-[9px] font-bold text-red-500 flex items-center gap-1.5">
                            <AlertCircle className="w-3 h-3" />
                            {scoreModalMatch.type === 'poule' && (team1ScoreInput === "" || team2ScoreInput === "")
                              ? "Veuillez saisir le score des deux équipes."
                              : "Le vainqueur ne correspond pas au score."}
                          </p>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-emerald-50 dark:bg-emerald-900/20 p-3 rounded-2xl border border-emerald-100 dark:border-emerald-800/40 text-center">
                      <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-2">
                        <MonitorPlay className="w-3 h-3" />
                        GÉRER LE DIRECT
                      </p>
                    </div>

                    <div className="space-y-4">
                      {['team1', 'team2'].map((teamKey) => {
                        const teamId = teamKey === 'team1' ? scoreModalMatch.team1Id : scoreModalMatch.team2Id;
                        const teamName = teams.find(t => t.id === teamId)?.name || (teamKey === 'team1' ? 'Équipe 1' : 'Équipe 2');
                        const data = liveScoreState && liveScoreState[teamKey as 'team1' | 'team2'] 
                                     ? liveScoreState[teamKey as 'team1' | 'team2'] 
                                     : { sets: 0, games: 0, points: '0' };
                        return (
                          <div key={teamKey} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
                            <div className="flex flex-col gap-3">
                              <h4 className="font-black text-sm text-slate-800 dark:text-slate-200 tracking-tight text-center">{teamName}</h4>
                              <div className="grid grid-cols-5 gap-1.5">
                                {['0','15','30','40','AD'].map(p => (
                                  <button
                                    key={p}
                                    onClick={() => setPoint(teamKey as 'team1' | 'team2', p)}
                                    className={`py-3 flex items-center justify-center text-xs font-black rounded-xl border-2 transition-all active:scale-125 ${
                                      data.points === p
                                        ? 'bg-amber-500 border-amber-600 text-white shadow-lg shadow-amber-500/20'
                                        : 'bg-slate-50 dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-400 hover:border-amber-200 hover:text-amber-500'
                                    }`}
                                  >
                                    {p}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="flex gap-4">
                              <div className="flex-1 bg-slate-50 dark:bg-slate-900 rounded-xl p-3 flex flex-col items-center gap-2">
                                <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Sets</span>
                                <div className="flex items-center gap-3">
                                  <button onClick={() => adjustSet(teamKey as 'team1' | 'team2', -1)} className="w-10 h-10 flex items-center justify-center bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 text-red-500 font-bold active:scale-110">-</button>
                                  <span className="w-6 text-center font-black text-2xl text-slate-800 dark:text-white">{data.sets}</span>
                                  <button onClick={() => adjustSet(teamKey as 'team1' | 'team2', 1)} className="w-10 h-10 flex items-center justify-center bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 text-emerald-500 font-bold active:scale-110">+</button>
                                </div>
                              </div>
                              <div className="flex-1 bg-slate-50 dark:bg-slate-900 rounded-xl p-3 flex flex-col items-center gap-2">
                                <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Jeux</span>
                                <div className="flex items-center gap-3">
                                  <button onClick={() => adjustGame(teamKey as 'team1' | 'team2', -1)} className="w-10 h-10 flex items-center justify-center bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 text-red-500 font-bold active:scale-110">-</button>
                                  <span className="w-6 text-center font-black text-2xl text-slate-800 dark:text-white">{data.games}</span>
                                  <button onClick={() => adjustGame(teamKey as 'team1' | 'team2', 1)} className="w-10 h-10 flex items-center justify-center bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 text-emerald-500 font-bold active:scale-110">+</button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 bg-slate-50 dark:bg-slate-800 shrink-0 border-t border-slate-100 dark:border-slate-800 flex gap-3 mt-auto">
                <button 
                  onClick={() => setScoreModalMatch(null)}
                  className="flex-1 py-3 px-4 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 text-slate-500 font-bold rounded-2xl hover:bg-slate-100 transition-all text-xs"
                >
                  Fermer
                </button>
                {scoreMode === 'live' ? (
                  <div className="flex gap-2 flex-1">
                    <button 
                      onClick={() => {
                        updateLiveScore(scoreModalMatch.id, undefined);
                        setScoreModalMatch(null);
                      }}
                      className="flex-1 py-4 bg-red-50 dark:bg-red-900/20 text-red-500 rounded-2xl font-black hover:bg-red-100 transition-colors uppercase tracking-widest text-[10px] border-2 border-red-100 dark:border-red-900/30"
                    >
                      ARRÊTER LE DIRECT
                    </button>
                  </div>
                ) : (
                  <button 
                    onClick={() => submitScore(true)}
                    disabled={!isScoreValid}
                    className="flex-[2.5] py-3 bg-indigo-600 text-white rounded-2xl font-black hover:bg-indigo-700 hover:shadow-xl hover:shadow-indigo-500/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-wider text-xs"
                  >
                    Valider le score
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Reset Confirmation Modal */}
      <AnimatePresence>
        {showResetConfirm && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowResetConfirm(false)}
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-700"
            >
              <div className="p-8 text-center">
                <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Trash2 className="w-8 h-8 text-red-600 dark:text-red-400" />
                </div>
                <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-2">Réinitialiser le tournoi ?</h3>
                <p className="text-slate-500 dark:text-slate-400">
                  Êtes-vous sûr de vouloir tout effacer ? Cette action est irréversible et supprimera toutes les équipes et les scores.
                </p>
              </div>
              <div className="p-6 border-t border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex gap-4">
                <button 
                  onClick={() => setShowResetConfirm(false)}
                  className="flex-1 py-4 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl font-bold hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors border border-slate-200 dark:border-slate-600"
                >
                  Annuler
                </button>
                <button 
                  onClick={() => {
                    resetTournament();
                    setShowResetConfirm(false);
                  }}
                  className="flex-1 py-4 bg-red-500 text-white rounded-2xl font-black hover:bg-red-600 transition-colors shadow-lg shadow-red-500/30"
                >
                  Confirmer
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TV Mode Overlay */}
      <AnimatePresence>
        {isTVMode && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`fixed inset-0 z-[200] ${getThemeTVBgClass()} text-white dark:text-[#e0f0ff] overflow-hidden flex flex-col font-sans`}
          >
            {/* Animated Background Effects - Optimized for depth */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {activeTheme === 'midnight-padel' ? (
                <>
                  <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-emerald-500/10 rounded-full blur-[140px] animate-[pulse_10s_ease-in-out_infinite]" />
                  <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-cyan-500/10 rounded-full blur-[140px] animate-[pulse_10s_ease-in-out_infinite] delay-1000" />
                </>
              ) : activeTheme === 'terre-battue' ? (
                <>
                  <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-orange-400/20 rounded-full blur-[140px] animate-[pulse_10s_ease-in-out_infinite]" />
                  <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-amber-500/10 rounded-full blur-[140px] animate-[pulse_10s_ease-in-out_infinite] delay-1000" />
                </>
              ) : (
                <>
                  <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-white/10 dark:bg-indigo-500/10 rounded-full blur-[140px] animate-[pulse_10s_ease-in-out_infinite]" />
                  <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-sky-200/20 dark:bg-sky-500/10 rounded-full blur-[140px] animate-[pulse_10s_ease-in-out_infinite] delay-1000" />
                </>
              )}
            </div>

            {/* Floating Discret Controls Layer */}
            <div className="absolute top-8 left-8 right-8 z-[210] flex justify-between items-start pointer-events-none">
              <button 
                onClick={() => setIsTVMode(false)}
                className="pointer-events-auto p-4 rounded-3xl bg-slate-900/40 backdrop-blur-xl border border-white/5 text-white/30 hover:text-white hover:bg-rose-600/80 transition-all shadow-2xl group"
                title="Quitter le mode TV"
              >
                <X className="w-8 h-8" />
              </button>

              <div className="pointer-events-auto flex flex-col items-end gap-3">
                <div className="bg-slate-900/40 backdrop-blur-xl border border-white/5 px-8 py-4 rounded-[2rem] shadow-2xl flex items-center gap-6">
                  <div className="flex flex-col items-end">
                    <LiveClock />
                  </div>
                  <Clock className="w-10 h-10 text-sky-500/50" />
                </div>
                
                <div className="bg-emerald-500/20 backdrop-blur-md border border-emerald-500/30 px-6 py-2 rounded-full flex items-center gap-3 animate-pulse mt-12">
                  <div className={`w-2.5 h-2.5 rounded-full ${tournamentId ? 'bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.9)]' : 'bg-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.9)]'}`} />
                  <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${tournamentId ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {tournamentId ? 'Diffusion en Direct' : 'Mode Local'}
                  </span>
                </div>

                {tournamentId ? (
                  <div className="bg-slate-900/80 backdrop-blur-xl border border-white/10 p-4 rounded-[1.5rem] mt-4 flex flex-col items-center gap-3 shadow-2xl w-fit">
                    <div className="bg-white p-2 rounded-xl">
                      <QRCodeSVG 
                        value={getTournamentUrl(tournamentId, { remote: '1', view: '1' })}
                        size={100}
                        bgColor={"#ffffff"}
                        fgColor={"#0f172a"}
                        level={"Q"}
                      />
                    </div>
                    <div className="text-center">
                      <span className="text-xs font-black text-amber-500 uppercase tracking-wider block font-cinzel leading-none">Interactivité</span>
                      <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tight block mt-1">Scannez pour rejoindre</span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-900/80 backdrop-blur-xl border border-white/10 p-4 rounded-[1.5rem] mt-4 flex flex-col items-center gap-3 shadow-2xl w-full max-w-[200px] text-center">
                    <div className="w-16 h-16 rounded-2xl bg-amber-500/20 flex flex-col items-center justify-center border border-amber-500/30">
                       <Smartphone className="w-8 h-8 text-amber-400" />
                    </div>
                    <span className="text-xs font-black text-slate-200">Live Scoring Hors-Ligne</span>
                    <span className="text-[10px] font-medium text-slate-400">Pour afficher le QR Code, activez le Live Scoring (Cloud) depuis l'interface principale.</span>
                  </div>
                )}
              </div>
            </div>
            
            <div ref={tvScrollRef} className="relative z-10 flex-1 overflow-y-auto hide-scrollbar p-8">
              {(() => {
                const tvActiveMatches = matches.filter(m => m.isReal && !m.winnerId && m.score !== 'BYE' && m.score !== 'Double Forfait' && (m.matchStatus === 'in_progress' || m.matchStatus === 'called' || m.matchStatus === 'warming_up' || (!m.matchStatus && m.team1Id && m.team2Id)));
                tvActiveMatches.sort((a, b) => {
                  const statusWeight: Record<string, number> = { called: 0, warming_up: 1, in_progress: 2, waiting: 3, undefined: 4 };
                  return (statusWeight[a.matchStatus as string] ?? 4) - (statusWeight[b.matchStatus as string] ?? 4);
                });

                const tvRecentResults = [...matches].filter(m => m.winnerId && m.isReal && m.score !== 'BYE' && m.score !== 'Double Forfait').reverse();

                // On augmente le nombre d'éléments pour forcer le défilement si nécessaire
                const itemsPerPageTV = 6;
                const numActivePages = Math.max(1, Math.ceil(tvActiveMatches.length / itemsPerPageTV));
                const numResultsPages = Math.ceil(tvRecentResults.length / 8); 
                const totalTVPages = numActivePages + (numResultsPages > 0 ? Math.min(numResultsPages, 3) : 0);
                const currentTVPage = totalTVPages > 0 ? tvPage % totalTVPages : 0;
                
                const isResultsPage = currentTVPage >= numActivePages;
                const currentResultsPageNum = currentTVPage - numActivePages;

                if (isResultsPage) {
                  const currentRecentResults = tvRecentResults.slice(currentResultsPageNum * 8, (currentResultsPageNum + 1) * 8);
                  return (
                    <div className="w-full max-w-[95%] mx-auto space-y-12 py-8 flex flex-col min-h-full">
                      <div className="space-y-4">
                        <h2 className="text-6xl font-black text-center text-emerald-400 uppercase tracking-tighter sm:tracking-widest">Résultats Récents</h2>
                        <div className="h-1.5 w-48 bg-emerald-500/30 mx-auto rounded-full" />
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 flex-1 pb-20">
                        {currentRecentResults.map(match => {
                          const team1 = teams.find(t => t.id === match.team1Id);
                          const team2 = teams.find(t => t.id === match.team2Id);
                          return (
                            <div key={match.id} className="bg-slate-900/60 backdrop-blur-sm rounded-[2rem] p-8 border-2 border-slate-800 shadow-2xl flex flex-col justify-between group hover:border-emerald-500/30 transition-all">
                              <div className="flex flex-col items-center mb-8 gap-5">
                                <div className="bg-[#1e293b] border border-[#334155] px-8 py-3 rounded-2xl max-w-full mx-auto shadow-lg text-center flex items-center justify-center">
                                  <span className="text-2xl font-black text-amber-500 font-sans italic tracking-widest uppercase block break-words whitespace-normal leading-snug">
                                    {getMatchStageLabel(match)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-center gap-4">
                                  {match.time && (
                                    <div className="bg-[#1e293b] text-white px-5 py-2.5 rounded-2xl border border-slate-700 flex items-center justify-center shadow-lg">
                                      <span className="text-2xl font-black tracking-wider">{match.time}</span>
                                    </div>
                                  )}
                                  {match.court && (
                                    <div className="bg-[#0c4a6e] text-sky-300 px-5 py-2.5 rounded-2xl border border-[#0284c7]/50 flex items-center gap-2 shadow-lg leading-none">
                                      <span className="text-xl font-bold tracking-wider">{match.court.replace(/[0-9]/g, '').trim() || 'Terrain'}</span>
                                      <span className="text-2xl font-black">{match.court.replace(/[^0-9]/g, '') || match.court}</span>
                                    </div>
                                  )}
                                  <span className="bg-emerald-600 text-white border border-emerald-400 px-5 py-2.5 rounded-2xl text-xl font-black shadow-[0_0_15px_rgba(16,185,129,0.4)]">
                                    Terminé
                                  </span>
                                </div>
                              </div>
                              <div className="flex flex-col items-center justify-between gap-8 w-full mt-4">
                                <div className="space-y-4 w-full">
                                  <div className="bg-slate-800/80 p-6 rounded-2xl border border-slate-700 relative flex items-center justify-center shadow-inner">
                                    {team1?.photoUrl && (
                                      <img src={team1.photoUrl} alt="" className="w-12 h-12 rounded-xl object-cover border-2 border-white/20 absolute left-6 shrink-0" />
                                    )}
                                    <span className={`text-3xl font-black text-center break-words whitespace-normal line-clamp-2 px-14 ${match.winnerId === team1?.id ? 'text-white' : 'text-slate-400'}`}>
                                      {team1?.name}
                                    </span>
                                    {match.winnerId === team1?.id && <CheckCircle2 className="w-8 h-8 text-emerald-400 absolute right-6 shrink-0" />}
                                  </div>
                                  <div className="bg-slate-800/80 p-6 rounded-2xl border border-slate-700 relative flex items-center justify-center shadow-inner">
                                    {team2?.photoUrl && (
                                      <img src={team2.photoUrl} alt="" className="w-12 h-12 rounded-xl object-cover border-2 border-white/20 absolute left-6 shrink-0" />
                                    )}
                                    <span className={`text-3xl font-black text-center break-words whitespace-normal line-clamp-2 px-14 ${match.winnerId === team2?.id ? 'text-white' : 'text-slate-400'}`}>
                                      {team2?.name}
                                    </span>
                                    {match.winnerId === team2?.id && <CheckCircle2 className="w-8 h-8 text-emerald-400 absolute right-6 shrink-0" />}
                                  </div>
                                </div>
                                <div className="bg-emerald-600 px-8 py-3 rounded-2xl border border-emerald-400 shrink-0 shadow-[0_0_30px_rgba(5,150,105,0.4)] mt-2 min-w-[200px] text-center scale-110">
                                  <span className="text-4xl font-black text-white tabular-nums tracking-tighter block">{match.score}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      
                      {/* Pagination indicator fixed at bottom */}
                      <div className="fixed bottom-8 left-0 right-0 flex justify-center gap-4 z-50">
                        {Array.from({length: totalTVPages}).map((_, i) => (
                          <div key={i} className={`w-5 h-5 rounded-full transition-all duration-500 ${i === currentTVPage ? 'bg-emerald-400 scale-150 shadow-[0_0_15px_rgba(52,211,153,0.6)]' : 'bg-slate-800'}`} />
                        ))}
                      </div>
                    </div>
                  );
                }

                const currentActiveMatches = tvActiveMatches.slice(currentTVPage * itemsPerPageTV, (currentTVPage + 1) * itemsPerPageTV);
                return (
                  <div className="w-full max-w-[95%] mx-auto space-y-12 py-8 flex flex-col min-h-full">
                    <div className="space-y-4">
                      <h2 className="text-6xl font-black text-center text-sky-400 uppercase tracking-tighter sm:tracking-widest">Matchs en cours / À venir</h2>
                      <div className="h-1.5 w-48 bg-sky-500/30 mx-auto rounded-full" />
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10 flex-1 pb-20">
                      {currentActiveMatches.map((match, idx) => {
                        const team1 = teams.find(t => t.id === match.team1Id);
                        const team2 = teams.find(t => t.id === match.team2Id);
                        return (
                          <div key={match.id} className="bg-slate-900/80 backdrop-blur-md rounded-[3rem] p-10 border-2 border-slate-800 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.5)] flex flex-col justify-between">
                            <div className="flex flex-col items-center justify-center mb-12 gap-8">
                              <div className="bg-[#1e293b] border border-[#334155] px-10 py-4 rounded-[2rem] max-w-full mx-auto shadow-xl text-center flex items-center justify-center">
                                <span className="text-3xl font-black text-amber-500 font-sans italic tracking-widest uppercase block break-words whitespace-normal leading-snug">
                                  {getMatchStageLabel(match)}
                                </span>
                              </div>
                              <div className="flex flex-wrap justify-center gap-6">
                                {match.time && (
                                  <div className="bg-[#1e293b] text-white px-8 py-3 rounded-2xl border border-slate-700 flex items-center justify-center shadow-lg">
                                    <span className="text-4xl font-black tracking-wider">{match.time}</span>
                                  </div>
                                )}
                                {match.court && (
                                  <div className="bg-[#0c4a6e] text-sky-300 px-8 py-3 rounded-2xl border border-[#0284c7]/50 flex flex-col items-center justify-center shadow-lg leading-none min-w-[120px]">
                                    <span className="text-xl font-bold tracking-wider mb-1">{match.court.replace(/[0-9]/g, '').trim() || 'Terrain'}</span>
                                    <span className="text-4xl font-black">{match.court.replace(/[^0-9]/g, '') || match.court}</span>
                                  </div>
                                )}
                                
                                {match.matchStatus && match.matchStatus !== 'waiting' && match.score !== 'Double Forfait' && (
                                  <div className={`px-8 py-3 rounded-2xl flex items-center justify-center shadow-lg ${
                                    match.matchStatus === 'called' ? 'bg-amber-500 text-slate-900 animate-pulse border border-amber-400' :
                                    match.matchStatus === 'warming_up' ? 'bg-orange-500 text-white border border-orange-400' :
                                    'bg-emerald-500/20 text-emerald-400 border border-emerald-500/50 shadow-[0_0_20px_rgba(16,185,129,0.3)]'
                                  }`}>
                                    <span className="text-3xl font-black uppercase tracking-widest whitespace-nowrap">
                                      {match.matchStatus === 'called' ? 'Appelés' : match.matchStatus === 'warming_up' ? 'Échauffement' : 'En Cours'}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="space-y-8 flex-1 flex flex-col justify-center">
                              <div className="bg-slate-800/80 p-8 rounded-[2rem] text-4xl font-black break-words whitespace-normal text-center flex flex-col items-center justify-center relative shadow-inner border border-slate-700">
                                {team1?.photoUrl && (
                                  <img src={team1.photoUrl} alt="" className="w-16 h-16 rounded-2xl object-cover border-2 border-white/20 absolute left-8" />
                                )}
                                <span className="px-16 text-center">{team1?.name || 'En attente...'}</span>
                                {team1?.seed && (
                                  <span className="bg-emerald-500 text-white px-4 py-1 rounded-xl text-sm font-black absolute right-8 shadow-lg">
                                    TDS {team1.seed}
                                  </span>
                                )}
                              </div>

                              <div className="text-center py-4">
                                {match.liveScore ? (
                                  <div className="flex flex-col items-center gap-10">
                                    <div className="flex flex-col items-center">
                                      <span className="text-amber-500 text-3xl font-black uppercase mb-6 tracking-[0.5em] block">Points</span>
                                      <div className="flex items-center gap-12">
                                        <div className="bg-slate-800 w-44 h-52 flex items-center justify-center rounded-[3rem] border-4 border-slate-700 shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
                                          <span className="text-white font-black text-9xl tabular-nums">{match.liveScore.team1.points}</span>
                                        </div>
                                        <span className="text-amber-500 animate-pulse text-8xl">:</span>
                                        <div className="bg-slate-800 w-44 h-52 flex items-center justify-center rounded-[3rem] border-4 border-slate-700 shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
                                          <span className="text-white font-black text-9xl tabular-nums">{match.liveScore.team2.points}</span>
                                        </div>
                                      </div>
                                    </div>
                                    
                                    <div className="flex justify-center items-center gap-20">
                                      <div className="flex flex-col items-center">
                                        <span className="text-slate-500 text-2xl font-black uppercase mb-4 tracking-[0.2em]">Jeux</span>
                                        <span className="text-white font-black text-[5rem] bg-slate-800 px-16 py-6 rounded-[2.5rem] border-4 border-slate-700 shadow-xl tabular-nums leading-none">{match.liveScore.team1.games} - {match.liveScore.team2.games}</span>
                                      </div>
                                      <div className="flex flex-col items-center opacity-60">
                                        <span className="text-indigo-500 text-2xl font-black uppercase mb-4 tracking-[0.2em]">Sets</span>
                                        <span className="text-white/80 font-black text-6xl bg-indigo-900/30 px-12 py-5 rounded-[1.5rem] border-2 border-indigo-700/50 shadow-lg tabular-nums leading-none">{match.liveScore.team1.sets} - {match.liveScore.team2.sets}</span>
                                      </div>
                                    </div>
                                  </div>
                                ) : match.score ? (
                                  <div className="flex flex-col items-center gap-4">
                                    <span className="text-indigo-400 font-black text-8xl animate-pulse tracking-[0.1em] bg-indigo-900/40 px-16 py-10 rounded-[4rem] border-4 border-indigo-500/30 inline-block shadow-[0_0_50px_rgba(99,102,241,0.2)]">
                                      {match.score}
                                    </span>
                                  </div>
                                ) : (
                                  <div className="relative flex items-center justify-center opacity-20">
                                    <div className="h-px w-32 bg-slate-500" />
                                    <span className="mx-8 text-7xl font-black italic">VS</span>
                                    <div className="h-px w-32 bg-slate-500" />
                                  </div>
                                )}
                              </div>

                              <div className="bg-slate-800/80 p-8 rounded-[2rem] text-4xl font-black break-words whitespace-normal text-center flex flex-col items-center justify-center relative shadow-inner border border-slate-700">
                                {team2?.photoUrl && (
                                  <img src={team2.photoUrl} alt="" className="w-16 h-16 rounded-2xl object-cover border-2 border-white/20 absolute left-8" />
                                )}
                                <span className="px-16 text-center">{team2?.name || 'En attente...'}</span>
                                {team2?.seed && (
                                  <span className="bg-emerald-500 text-white px-4 py-1 rounded-xl text-sm font-black absolute right-8 shadow-lg">
                                    TDS {team2.seed}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {currentActiveMatches.length === 0 && (
                        <div className="col-span-full h-[60vh] flex flex-col items-center justify-center text-center space-y-8">
                          <div className="w-32 h-32 bg-slate-800 rounded-full flex items-center justify-center text-slate-700">
                            <Clock className="w-16 h-16" />
                          </div>
                          <p className="text-4xl font-black text-slate-700 uppercase tracking-widest">Aucun match en cours</p>
                        </div>
                      )}
                    </div>
                    
                    {/* Pagination indicator fixed at bottom */}
                    <div className="fixed bottom-8 left-0 right-0 flex justify-center gap-4 z-50">
                      {Array.from({length: totalTVPages}).map((_, i) => (
                        <div key={i} className={`w-5 h-5 rounded-full transition-all duration-500 ${i === currentTVPage ? 'bg-sky-400 scale-150 shadow-[0_0_15px_rgba(56,189,248,0.6)]' : 'bg-slate-800'}`} />
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Share Modal */}
      <AnimatePresence>
        {showShareModal && tournamentId && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4 print:hidden"
            onClick={() => setShowShareModal(false)}
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-700"
            >
              <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
                <h3 className="text-xl font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  <Share2 className="w-6 h-6 text-indigo-500" />
                  Partager le Live Score
                </h3>
                <button 
                  onClick={() => setShowShareModal(false)}
                  className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors text-slate-500 dark:text-slate-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-8 flex flex-col items-center text-center space-y-6">
                <p className="text-slate-600 dark:text-slate-300 font-medium">
                  Flashez ce QR Code pour suivre les scores en direct depuis les gradins !
                </p>
                
                <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                  <QRCodeSVG 
                    value={getTournamentUrl(tournamentId, { view: '1' })}
                    size={200}
                    bgColor={"#ffffff"}
                    fgColor={"#0f172a"}
                    level={"Q"}
                    includeMargin={false}
                  />
                </div>
                
                {spectatorCount > 0 && (
                  <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-900/30 px-4 py-2 rounded-xl font-bold text-sm shadow-sm">
                    <Eye className="w-5 h-5" />
                    <span>{spectatorCount} spectateur{spectatorCount > 1 ? 's' : ''} connecté{spectatorCount > 1 ? 's' : ''}</span>
                  </div>
                )}
                
                <div className="w-full space-y-4">
                  {/* Spectator Link */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-sky-50/50 dark:bg-sky-950/20 p-3 rounded-2xl border border-sky-200 dark:border-sky-900/30 group hover:border-sky-500/50 transition-all">
                    <div className="flex-1 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-sky-500/10 flex items-center justify-center shrink-0">
                        <Eye className="w-5 h-5 text-sky-500" />
                      </div>
                      <div className="flex flex-col">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-sky-900 dark:text-sky-400 uppercase tracking-tight">Lien Public</span>
                          <span className="text-[9px] font-bold text-emerald-500 uppercase bg-emerald-50 dark:bg-emerald-900/20 px-1.5 py-0.5 rounded-full">Spectateurs</span>
                        </div>
                        <span className="text-[10px] font-bold text-sky-700/50 dark:text-sky-500/50 truncate max-w-[180px]">Suivi des scores & Pronostics</span>
                      </div>
                    </div>
                    <button 
                      onClick={() => {
                        navigator.clipboard.writeText(getTournamentUrl(tournamentId, { view: '1' }));
                        setCopyTooltip('spectator');
                        setTimeout(() => setCopyTooltip(null), 2000);
                      }}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-600 text-white rounded-xl font-black text-xs hover:bg-sky-700 active:scale-95 transition-all shadow-lg shadow-sky-600/20 shrink-0"
                    >
                      {copyTooltip === 'spectator' ? <Check className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      <span>{copyTooltip === 'spectator' ? 'COPIÉ !' : 'COPIER'}</span>
                    </button>
                  </div>

                  {!isSpectator && (
                    <div className="w-full space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                      {/* Admin Link */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-amber-50/50 dark:bg-amber-950/20 p-3 rounded-2xl border border-amber-200 dark:border-amber-900/30 group hover:border-amber-500/50 transition-all">
                        <div className="flex-1 flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
                            <ShieldAlert className="w-5 h-5 text-amber-500" />
                          </div>
                          <div className="flex flex-col">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-black text-amber-900 dark:text-amber-500 uppercase tracking-tight">Lien Admin</span>
                              <span className="text-[9px] font-bold text-indigo-400 uppercase bg-indigo-50 dark:bg-indigo-900/20 px-1.5 py-0.5 rounded-full">Privé</span>
                            </div>
                            <span className="text-[10px] font-bold text-amber-700/50 truncate max-w-[180px]">Gestion complète (Secret)</span>
                          </div>
                        </div>
                        <button 
                          onClick={() => {
                            navigator.clipboard.writeText(getTournamentUrl(tournamentId, { edit: '1' }));
                            setCopyTooltip('admin');
                            setTimeout(() => setCopyTooltip(null), 2000);
                          }}
                          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-600 text-white rounded-xl font-black text-xs hover:bg-amber-700 active:scale-95 transition-all shadow-lg shadow-amber-600/20 shrink-0"
                        >
                          {copyTooltip === 'admin' ? <Check className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
                          <span>{copyTooltip === 'admin' ? 'COPIÉ !' : 'COPIER'}</span>
                        </button>
                      </div>

                      {/* Umpire Link */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 rounded-2xl border border-emerald-200 dark:border-emerald-900/30 group hover:border-emerald-500/50 transition-all">
                        <div className="flex-1 flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                            <Settings className="w-5 h-5 text-emerald-500" />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-sm font-black text-emerald-900 dark:text-emerald-500 uppercase tracking-tight">Lien Arbitre</span>
                            <span className="text-[10px] font-bold text-emerald-700/50 truncate max-w-[180px]">Scores uniquement</span>
                          </div>
                        </div>
                        <button 
                          onClick={() => {
                            navigator.clipboard.writeText(getTournamentUrl(tournamentId, { umpire: '1' }));
                            setCopyTooltip('umpire');
                            setTimeout(() => setCopyTooltip(null), 2000);
                          }}
                          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl font-black text-xs hover:bg-emerald-700 active:scale-95 transition-all shadow-lg shadow-emerald-600/20 shrink-0"
                        >
                          {copyTooltip === 'umpire' ? <Check className="w-4 h-4" /> : <Settings className="w-4 h-4" />}
                          <span>{copyTooltip === 'umpire' ? 'COPIÉ !' : 'COPIER'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showTutorialModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4 print:hidden"
            onClick={() => setShowTutorialModal(false)}
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 dark:border-slate-700 max-h-[90vh] flex flex-col"
            >
              <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-indigo-50 dark:bg-indigo-900/20">
                <h3 className="text-xl font-black text-indigo-800 dark:text-indigo-300 flex items-center gap-2">
                  <BookOpen className="w-6 h-6 text-indigo-500" />
                  Didacticiel / Guide des Fonctionnalités
                </h3>
                <button onClick={() => setShowTutorialModal(false)} className="p-2 text-indigo-500 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 rounded-xl transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-8 overflow-y-auto">
                <div className="bg-indigo-50 dark:bg-indigo-900/20 p-4 rounded-xl border border-indigo-100 dark:border-indigo-800/30">
                  <p className="text-sm font-medium text-indigo-800 dark:text-indigo-300">
                    Bienvenue dans le guide détaillé ! Voici une notice pas-à-pas pour maîtriser toutes les fonctionnalités cachées ou avancées de Padel Manager.
                  </p>
                </div>

                <div className="space-y-4">
                  <h4 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-yellow-500" />
                    1. Création, Paramétrage & Heures de Match
                  </h4>
                  <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-3 list-decimal pl-5">
                    <li><strong>Saisie générale :</strong> Sur la première page, entrez le nom complet du tournoi, la catégorie et le <strong>Juge-Arbitre (JA)</strong>.</li>
                    <li><strong>Heure de 1er Match :</strong> Dans la gestion des équipes, vous pouvez générer automatiquement l'heure du 1er match pour toutes les équipes ou l'ajuster individuellement. Le récapitulatif permet de convoquer les joueurs avec précision.</li>
                    <li><strong>Import CSV :</strong> Gagnez un temps fou en préparant un fichier CSV "Equipe/Joueur 1/Joueur 2/Points". Cliquez sur "Import CSV/Coller" pour importer instantanément votre liste !</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h4 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
                    <Star className="w-5 h-5 text-amber-500" />
                    2. Protection et Têtes de Série (TDS)
                  </h4>
                  <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-3 list-decimal pl-5">
                    <li><strong>Placement optimisé :</strong> Dans la liste des équipes, vous pouvez spécifier <em>"TDS 1"</em>, <em>"TDS 2"</em> etc., juste à droite du nom de l'équipe (ou calculer automatiquement le classement via le poids de l'équipe).</li>
                    <li>Le système place automatiquement les meilleures Têtes de Série aux extrémités opposées du tableau (ou de Poules) afin qu'elles ne se rencontrent qu'en Finale.</li>
                    <li>S'il n'y a pas assez d'équipes (ex: 12 au lieu de 16), les <strong>"BYE"</strong> (Exemptions) sont automatiquement attribués en priorité aux meilleures Têtes de Série.</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h4 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
                    <Zap className="w-5 h-5 text-indigo-500" />
                    3. Suivi des Matchs & Live Score
                  </h4>
                  <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-3 list-decimal pl-5">
                    <li><strong>Statut du Match :</strong> En cliquant sur un match, définissez son statut : <em>En Attente</em>, <em>Appelé</em>, <em>Échauffement</em>, <em>En Cours</em>. S'il y a un retard, le bloc du match clignote ou affiche un indicateur (+15min en rouge).</li>
                    <li><strong>Saisie de Score Simple :</strong> Tapez directement le score final (ex: "6-4 6-3") dans l'encart prévu.</li>
                    <li><strong>Live Score Point par Point :</strong> Utilisez les boutons "+" et "-" pour faire du "Point par Point". Ce mode alimente la section <strong>"Matchs en cours"</strong>. Les points "15, 30, 40, Avantage" s'afficheront en temps réel et en direct pour les spectateurs distants et le Mode TV !</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h4 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-emerald-500" />
                    4. Planning, Drag & Drop et Gestion
                  </h4>
                  <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-3 list-decimal pl-5">
                    <li><strong>Planning Visuel :</strong> L'onglet Planning regroupe tous les matchs de tous les tableaux. Pour l'organiser, utilisez le bouton d'ordonnancement intelligent.</li>
                    <li><strong>Drag and Drop Manuel :</strong> Vous voulez forcer l'ordre de certains matchs ? Attrapez l'icône de poignée (à gauche) des matchs du planning et <strong>déplacez-les manuellement vers le haut ou bas</strong>. L'ordre sera sauvegardé et partagé instantanément !</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h4 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
                    <Camera className="w-5 h-5 text-pink-500" />
                    5. Photos, Image Partageable, "Gazette" & Affichage
                  </h4>
                  <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-3 list-decimal pl-5">
                    <li><strong>Partage PNG :</strong> Partout dans l'interface, repérez le <strong>bouton Appareil Photo</strong> (sous les tableaux ou classements). Cliquez dessus pour générer une belle image PNG sans fond de votre tableau pour l'envoyer sur les réseaux ou WhatsApp instantanément !</li>
                    <li><strong>Photos des Joueurs :</strong> Importez leurs vrais visages (icônes d'appareil photo à côté des noms) pour rendre le tournoi hyper-pro.</li>
                    <li><strong>La Gazette du Padel (IA) :</strong> Accessible via le joli bouton "La Gazette", l'application va analyser de manière 100% autonome tous les scores de la journée (les remontadas, les doubles forfaits, les victoires écrasantes) et rédiger un article humoristique façon L'Équipe !</li>
                    <li><strong>Cartes Statistiques "FUT" :</strong> Dans l'onglet Classement, la petite carte dorée permet de générer des cartes virtuelles avec calcul auto des notes de force pour chaque équipe.</li>
                    <li><strong>Mode Sombre / Clair :</strong> Un bouton Soleil/Lune est disponible en bas pour basculer à tout moment entre le thème clair et le thème sombre, idéal pour la lecture en soirée ou selon votre préférence.</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h4 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
                    <Cloud className="w-5 h-5 text-emerald-500" />
                    6. Cloud & Rendu Spectateur
                  </h4>
                  <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-3 list-decimal pl-5">
                    <li>Activez le <strong>Partage Cloud</strong> pour obtenir un Lien Spectateur ou QR Code.</li>
                    <li>Les spectateurs distants accéderont à une interface allégée en temps réel et ne pourront rien modifier.</li>
                    <li><strong>Emojis Live :</strong> Les spectateurs peuvent envoyer des emojis qui s'afficheront en temps réel sur l'écran général.</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h4 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-amber-500" />
                    7. Pronostics & Gamification
                  </h4>
                  <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-3 list-decimal pl-5">
                    <li><strong>Pronostics en ligne :</strong> Depuis le lien spectateur, le public vote sur chaque match du tableau avec son pseudo de parieur.</li>
                    <li><strong>Calcul automatique :</strong> Dès qu'un score est validé, les spectateurs remportent des <strong>points dynamiques (Côtes)</strong> qui varient selon l'avancée dans le tournoi (poules=10pts, finale=25pts) et la répartition des votes.</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h4 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
                    <MonitorPlay className="w-5 h-5 text-rose-500" />
                    8. Notifications (Globales & Individuelles) et Mode TV
                  </h4>
                  <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-3 list-decimal pl-5">
                    <li><strong>Notifications Desktop/Push (Global) :</strong> Cliquez sur la grosse cloche en haut du menu pour les activer. Dès qu'un match passe en statut "Appelé", vous recevez une notification sur votre appareil. Idéal pour être tenu au courant de tous les appels micro !</li>
                    <li><strong>Notifications Individuelles (Abonnement Équipe) :</strong> Un joueur peut cliquer sur la petite clochette présente sur le profil de n'importe quelle équipe (dans l'onglet Classement). Il ne recevra de notification Push <em>que</em> lorsque cette équipe précise sera appelée !</li>
                    <li><strong>Mode TV :</strong> Un mode d'affichage plein écran qui boucle sur le Tableau, le Classement, et les Matchs en Live. Si activé sur un PC avec haut-parleurs, une voix de robot lirea les annonces de matchs appelés !</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h4 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
                    <Zap className="w-5 h-5 text-cyan-400" />
                    9. L'Entrée des Stars (Mode Show immersif)
                  </h4>
                  <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-3 list-decimal pl-5">
                    <li><strong>Le Grand Show :</strong> Pour les Demi-finales ou Finales, lancez le mode <strong>"Entrée des Stars" 🌟</strong> (icône étincelles sur le bloc match). Cela ouvre une présentation plein écran ultra-stylisée avec des néons bleus/roses et des effets de flash.</li>
                    <li><strong>Comparatif de Force :</strong> Le public voit s'afficher les Cartes FUT des deux équipes face-à-face, avec une comparaison directe de leurs statistiques de force (Attaque, Défense, Mental).</li>
                    <li><strong>Ambiance Sonore :</strong> Vous pouvez activer une ambiance musicale épique directement depuis cet écran pour faire monter la pression avant le premier service !</li>
                  </ul>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      
      <AnimatePresence>
        {deleteConfirmId && (
          <div className="fixed inset-0 z-[500] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteConfirmId(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 shadow-2xl border border-slate-200 dark:border-slate-800"
            >
              <div className="w-20 h-20 bg-red-100 dark:bg-red-900/30 rounded-[2rem] flex items-center justify-center mx-auto mb-6 shadow-inner">
                <Trash2 className="w-10 h-10 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-2xl font-black text-slate-800 dark:text-white text-center mb-2 uppercase tracking-tight">Supprimer ?</h3>
              <p className="text-slate-500 dark:text-slate-400 text-center mb-8 font-medium leading-relaxed">
                Cette action est irréversible. Toutes les données seront définitivement perdues.
              </p>
              <div className="flex gap-4">
                <button 
                  onClick={() => setDeleteConfirmId(null)}
                  className="flex-1 px-6 py-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all border border-slate-200 dark:border-slate-700"
                >
                  Annuler
                </button>
                <button 
                  onClick={async () => {
                    if (deleteConfirmId) {
                      const idToDelete = deleteConfirmId;
                      setDeleteConfirmId(null);
                      try {
                        await deleteDoc(doc(db, 'tournaments', idToDelete));
                      } catch (err) {
                        console.error("Delete error:", err);
                        alert("Erreur lors de la suppression.");
                      }
                    }
                  }}
                  className="flex-1 px-6 py-4 rounded-2xl bg-red-600 text-white font-bold hover:bg-red-700 transition-all shadow-lg shadow-red-600/20 active:scale-95"
                >
                  Supprimer
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bettor Profile Modal */}
      <AnimatePresence>
        {selectedBettorProfile && (
          <div className="fixed inset-0 z-[500] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => setSelectedBettorProfile(null)}
            />
            <motion.div 
              initial={{ scale: 0.95, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 20, opacity: 0 }}
              className="relative w-full max-w-lg bg-white dark:bg-slate-900 shadow-2xl rounded-[2rem] border border-slate-100 dark:border-slate-800 overflow-hidden flex flex-col max-h-[85vh] z-10"
            >
              {/* Header */}
              <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 relative">
                <button onClick={() => setSelectedBettorProfile(null)} className="absolute top-6 right-6 text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center shrink-0 shadow-inner">
                    <Target className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-800 dark:text-white truncate pr-6">{selectedBettorProfile.name}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-sm font-bold text-slate-500 dark:text-slate-400">
                        {selectedBettorProfile.points} points
                      </span>
                      {selectedBettorProfile.currentStreak >= 3 && (
                        <span className="bg-rose-100 dark:bg-rose-950/40 text-rose-500 text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-lg flex items-center gap-1 shadow-sm">
                          <Flame className="w-3 h-3" /> En feu
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Stats Grid */}
              <div className="p-5 sm:p-6 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800">
                <div className="grid grid-cols-3 gap-3 sm:gap-4">
                  <div className="flex flex-col items-center p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-700/50">
                    <span className="text-[9px] sm:text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">Victoires</span>
                    <span className="text-lg font-black text-emerald-500">{selectedBettorProfile.correct} / {selectedBettorProfile.finishedTotal}</span>
                    <span className="text-[9px] text-slate-400 mt-0.5 font-bold">
                      {selectedBettorProfile.finishedTotal > 0 ? Math.round((selectedBettorProfile.correct / selectedBettorProfile.finishedTotal) * 100) : 0}% succès
                    </span>
                  </div>
                  <div className="flex flex-col items-center p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-700/50">
                    <span className="text-[9px] sm:text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">En Cours</span>
                    <span className="text-lg font-black text-amber-500">{selectedBettorProfile.total - selectedBettorProfile.finishedTotal}</span>
                    <span className="text-[9px] text-slate-400 mt-0.5 font-bold">Matchs actifs</span>
                  </div>
                  <div className="flex flex-col items-center p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-700/50">
                    <span className="text-[9px] sm:text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">Max Streak</span>
                    <span className="text-lg font-black text-rose-500 flex items-center gap-1">
                      {selectedBettorProfile.maxStreak} <Flame className="w-4 h-4 opacity-70" />
                    </span>
                    <span className="text-[9px] text-slate-400 mt-0.5 font-bold">D'affilée</span>
                  </div>
                </div>
              </div>

              {/* History List */}
              <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar bg-slate-50/50 dark:bg-slate-900/50 min-h-[200px]">
                <h4 className="text-xs font-black uppercase text-slate-400 tracking-widest mb-4">Historique des pronostics</h4>
                <div className="space-y-3">
                  {selectedBettorProfile.history.slice().reverse().map((item: any, i: number) => {
                    const match = item.match;
                    const team1 = teams.find(t => t.id === match.team1Id);
                    const team2 = teams.find(t => t.id === match.team2Id);
                    const votedTeam = teams.find(t => t.id === item.pred.votedTeamId);
                    
                    return (
                      <div key={i} className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/50 rounded-2xl p-3 sm:p-4 flex flex-col gap-2 relative overflow-hidden transition-all hover:border-slate-200 dark:hover:border-slate-600 shadow-sm">
                        {/* Status bar */}
                        <div className={`absolute left-0 top-0 bottom-0 w-1 ${
                          item.isFinished 
                            ? (item.isCorrect ? 'bg-emerald-400' : 'bg-rose-400')
                            : 'bg-amber-400'
                        }`} />
                        
                        <div className="pl-2">
                          <div className="flex justify-between items-start mb-1.5">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">{getMatchStageLabel(match)}</span>
                            {item.isFinished ? (
                              item.isCorrect ? (
                                <span className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-800/50 text-emerald-600 dark:text-emerald-400 text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider flex items-center gap-1 shadow-sm">
                                  ✓ +{item.pointsAwarded} pts
                                </span>
                              ) : (
                                <span className="bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-800/50 text-rose-600 dark:text-rose-400 text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider shadow-sm">
                                  ✗ 0 pt
                                </span>
                              )
                            ) : (
                              <span className="bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-800/50 text-amber-600 dark:text-amber-400 text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider shadow-sm flex items-center gap-1">
                                ⏳ Attente
                              </span>
                            )}
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <span className="font-bold text-slate-800 dark:text-slate-200 text-sm leading-tight">
                              {team1?.name} <span className="text-slate-400 font-normal text-xs mx-0.5">vs</span> {team2?.name}
                            </span>
                            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900/50 rounded-lg p-2 border border-slate-100 dark:border-slate-800/50">
                               <Target className="w-3.5 h-3.5 text-indigo-400" />
                               <span className="text-xs text-indigo-600 dark:text-indigo-400 font-bold truncate">
                                 Pronostic: {votedTeam?.name || 'Inconnu'}
                               </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {selectedBettorProfile.history.length === 0 && (
                     <div className="text-center p-6 bg-slate-100/50 dark:bg-slate-800/20 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-400 text-sm font-bold">Aucun pronostic enregistré</div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Voter Nickname Requirement Modal */}
      <AnimatePresence>
        {showNicknameModal && (
          <div className="fixed inset-0 z-[500] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setShowNicknameModal(false);
                setPendingVoteData(null);
              }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 shadow-2xl border border-slate-200 dark:border-slate-800"
            >
              <div className="w-20 h-20 bg-indigo-50 dark:bg-indigo-950/40 rounded-[2rem] flex items-center justify-center mx-auto mb-6 shadow-inner border border-indigo-100 dark:border-indigo-900/30">
                <span className="text-4xl">🎯</span>
              </div>
              
              <h3 className="text-2xl font-black text-slate-800 dark:text-white text-center mb-2 uppercase tracking-tight">Pseudo Requis</h3>
              <p className="text-slate-500 dark:text-slate-400 text-center mb-6 text-sm font-medium leading-relaxed">
                Choisis un pseudo de parieur unique pour valider ton pronostic et grimper dans le classement des Experts !
              </p>

              <div className="mb-6">
                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-2 text-left">Ton Pseudo de parieur :</label>
                <input
                  type="text"
                  placeholder="Pseudo (ex: Charles Padel, Carlito)"
                  value={tempNickname}
                  onChange={(e) => setTempNickname(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && tempNickname.trim() && !isNicknameTaken(tempNickname)) {
                      handleSaveNicknameAndVote();
                    }
                  }}
                  autoFocus
                  className={`w-full bg-slate-50 dark:bg-slate-950 border rounded-2xl px-4 py-3 text-sm font-bold text-slate-800 dark:text-white focus:outline-none focus:ring-2 transition-all shadow-sm ${
                    isNicknameTaken(tempNickname)
                      ? 'border-rose-500 focus:ring-rose-500'
                      : 'border-slate-200 dark:border-slate-800 focus:ring-indigo-500'
                  }`}
                />
                {isNicknameTaken(tempNickname) && (
                  <span className="text-[10px] text-rose-500 mt-2 block font-bold text-left">
                    ⚠️ Ce pseudo est déjà utilisé par un autre parieur.
                  </span>
                )}
                {!tempNickname.trim() && (
                  <span className="text-[10px] text-amber-500 mt-2 block font-medium text-left">
                    ⚠️ Choisis un pseudo pour valider ton pronostic.
                  </span>
                )}
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={() => {
                    setShowNicknameModal(false);
                    setPendingVoteData(null);
                  }}
                  className="flex-1 px-5 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all border border-slate-200 dark:border-slate-700 text-sm"
                >
                  Annuler
                </button>
                <button 
                  onClick={handleSaveNicknameAndVote}
                  disabled={!tempNickname.trim() || isNicknameTaken(tempNickname)}
                  className="flex-1 px-5 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold transition-all shadow-lg shadow-indigo-600/20 active:scale-95 text-sm"
                >
                  Valider et voter
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Social Media Match Poster Generator Modal */}
      <AnimatePresence>
        {showPosterModal && posterMatch && (() => {
          const posterTeam1 = teams.find(t => t.id === posterMatch.team1Id);
          const posterTeam2 = teams.find(t => t.id === posterMatch.team2Id);
          
          const posterThemeStyles = {
            'glow-neon': {
              bgClass: 'bg-slate-950 text-white',
              glowFrom: 'bg-cyan-500',
              glowTo: 'bg-rose-500',
              lineGradient: 'from-cyan-400 to-rose-400',
              headlineGradient: 'from-white via-cyan-300 to-rose-400',
              team1Color: '#06b6d4',
              team2Color: '#ec4899',
              cardTitle: 'NEON ELECTRIQUE'
            },
            'purple-haze': {
              bgClass: 'bg-slate-950 text-white',
              glowFrom: 'bg-violet-600',
              glowTo: 'bg-cyan-400',
              lineGradient: 'from-purple-500 to-cyan-400',
              headlineGradient: 'from-white via-violet-300 to-cyan-400',
              team1Color: '#8b5cf6',
              team2Color: '#22d3ee',
              cardTitle: 'PURPLE POWER'
            },
            'cyberpunk': {
              bgClass: 'bg-neutral-950 text-white',
              glowFrom: 'bg-lime-500',
              glowTo: 'bg-yellow-400',
              lineGradient: 'from-lime-400 to-yellow-400',
              headlineGradient: 'from-white via-lime-300 to-yellow-400',
              team1Color: '#84cc16',
              team2Color: '#eab308',
              cardTitle: 'CYBER TECH'
            },
            'sunset-glow': {
              bgClass: 'bg-neutral-950 text-white',
              glowFrom: 'bg-orange-600',
              glowTo: 'bg-red-500',
              lineGradient: 'from-orange-500 to-red-400',
              headlineGradient: 'from-white via-orange-300 to-red-400',
              team1Color: '#f97316',
              team2Color: '#ef4444',
              cardTitle: 'SUNSET VIBES'
            }
          };

          const currentTheme = posterThemeStyles[posterColorTheme];

          const downloadPoster = async () => {
            const element = document.getElementById('poster-story-canvas');
            if (!element) return;
            setIsGeneratingPoster(true);
            try {
              await new Promise(resolve => setTimeout(resolve, 300));
              const dataUrl = await toPng(element, {
                pixelRatio: 2,
                width: 1080,
                height: 1920,
                style: {
                  transform: 'scale(1)',
                  margin: '0',
                  padding: '0',
                },
                cacheBust: true,
              });

              const link = document.createElement('a');
              link.download = `Affiche-Match-${posterTeam1?.name || 'T1'}-vs-${posterTeam2?.name || 'T2'}.png`;
              link.href = dataUrl;
              link.click();
            } catch (err) {
              console.error("Failed to generate story poster", err);
              alert("Erreur lors de la génération de l'affiche de match.");
            } finally {
              setIsGeneratingPoster(false);
            }
          };

          return (
            <div className="fixed inset-0 z-[500] flex items-center justify-center p-4 overflow-y-auto bg-slate-950/80 backdrop-blur-md">
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowPosterModal(false)}
                className="absolute inset-0 cursor-pointer"
              />
              
              <motion.div 
                initial={{ scale: 0.95, y: 30, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.95, y: 30, opacity: 0 }}
                transition={{ type: "spring", damping: 25, stiffness: 350 }}
                className="relative w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-[2.5rem] shadow-2xl xl:grid xl:grid-cols-12 overflow-hidden z-10"
              >
                {/* Customizations panel on Left */}
                <div className="xl:col-span-5 p-6 sm:p-8 flex flex-col justify-between border-b xl:border-b-0 xl:border-r border-slate-800 overflow-y-auto max-h-[85vh]">
                  <div>
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-purple-600 to-pink-500 flex items-center justify-center text-white shadow-lg shadow-purple-500/20">
                        <Camera className="w-6 h-6 animate-pulse" />
                      </div>
                      <div>
                        <h3 className="text-xl font-black text-white uppercase tracking-tight">Générateur d'Affiche</h3>
                        <p className="text-xs font-bold text-slate-400">Prêt au format Story Instagram / WhatsApp ⚡</p>
                      </div>
                    </div>

                    <div className="space-y-5">
                      {/* Themes selection */}
                      <div>
                        <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-2.5">Style Visuels Néon :</label>
                        <div className="grid grid-cols-2 gap-2">
                          {(Object.keys(posterThemeStyles) as Array<keyof typeof posterThemeStyles>).map((themeKey) => (
                            <button
                              key={themeKey}
                              type="button"
                              onClick={() => setPosterColorTheme(themeKey)}
                              className={`px-3 py-2.5 rounded-xl border-2 text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                                posterColorTheme === themeKey
                                  ? 'border-indigo-500 bg-indigo-500/10 text-white shadow-lg ring-1 ring-indigo-500/30'
                                  : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-300'
                              }`}
                            >
                              <span className="capitalize">{themeKey.replace('-', ' ')}</span>
                              <div className="h-1.5 w-10 rounded-full mt-1 bg-gradient-to-r" style={{
                                backgroundImage: `linear-gradient(to right, ${posterThemeStyles[themeKey].team1Color}, ${posterThemeStyles[themeKey].team2Color})`
                              }} />
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Header input custom */}
                      <div>
                        <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-2">Titre / Headline de l'Affiche :</label>
                        <div className="grid grid-cols-3 gap-1.5 mb-2">
                          {['MATCHDAY', 'CHOC DU JOUR', 'DEMI-FINALE', 'FINALE', 'LE CHOC', 'AFFICHE'].map((hl) => (
                            <button
                              key={hl}
                              type="button"
                              onClick={() => setPosterHeadline(hl)}
                              className={`py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all border cursor-pointer ${
                                posterHeadline === hl
                                  ? 'border-purple-500 bg-purple-500/15 text-purple-300'
                                  : 'border-slate-800 bg-slate-950/40 text-slate-400 hover:border-slate-700 hover:text-slate-300'
                              }`}
                            >
                              {hl}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={posterHeadline}
                          onChange={(e) => setPosterHeadline(e.target.value.toUpperCase())}
                          placeholder="TITRE PERSONNALISÉ"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>

                      {/* Adjust time & court info */}
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1.5">Horaire :</label>
                          <input
                            type="text"
                            value={customTime}
                            onChange={(e) => setCustomTime(e.target.value)}
                            placeholder="ex: 14h30"
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1.5">Terrain / Piste :</label>
                          <input
                            type="text"
                            value={customCourt}
                            onChange={(e) => setCustomCourt(e.target.value)}
                            placeholder="ex: Piste Centrale"
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                      </div>

                      <div className="bg-slate-950/50 p-4 rounded-2xl border border-slate-800 text-[10px] font-medium text-slate-400 leading-relaxed space-y-2">
                        <p className="font-bold text-indigo-400 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 animate-bounce" /> Smart-Sharing QR Code Inclus :
                        </p>
                        <p>Le QR Code en bas de l'affiche est fonctionnel ! Vos abonnés Instagram ou contacts WhatsApp pourront directement scanner le poster pour accéder en temps réel aux scores en direct du tournoi.</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 mt-8">
                    <button
                      type="button"
                      onClick={downloadPoster}
                      disabled={isGeneratingPoster}
                      className="w-full py-4 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-500 hover:from-purple-500 hover:to-pink-400 text-white font-black text-sm uppercase tracking-wider transition-all shadow-xl shadow-purple-500/20 active:scale-95 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isGeneratingPoster ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          Génération en cours...
                        </>
                      ) : (
                        <>
                          <Download className="w-4 h-4" />
                          Télécharger la Story
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPosterModal(false)}
                      className="w-full py-2 text-xs font-black text-slate-500 hover:text-slate-300 uppercase tracking-widest transition-all cursor-pointer"
                    >
                      Annuler et fermer
                    </button>
                  </div>
                </div>

                {/* Simulated smartphone Story canvas preview on Right */}
                <div className="xl:col-span-7 bg-slate-950/80 p-6 flex items-center justify-center relative overflow-hidden" style={{ minHeight: '680px' }}>
                  {/* Neon decorative background glow blur */}
                  <div className="absolute inset-0 z-0 pointer-events-none opacity-20 bg-[radial-gradient(#4f46e5_1px,transparent_1px)] [background-size:16px_16px]" />
                  
                  {/* Scrollable mockup wrapper */}
                  <div className="w-[342px] h-[608px] relative rounded-3xl overflow-hidden shadow-2xl border border-slate-800 z-10 bg-slate-900">
                    
                    {/* High res preview element scaled down 0.3166 to fit 342x608 screen */}
                    <div 
                      id="poster-story-canvas"
                      style={{
                        width: '1080px',
                        height: '1920px',
                        transform: 'scale(0.316666)',
                        transformOrigin: 'top left',
                        position: 'absolute',
                        left: 0,
                        top: 0
                      }}
                      className={`flex flex-col justify-between p-14 relative ${currentTheme.bgClass} overflow-hidden`}
                    >
                      {/* Grid background mesh overlay */}
                      <div className="absolute inset-0 opacity-20 mix-blend-overlay bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:32px_32px]" />
                      
                      {/* Diagonal glowing lines */}
                      <div className="absolute inset-0 z-0 opacity-15">
                        <div className={`absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r ${currentTheme.lineGradient} transform -rotate-12 blur-sm`} />
                        <div className={`absolute bottom-0 left-0 w-full h-[3px] bg-gradient-to-r ${currentTheme.lineGradient} transform rotate-12 blur-sm`} />
                      </div>

                      {/* Top sphere light */}
                      <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full blur-[140px] opacity-25 ${currentTheme.glowFrom}`} />
                      
                      {/* Bottom sphere light */}
                      <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full blur-[140px] opacity-25 ${currentTheme.glowTo}`} />

                      {/* Header Logo & Tournament Info */}
                      <div className="flex flex-col items-center text-center mt-6 relative z-10">
                        <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md px-6 py-2 rounded-2xl border border-white/15 shadow-lg">
                          <Trophy className="w-6 h-6 text-amber-400" />
                          <span className="text-sm font-black tracking-[0.25em] text-white uppercase">{tournamentType || 'TOURNOI'}</span>
                        </div>
                        
                        <h1 className="text-4xl font-black text-white uppercase tracking-tight mt-6 leading-tight max-w-[800px] drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)]">
                          {tournamentName || 'GRAND PADEL TOUR'}
                        </h1>
                        
                        <div className={`h-1.5 w-48 rounded-full mt-4 bg-gradient-to-r ${currentTheme.lineGradient} shadow-lg`} />
                        
                        <span className="text-lg font-black text-slate-400 uppercase tracking-[0.25em] mt-3">
                          {category || 'P100 CATEGORIE'}
                        </span>
                      </div>

                      {/* Headline (e.g., MATCHDAY) */}
                      <div className="flex flex-col items-center justify-center my-4 relative z-10 text-center">
                        <span className={`text-[100px] font-black italic tracking-widest text-transparent bg-clip-text bg-gradient-to-b ${currentTheme.headlineGradient} uppercase drop-shadow-[0_12px_24px_rgba(0,0,0,0.6)]`}>
                          {posterHeadline}
                        </span>
                        <span className="text-xl font-black text-white/50 tracking-[0.4em] uppercase -mt-4">
                          {getMatchStageLabel(posterMatch).toUpperCase()}
                        </span>
                      </div>

                      {/* Matchup with Players Photos & Names */}
                      <div className="flex flex-col items-center justify-center gap-6 relative z-10">
                        
                        {/* Team 1 Card */}
                        <div className="w-[850px] bg-black/65 backdrop-blur-md rounded-[2.5rem] p-7 flex items-center gap-10 border-l-[12px] border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.5)]" style={{ borderColor: currentTheme.team1Color }}>
                          <div className="relative">
                            {posterTeam1?.photoUrl ? (
                              <img 
                                src={posterTeam1.photoUrl} 
                                alt={posterTeam1.name} 
                                className="w-32 h-32 object-cover rounded-[2rem] border-4 border-white/20 shadow-xl" 
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="w-32 h-32 rounded-[2rem] bg-gradient-to-br from-indigo-600 to-indigo-900 border-4 border-white/20 flex flex-col items-center justify-center text-white font-black text-4xl italic shadow-xl">
                                {posterTeam1?.player1?.charAt(0) || 'P'}{posterTeam1?.player2?.charAt(0) || '1'}
                              </div>
                            )}
                            <div className="absolute -top-3 -right-3 w-10 h-10 rounded-full bg-white flex items-center justify-center font-black text-slate-900 text-sm shadow-lg border border-slate-100 italic">T1</div>
                          </div>
                          
                          <div className="flex-1 flex flex-col items-start text-left">
                            <h2 className="text-[44px] font-black text-white uppercase tracking-tight leading-tight line-clamp-1">{posterTeam1?.name}</h2>
                            <p className="text-xl font-bold text-slate-400 capitalize whitespace-nowrap">{posterTeam1?.player1} & {posterTeam1?.player2}</p>
                          </div>
                        </div>

                        {/* VS element glowing */}
                        <div className="relative flex items-center justify-center h-12 w-full">
                          <div className="h-0.5 w-[300px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                          <div className="absolute bg-[#0b0f19] px-6 py-2 rounded-full border border-white/10 flex items-center justify-center shadow-xl">
                            <span className="text-2xl font-black italic text-white tracking-widest bg-gradient-to-r from-orange-400 to-amber-300 bg-clip-text text-transparent">VS</span>
                          </div>
                        </div>

                        {/* Team 2 Card */}
                        <div className="w-[850px] bg-black/65 backdrop-blur-md rounded-[2.5rem] p-7 flex items-center gap-10 border-l-[12px] border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.5)]" style={{ borderColor: currentTheme.team2Color }}>
                          <div className="relative">
                            {posterTeam2?.photoUrl ? (
                              <img 
                                src={posterTeam2.photoUrl} 
                                alt={posterTeam2.name} 
                                className="w-32 h-32 object-cover rounded-[2rem] border-4 border-white/20 shadow-xl" 
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="w-32 h-32 rounded-[2rem] bg-gradient-to-br from-pink-600 to-pink-900 border-4 border-white/20 flex flex-col items-center justify-center text-white font-black text-4xl italic shadow-xl">
                                {posterTeam2?.player1?.charAt(0) || 'P'}{posterTeam2?.player2?.charAt(0) || '2'}
                              </div>
                            )}
                            <div className="absolute -top-3 -right-3 w-10 h-10 rounded-full bg-white flex items-center justify-center font-black text-slate-900 text-sm shadow-lg border border-slate-100 italic">T2</div>
                          </div>
                          
                          <div className="flex-1 flex flex-col items-start text-left">
                            <h2 className="text-[44px] font-black text-white uppercase tracking-tight leading-tight line-clamp-1">{posterTeam2?.name}</h2>
                            <p className="text-xl font-bold text-slate-400 capitalize whitespace-nowrap">{posterTeam2?.player1} & {posterTeam2?.player2}</p>
                          </div>
                        </div>

                      </div>

                      {/* Date & Court Section */}
                      <div className="grid grid-cols-2 gap-8 w-[850px] mx-auto mt-2">
                        <div className="flex flex-col items-center justify-center bg-black/45 backdrop-blur-md border border-white/10 p-5 rounded-3xl shadow-xl">
                          <span className="text-sm font-black text-slate-500 tracking-wider mb-1 uppercase">HORAIRE</span>
                          <div className="flex items-center gap-3">
                            <Clock className="w-6 h-6 text-amber-400" />
                            <span className="text-2xl font-black text-white tracking-widest">{customTime || posterMatch.time || '--:--'}</span>
                          </div>
                        </div>
                        
                        <div className="flex flex-col items-center justify-center bg-black/45 backdrop-blur-md border border-white/10 p-5 rounded-3xl shadow-xl">
                          <span className="text-sm font-black text-slate-500 tracking-wider mb-1 uppercase">PISTE / COURT</span>
                          <div className="flex items-center gap-3">
                            <MapPin className="w-6 h-6 text-sky-400" />
                            <span className="text-2xl font-black text-white uppercase tracking-wide truncate max-w-[260px]">{customCourt || posterMatch.court || 'Piste'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Footer scan QR */}
                      <div className="w-[850px] mx-auto bg-black/60 backdrop-blur-md rounded-[2rem] p-5 border border-white/10 flex items-center justify-between mt-2 shadow-2xl">
                        <div className="flex flex-col items-start gap-1 text-left">
                          <div className="text-lg font-black text-white tracking-wider">
                            ⚡ MATCH LIVE SUR MOBILE
                          </div>
                          <p className="text-xs font-semibold text-slate-400">Scannez le code pour suivre les matchs en direct !</p>
                        </div>
                        
                        <div className="bg-white p-2.5 rounded-xl shadow-lg border border-white/10 shrink-0">
                          <QRCodeSVG 
                            value={getTournamentUrl(tournamentId, { view: '1' })}
                            size={90} 
                            level="H" 
                          />
                        </div>
                      </div>

                    </div>
                    
                  </div>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Walk-On Presentation (Entrée des Stars) Modal */}
      <AnimatePresence>
        {showWalkOnModal && walkOnMatch && (() => {
          const team1 = teams.find(t => t.id === walkOnMatch.team1Id);
          const team2 = teams.find(t => t.id === walkOnMatch.team2Id);
          const stats1 = team1 ? generateFutStats(team1, null) : null;
          const stats2 = team2 ? generateFutStats(team2, null) : null;

          return (
            <div className="fixed inset-0 z-[600] flex items-center justify-center bg-slate-950 overflow-hidden">
              {/* Background Immersive Layer */}
              <div className="absolute inset-0 overflow-hidden pointer-events-none">
                {/* Neon Accents */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[150%] h-[150%] bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.15)_0%,transparent_70%)] animate-pulse" />
                <div className="absolute top-0 w-full h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_20px_rgba(34,211,238,0.8)]" />
                <div className="absolute bottom-0 w-full h-1 bg-gradient-to-r from-transparent via-purple-500 to-transparent shadow-[0_0_20px_rgba(168,85,247,0.8)]" />
                
                {/* Moving Particles/Smoke effect */}
                <div className="absolute inset-0 opacity-30">
                  {[...Array(20)].map((_, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, scale: 0 }}
                      animate={{ 
                        opacity: [0, 0.5, 0], 
                        scale: [0.5, 1.5, 2],
                        x: [Math.random() * 2000 - 1000, Math.random() * 2000 - 1000],
                        y: [Math.random() * 2000 - 1000, Math.random() * 2000 - 1000]
                      }}
                      transition={{ duration: 5 + Math.random() * 5, repeat: Infinity, ease: "linear" }}
                      className="absolute w-64 h-64 bg-indigo-500/10 rounded-full blur-[80px]"
                    />
                  ))}
                </div>
              </div>

              <div className="relative w-full h-full flex flex-col items-center z-10 overflow-y-auto">
                {/* Top Header - Responsive & Sticky */}
                <div className="w-full flex justify-between items-start p-4 sm:p-12 sticky top-0 bg-[#050510]/80 backdrop-blur-xl z-20">
                  <motion.div 
                    initial={{ x: -100, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    className="flex flex-col"
                  >
                    <div className="flex items-center gap-2 mb-0.5 sm:mb-1">
                      <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-cyan-400 animate-ping" />
                      <span className="text-[10px] sm:text-xs font-black text-cyan-400 uppercase tracking-[0.3em] font-mono">Signal Live Transmission</span>
                    </div>
                    <h1 className="text-2xl sm:text-6xl font-black text-white italic uppercase tracking-tighter drop-shadow-2xl">
                      {getMatchStageLabel(walkOnMatch)}
                    </h1>
                  </motion.div>

                  <div className="flex items-center gap-4">
                    {audioNeedsResume && (
                      <motion.button
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        onClick={resumeWalkOnAudio}
                        className="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-white rounded-full font-black uppercase text-sm shadow-[0_0_20px_rgba(245,158,11,0.4)] animate-bounce flex items-center gap-2 z-50"
                      >
                        <Volume2 className="w-5 h-5" />
                        ACTIVER LE SON
                      </motion.button>
                    )}
                    
                    <button 
                      onClick={() => setWalkOnAudioEnabled(!walkOnAudioEnabled)}
                      className={`p-3 rounded-full transition-all border cursor-pointer ${walkOnAudioEnabled ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300' : 'bg-white/5 border-white/10 text-slate-500'}`}
                      title={walkOnAudioEnabled ? "Désactiver l'ambiance sonore" : "Activer l'ambiance sonore"}
                    >
                      {walkOnAudioEnabled ? <Volume2 className="w-6 h-6" /> : <VolumeX className="w-6 h-6" />}
                    </button>
                    
                    <button 
                      onClick={handleCloseWalkOnPresenter}
                      className="p-2 sm:p-3 bg-white/5 hover:bg-white/10 rounded-full text-white transition-all border border-white/10 cursor-pointer"
                    >
                      <X className="w-6 h-6 sm:w-8 sm:h-8" />
                    </button>
                  </div>
                </div>

                {/* Main Content: Face-to-Face Cards */}
                <div className="flex-1 w-full max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-start lg:justify-center gap-4 sm:gap-8 lg:gap-16 py-4 sm:py-8 px-4">
                  
                  {/* Team 1 Presentation */}
                  <motion.div 
                    initial={{ x: -100, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    className="perspective-[1000px] w-full lg:w-auto flex justify-center"
                  >
                    <div className="relative flex flex-col items-center">
                      {/* FUT Card T1 */}
                      <div 
                        className="scale-[0.65] sm:scale-[0.85] lg:scale-[1.1] origin-top sm:origin-center perspective-[1500px]"
                        onMouseMove={(e) => {
                           const rect = e.currentTarget.getBoundingClientRect();
                           const x = e.clientX - rect.left - rect.width/2;
                           const y = e.clientY - rect.top - rect.height/2;
                           const rx = -(y / (rect.height/2)) * 15;
                           const ry = (x / (rect.width/2)) * 15;
                           const card = document.getElementById('fut-card-t1');
                           const foil = document.getElementById('fut-foil-t1');
                           if (card) { card.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) translateZ(30px)`; }
                           if (foil) { 
                             foil.style.backgroundPosition = `${50 + (x/(rect.width/2))*50}% ${50 + (y/(rect.height/2))*50}%`; 
                             foil.style.opacity = '1'; 
                           }
                        }}
                        onMouseLeave={(e) => {
                           const card = document.getElementById('fut-card-t1');
                           const foil = document.getElementById('fut-foil-t1');
                           if (card) { card.style.transform = `rotateX(0deg) rotateY(0deg) translateZ(0px)`; }
                           if (foil) { foil.style.opacity = '0'; }
                        }}
                      >
                        {team1 && stats1 && (
                          <FutCardView team={team1} stats={stats1} themeColor="indigo" id="fut-card-t1" />
                        )}
                      </div>
                    </div>
                  </motion.div>

                  {/* VS Middle Element */}
                  <div className="flex flex-col items-center my-[-40px] sm:my-0">
                    <motion.div 
                      key="vs-main"
                      initial={{ scale: 0, opacity: 0, rotate: -180 }}
                      animate={{ scale: 1, opacity: 1, rotate: 0 }}
                      transition={{ delay: 0.5, type: "spring", stiffness: 100 }}
                      className="relative flex items-center justify-center"
                    >
                      <div className="absolute inset-0 bg-cyan-400 blur-[80px] opacity-20 animate-pulse" />
                      <div className="w-24 h-24 sm:w-48 sm:h-48 border-4 border-white/10 rounded-full flex items-center justify-center backdrop-blur-xl bg-white/5 shadow-[0_0_50px_rgba(34,211,238,0.2)]">
                        <span className="text-4xl sm:text-8xl font-black italic tracking-tighter text-transparent bg-clip-text bg-gradient-to-br from-white via-cyan-200 to-indigo-400 drop-shadow-[0_0_20px_rgba(255,255,255,0.4)]">
                          VS
                        </span>
                      </div>
                    </motion.div>
                    
                    <motion.div 
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 1 }}
                      className="mt-4 sm:mt-8 flex flex-col items-center"
                    >
                      <div className="px-5 py-1.5 bg-white/10 border border-white/20 rounded-full backdrop-blur-md">
                        <span className="text-sm sm:text-lg font-black text-white uppercase tracking-[0.2em]">{walkOnMatch.time || '--:--'}</span>
                      </div>
                      <span className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-widest mt-2">{walkOnMatch.court || 'Court Principal'}</span>
                    </motion.div>
                  </div>

                  {/* Team 2 Presentation */}
                  <motion.div 
                    initial={{ x: 100, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    className="perspective-[1000px] w-full lg:w-auto flex justify-center pb-20 sm:pb-0"
                  >
                    <div className="relative flex flex-col items-center">
                      {/* FUT Card T2 */}
                      <div 
                        className="scale-[0.65] sm:scale-[0.85] lg:scale-[1.1] origin-top sm:origin-center perspective-[1500px]"
                        onMouseMove={(e) => {
                           const rect = e.currentTarget.getBoundingClientRect();
                           const x = e.clientX - rect.left - rect.width/2;
                           const y = e.clientY - rect.top - rect.height/2;
                           const rx = -(y / (rect.height/2)) * 15;
                           const ry = (x / (rect.width/2)) * 15;
                           const card = document.getElementById('fut-card-t2');
                           const foil = document.getElementById('fut-foil-t2');
                           if (card) { card.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) translateZ(30px)`; }
                           if (foil) { 
                             foil.style.backgroundPosition = `${50 + (x/(rect.width/2))*50}% ${50 + (y/(rect.height/2))*50}%`; 
                             foil.style.opacity = '1'; 
                           }
                        }}
                        onMouseLeave={(e) => {
                           const card = document.getElementById('fut-card-t2');
                           const foil = document.getElementById('fut-foil-t2');
                           if (card) { card.style.transform = `rotateX(0deg) rotateY(0deg) translateZ(0px)`; }
                           if (foil) { foil.style.opacity = '0'; }
                        }}
                      >
                        {team2 && stats2 && (
                          <FutCardView team={team2} stats={stats2} themeColor="cyan" id="fut-card-t2" />
                        )}
                      </div>
                    </div>
                  </motion.div>

                </div>

                {/* Bottom Footer Details */}
                <motion.div 
                  initial={{ y: 50, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 1 }}
                  className="w-full flex flex-col items-center gap-3 bg-slate-900/60 backdrop-blur-2xl border-t border-white/10 p-4 sm:p-6 rounded-t-3xl"
                >
                  <div className="flex items-center gap-6">
                    <div className="flex flex-col items-center">
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Qualité de Jeu</span>
                      <div className="w-32 sm:w-48 h-1 bg-white/10 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: "85%" }}
                          className="h-full bg-gradient-to-r from-cyan-400 to-indigo-500" 
                        />
                      </div>
                    </div>
                    <div className="w-px h-6 bg-white/10" />
                    <div className="flex flex-col items-center">
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Pression Mentale</span>
                      <div className="w-32 sm:w-48 h-1 bg-white/10 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: "95%" }}
                          className="h-full bg-gradient-to-r from-rose-500 to-purple-600" 
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* Lightning Flashes */}
              <AnimatePresence>
                {lightFlash && (
                  <motion.div 
                    initial={{ opacity: 1 }}
                    animate={{ opacity: 0 }}
                    transition={{ duration: 0.1 }}
                    className="absolute inset-0 bg-white z-[700] mix-blend-overlay"
                  />
                )}
              </AnimatePresence>

            </div>
          );
        })()}
      </AnimatePresence>

      {/* Predictions Independent Notice Modal */}
      <AnimatePresence>
        {showPronoNoticeModal && (
          <div className="fixed inset-0 z-[500] flex items-center justify-center p-4 overflow-y-auto bg-slate-950/80 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPronoNoticeModal(false)}
              className="absolute inset-0 cursor-pointer"
            />
            
            <motion.div 
              initial={{ scale: 0.92, y: 30, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, y: 30, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 350 }}
              className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-[2.5rem] shadow-2xl overflow-hidden z-10 text-white"
            >
              {/* Header with stylish gradient */}
              <div className="p-6 sm:p-8 border-b border-slate-800 bg-gradient-to-r from-indigo-950/60 to-purple-950/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                    <BookOpen className="w-6 h-6 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black uppercase tracking-tight text-white">Notice Officielle des Pronostics</h3>
                    <p className="text-xs font-bold text-indigo-400">Guide officiel du parieur & Règlement 🏆</p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowPronoNoticeModal(false)} 
                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
                >
                  <X className="w-5 h-5 cursor-pointer" />
                </button>
              </div>

              {/* Main Content scrollable */}
              <div className="p-6 sm:p-8 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
                
                {/* 1. Comment ca marche ? */}
                <div className="space-y-3">
                  <h4 className="text-sm font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                    <Zap className="w-4 h-4 text-indigo-400" />
                    1. Comment participer ?
                  </h4>
                  <div className="bg-slate-950/40 border border-slate-800/80 rounded-2xl p-4.5 text-sm space-y-2.5 text-slate-300 leading-relaxed font-medium">
                    <p>
                      Chaque spectateur ou joueur peut pronostiquer sur l'ensemble des rencontres du tournoi directement sur son mobile :
                    </p>
                    <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-400">
                      <li>Sélectionnez l'onglet <strong>PRONOSTICS 🎯</strong> sur l'application.</li>
                      <li>Choisissez le vainqueur de votre choix pour l'un des matchs à venir en cliquant sur le bouton de l'équipe correspondante.</li>
                      <li>Saisissez votre pseudo (visible sur le classement général) lors du premier vote pour valider votre bulletin !</li>
                    </ul>
                  </div>
                </div>

                {/* 2. Securite & Persistance */}
                <div className="space-y-3">
                  <h4 className="text-sm font-black text-amber-500 uppercase tracking-widest flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-500" />
                    2. Sécurité & Persistance (Retour à l'app)
                  </h4>
                  <div className="bg-amber-950/10 border border-amber-900/30 rounded-2xl p-4.5 text-sm space-y-3 text-slate-300 leading-relaxed">
                    <p className="font-bold text-amber-400 text-xs uppercase tracking-wider">
                      🔐 Vos votes et votre place au classement sont totalement protégés :
                    </p>
                    <p className="text-xs text-slate-400 font-medium">
                      Un identifiant unique et anonyme (<code className="bg-slate-950 px-1.5 py-0.5 rounded text-amber-500 font-bold font-mono">voterId</code>) est créé automatiquement dans la mémoire locale de votre navigateur (via <code className="bg-slate-950 px-1 py-0.5 rounded text-slate-300 font-mono">localStorage</code>) lors de votre première visite.
                    </p>
                    <p className="text-xs text-slate-400 font-medium">
                      Si vous quittez l'application, fermez l'onglet ou revenez le lendemain :
                    </p>
                    <ul className="list-disc pl-5 space-y-1 text-xs text-amber-200/80 font-bold">
                      <li>L'application vous reconnaîtra et restaurera automatiquement votre profil de parieur.</li>
                      <li>Vous ne perdrez aucune de vos predictions favorites ni aucun de vos points acquis.</li>
                      <li>Votre pseudo est protégé : personne d'autre ne peut s'attribuer votre pseudo ni voter sous votre identité !</li>
                    </ul>
                  </div>
                </div>

                {/* 3. Attribution des points */}
                <div className="space-y-3">
                  <h4 className="text-sm font-black text-emerald-400 uppercase tracking-widest flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-emerald-400" />
                    3. Attribution des points
                  </h4>
                  <div className="bg-slate-950/40 border border-slate-800/80 rounded-2xl p-4.5 text-sm space-y-2 text-slate-300 leading-relaxed font-medium">
                    <ul className="space-y-2 text-xs text-slate-400">
                      <li className="flex items-start gap-2">
                        <span className="text-emerald-400 font-black">✓</span>
                        <span className="text-slate-300">
                          <strong className="text-emerald-400 font-bold">Chaque pronostic correct</strong> rapporte des points dynamiques. L'enjeu de base monte avec le tournoi : 
                          <span className="block mt-1 font-mono text-[10px] text-emerald-300">Poules/1ers tours: 10pts | Quarts: 15pts | Demies: 20pts | Finale: 25pts</span>
                          <span className="block mt-1">Ces points de base sont ensuite <strong className="text-emerald-400">multipliés par une côte</strong> selon la répartition des votes. Pariez sur un outsider pour le jackpot !</span>
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-rose-400 font-black">🔥</span>
                        <span className="text-slate-300"><strong className="text-rose-400 font-bold">Bonus de Série (Streak) :</strong> Obtenez le statut "En feu" à partir de 3 bons pronostics consécutifs, et gagnez un bonus additionnel de <strong className="text-rose-400 font-mono">+5 pts</strong> par victoire !</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-slate-500 font-black">✗</span>
                        <span className="text-slate-300">Un mauvais pronostic ou un match non voté ne fait perdre aucun point, mais brise votre série en cours.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-indigo-400 font-black">⚡</span>
                        <span className="text-slate-300">Les points sont attribués automatiquement et de manière instantanée à la seconde même où le Juge-Arbitre valide officiellement le score final d'un match !</span>
                      </li>
                    </ul>
                  </div>
                </div>

                {/* 4. Partager à ses amis */}
                <div className="space-y-3">
                  <h4 className="text-sm font-black text-pink-400 uppercase tracking-widest flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-pink-400" />
                    4. Partager le défi du club
                  </h4>
                  <div className="bg-slate-950/40 border border-slate-800/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs text-slate-400 font-semibold leading-relaxed gap-4">
                    <div className="space-y-1 text-left">
                      <p className="text-white font-black">🚀 Relevez le défi en groupe !</p>
                      <p>Invitez d'autres spectateurs, passionnés de padel et supporters du club à parier pour couronner le meilleur pronostiqueur du tournoi !</p>
                    </div>
                    
                    <button
                      onClick={() => {
                        const url = getTournamentUrl(tournamentId, { view: '1' });
                        navigator.clipboard.writeText(url);
                        alert("Lien d'invitation copié ! Partagez-le sur WhatsApp.");
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-500 hover:from-purple-500 hover:to-pink-400 text-white rounded-xl font-black uppercase tracking-wider transition-all scale-95 hover:scale-100 shrink-0 shadow shadow-purple-500/10 cursor-pointer self-start sm:self-auto"
                    >
                      Copier le lien
                    </button>
                  </div>
                </div>

              </div>

              {/* Footer with closed action button */}
              <div className="p-6 border-t border-slate-800 bg-slate-950/30 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowPronoNoticeModal(false)}
                  className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-widest rounded-xl transition-all shadow-md active:scale-95 cursor-pointer"
                >
                  J'ai compris, c'est parti !
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating Emojis Layer - Placed here to be above TV mode and other overlays */}
      <div className="fixed inset-0 pointer-events-none z-[300] overflow-hidden">
        <AnimatePresence>
          {floatingEmojis.map(emoji => (
            <motion.div
              key={emoji.id}
              initial={{ y: window.innerHeight, opacity: 1, scale: 0.8, x: -(Math.random() * 40 - 20) }}
              animate={{ y: -100, opacity: 0, scale: 2.5, x: (Math.random() * 100 - 50) }}
              transition={{ duration: 4, ease: "easeOut" }}
              className="absolute text-5xl sm:text-7xl drop-shadow-[0_0_15px_rgba(255,255,255,0.5)]"
              style={{ left: `${emoji.left}%` }}
            >
              {emoji.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
