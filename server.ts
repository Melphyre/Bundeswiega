import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

// Normalize Supabase URL in process.env
if (process.env.VITE_SUPABASE_URL) {
  if (process.env.VITE_SUPABASE_URL.includes('.supabase.com')) {
    process.env.VITE_SUPABASE_URL = process.env.VITE_SUPABASE_URL.replace('.supabase.com', '.supabase.co');
  } else if (!process.env.VITE_SUPABASE_URL.includes('.supabase.co')) {
    const clean = process.env.VITE_SUPABASE_URL.replace(/^https?:\/\//, '').replace(/\/+$/, '');
    if (!clean.includes('.')) {
      process.env.VITE_SUPABASE_URL = `https://${clean}.supabase.co`;
    }
  }
}

import { createClient } from "@supabase/supabase-js";

// Supabase client for backend maintenance routines
const supabaseCleanUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace('.supabase.com', '.supabase.co');
const supabaseCleanKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
let supabaseServerAdmin: any = null;
if (supabaseCleanUrl && supabaseCleanKey) {
  try {
    supabaseServerAdmin = createClient(supabaseCleanUrl, supabaseCleanKey);
  } catch (err) {
    console.warn("Could not init supabaseServerAdmin in server.ts:", err);
  }
}

// Auto-Cleanup: Einträge aus active_games löschen, deren updated_at älter als 30 Min ist und status = 'finished' hat
async function cleanupFinishedGames() {
  if (!supabaseServerAdmin) return;
  try {
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { error, count } = await supabaseServerAdmin
      .from('active_games')
      .delete({ count: 'exact' })
      .eq('status', 'finished')
      .lt('updated_at', thirtyMinutesAgo);

    if (error) {
      console.warn("Auto-cleanup active_games warning:", error.message);
    } else if (count && count > 0) {
      console.log(`[Auto-Cleanup] ${count} beendete active_games (>30 Min alt) bereinigt.`);
    }
  } catch (err: any) {
    console.warn("Auto-cleanup active_games error:", err?.message || err);
  }
}

// Setup express app
const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy-load the large API handler so port 3000 binds immediately on startup
let apiHandlerPromise: Promise<(req: any, res: any) => Promise<any> | any> | null = null;
function getApiHandler() {
  if (!apiHandlerPromise) {
    apiHandlerPromise = import("./api/index").then((mod) => mod.default || (mod as any));
  }
  return apiHandlerPromise;
}

// Forward all /api and /api/* requests to the single API handler in api/index.ts
const handleApiRoute = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
  try {
    const apiHandler = await getApiHandler();
    await apiHandler(req as any, res as any);
  } catch (err) {
    next(err);
  }
};

app.all("/api", handleApiRoute);
app.all("/api/*all", handleApiRoute);

// Express global error middleware for API routes to guarantee JSON error response
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("Unhandled API error:", err);
  if (!res.headersSent) {
    res.setHeader("Content-Type", "application/json");
    res.status(500).json({ error: err?.message || "Internal server error" });
  }
});

// Serve frontend assets
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const viteMiddlewarePromise = createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    }).then((vite) => vite.middlewares);

    viteMiddlewarePromise.catch((err) => {
      console.error("Vite dev server initialization error:", err);
    });

    app.use(async (req, res, next) => {
      try {
        const middlewares = await viteMiddlewarePromise;
        middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
    // Run initial cleanup after server is already listening, then every 5 minutes
    setTimeout(cleanupFinishedGames, 5000);
    setInterval(cleanupFinishedGames, 5 * 60 * 1000);
  });
}

startServer();
