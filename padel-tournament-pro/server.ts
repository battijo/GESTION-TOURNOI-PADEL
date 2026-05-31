import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { createServer } from "http";
import { Server } from "socket.io";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = parseInt(process.env.PORT || '3000');
  
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  io.on("connection", (socket) => {
    socket.on("join_tournament", (tournamentId) => {
      socket.join(tournamentId);
    });
    
    socket.on("send_emoji", ({ tournamentId, emoji }) => {
      // Broadcast to everyone in the tournament room (especially the TV mode)
      io.to(tournamentId).emit("receive_emoji", { id: Date.now() + Math.random(), emoji });
    });
  });

  app.use(express.json());

  // Return self-destroying service workers for sw.js, service-worker.js, registerSW.js to free any locked browsers
  const destroySw = (req: any, res: any) => {
    res.setHeader('Content-Type', 'application/javascript');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.send(`
      self.addEventListener('install', () => {
        self.skipWaiting();
      });
      self.addEventListener('activate', () => {
        self.registration.unregister()
          .then(() => self.clients.matchAll())
          .then(clients => {
            clients.forEach(client => {
              if (client.navigate) {
                client.navigate(client.url);
              }
            });
          });
      });
    `);
  };

  app.get('/sw.js', destroySw);
  app.get('/dev-sw.js', destroySw);
  app.get('/service-worker.js', destroySw);
  app.get('/registerSW.js', destroySw);
  
  // API Routes
  app.post("/api/gazette", async (req, res) => {
    try {
      const { tournamentName, results, tournamentType } = req.body;
      
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: "La clé API Gemini n'est pas configurée sur le serveur." });
      }

      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const prompt = `Tu es le rédacteur en chef déjanté et passionné de "La Gazette du Padel", un journal de sport avec un style inspiré de L'Équipe (titres accrocheurs, emphases épiques, humour).
      
CONSEIL RÉDACTIONNEL IMPORTANT : Si le tournoi a lieu au club "CALELLA", sache qu'il s'agit du CALELLA Padel Club situé en CORSE (et non en Espagne). C'est un club magnifique au bord de l'eau avec 2 terrains de Padel. N'hésite pas à mentionner l'air marin, la beauté de l'île de Beauté et l'ambiance corse.

Voici les données du tournoi de Padel "${tournamentName}" (Type: ${tournamentType || 'Non spécifié'}):
${results}

Rédige un article épique et humoristique résumant ce tournoi de manière 100% autonome. Analyse minutieusement tous les scores de la journée : mets particulièrement en avant les "remontadas" (retournements de situation), les blessures/doubles forfaits (W.O), les victoires écrasantes (les 6-0), ainsi que les matchs extrêmement serrés. 

Structure l'article avec :
- Un Gros Titre accrocheur
- Un paragraphe d'introduction "Le résumé de la journée"
- Les "Faits marquants", "Performances de dingue", "Remontadas" et "Scores Fleuves"
- Conclusion

Mets du formatage Markdown (Gras, italique, etc.). Ne renvoie que le texte de l'article de journal, ne dis pas bonjour ou voici l'article.`;

      // Optimized for @google/genai SDK
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { 
          temperature: 0.7, 
          topP: 0.8, 
          topK: 40 
        }
      });
      
      const text = response.text;

      if (!text) {
        throw new Error("L'IA n'a pas renvoyé de contenu. Il est possible que les résultats soient trop courts ou bloqués par les filtres de sécurité.");
      }

      res.json({ article: text });
    } catch (error: any) {
      console.error("Gemini Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/team-profile", async (req, res) => {
    try {
      const { teamName, player1, player2, stats, matchesSummary } = req.body;
      
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: "La clé API Gemini n'est pas configurée." });
      }

      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const prompt = `Tu es l'analyste officiel et humoristique du club de Padel "La Gazette du Padel".
En te basant sur le nom de l'équipe : "${teamName || 'Inconnu'}" (composée de ${player1 || 'Joueur 1'} et ${player2 || 'Joueur 2'}), ses statistiques de carte FUT :
- AMOR (Amorties): ${stats?.AMOR || 75}/100
- SERV (Service): ${stats?.SERV || 75}/100
- VOLE (Volée): ${stats?.VOLE || 75}/100
- LOBS (Lobs): ${stats?.LOBS || 75}/100
- PAR4 (Smash par 4): ${stats?.PAR4 || 75}/100
- PAR3 (Smash par 3): ${stats?.PAR3 || 75}/100
- DEFF (Défense): ${stats?.DEFF || 75}/100
- MENT (Mental): ${stats?.MENT || 75}/100

Et leur résumé de matchs récents : "${matchesSummary || 'Aucun match joué'}"

Attribue-leur :
1. Un surnom épique et mémorable court (max 30 caractères) inspiré du padel (ex: "Le Mur de Verre", "Les Rois du Suspense", "Les Chirurgiens du Court", "Le Laser Bandeja", "Les Bombardiers vifs", etc.).
2. Un unique emoji de badge qui convient le mieux à leur profil (ex: '🛡️', '⚡', '💣', '🧠', '🌀', '🎯', '🚀', '🐍').
3. Une description élogieuse mais pleine d'humour en 2 ou 3 phrases décrivant leur tactique, leurs points forts insolites, et leur tempérament d'enfer sur le terrain.

RETOURNE UNIQUEMENT un objet JSON brut avec la structure exacte suivante :
{
  "nickname": "Surnom créé",
  "badge": "Emoji",
  "description": "Description drôle et sympa..."
}
Ne mets aucune balise markdown ni de texte autour, réponds uniquement avec le JSON brut.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
        config: { 
          temperature: 0.85, 
          responseMimeType: "application/json"
        }
      });
      
      const text = response.text?.trim() || "{}";
      const profile = JSON.parse(text);
      res.json(profile);
    } catch (error: any) {
      console.error("Gemini team-profile error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  console.log("NODE_ENV is:", process.env.NODE_ENV);
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting Vite in development mode (appType: spa)");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: { server: httpServer } },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/')) {
        res.sendFile(path.join(distPath, 'index.html'));
      } else {
        next();
      }
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
