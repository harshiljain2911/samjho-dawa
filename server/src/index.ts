import express from "express";
import path from "path";
import fs from "fs";
import { CLIENT_DIST } from "./paths";
import { api } from "./api";
import { aiStatus } from "./ai";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "200kb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});
app.use("/api", api);
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Serve the built React app; any non-API route falls back to index.html (SPA routing for /p/:id).
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST, { index: "index.html" }));
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.sendFile(path.join(CLIENT_DIST, "index.html"));
  });
} else {
  app.get("/", (_req, res) => {
    res.type("text").send("Samjho Dawa server is running, but the client is not built. Run `npm run build`.");
  });
}

// Malformed JSON and other errors: answer with JSON, never crash.
app.use((err: Error & { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(err.status && err.status < 500 ? err.status : 500).json({ error: err.message || "Server error" });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, "0.0.0.0", () => {
  const ai = aiStatus();
  console.log(`Samjho Dawa listening on http://localhost:${port}`);
  console.log(ai.available ? `AI extraction available (${ai.provider})` : "AI key not set, using built-in parser");
});
