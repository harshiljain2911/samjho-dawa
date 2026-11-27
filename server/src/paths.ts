import path from "path";

// Works both from src/ (tsx, vitest) and dist/ (compiled): both sit directly inside server/.
const SERVER_ROOT = path.resolve(__dirname, "..");

export const DATA_DIR = process.env.DATA_DIR || path.join(SERVER_ROOT, "data");
export const STORAGE_DIR = process.env.STORAGE_DIR || path.join(SERVER_ROOT, "storage");
export const CLIENT_DIST = process.env.CLIENT_DIST || path.resolve(SERVER_ROOT, "..", "client", "dist");
