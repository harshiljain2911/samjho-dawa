import express from "express";
import path from "path";
import fs from "fs";
import { CLIENT_DIST } from "./paths";

const app = express();
app.use(express.json({ limit: "200kb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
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

const port = Number(process.env.PORT) || 3000;
app.listen(port, "0.0.0.0", () => {
  console.log(`Samjho Dawa listening on http://localhost:${port}`);
});
