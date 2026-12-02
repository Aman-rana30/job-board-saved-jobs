// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { loadJobs, searchJobs } from "./lib/jobs.js";
import { addSavedJob, loadSavedJobs, removeSavedJob } from "./lib/saved-jobs.js";

const PORT = Number(process.env.PORT ?? 3000);

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

const DEFAULT_SAVED_PATH = new URL("./saved-jobs.json", import.meta.url);

async function readJsonBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10_000) throw Object.assign(new Error("Request body is too large"), { status: 413 });
  }
  try { return JSON.parse(raw); }
  catch { throw Object.assign(new Error("Request body must be valid JSON"), { status: 400 }); }
}

export function createApp({ jobsPath, savedPath = DEFAULT_SAVED_PATH } = {}) {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs(jobsPath);
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }
      if (req.method === "GET" && url.pathname === "/api/saved") {
        const [jobs, savedIds] = await Promise.all([loadJobs(jobsPath), loadSavedJobs(savedPath)]);
        return sendJson(res, 200, savedIds.map((id) => jobs.find((job) => job.id === id)).filter(Boolean));
      }
      if (req.method === "POST" && url.pathname === "/api/saved") {
        const body = await readJsonBody(req);
        if (!body || typeof body.jobId !== "string" || !body.jobId.trim()) {
          return sendJson(res, 400, { error: 'A non-empty "jobId" is required' });
        }
        const jobs = await loadJobs(jobsPath);
        const job = jobs.find((item) => item.id === body.jobId);
        if (!job) return sendJson(res, 404, { error: `Unknown job id: ${body.jobId}` });
        await addSavedJob(savedPath, body.jobId);
        return sendJson(res, 201, job);
      }
      const savedJobMatch = url.pathname.match(/^\/api\/saved\/([^/]+)$/);
      if (req.method === "DELETE" && savedJobMatch) {
        const jobId = decodeURIComponent(savedJobMatch[1]);
        if (!(await removeSavedJob(savedPath, jobId))) {
          return sendJson(res, 404, { error: `Saved job not found: ${jobId}` });
        }
        return sendJson(res, 200, { removed: jobId });
      }
      if (
        req.method === "GET" &&
        (url.pathname === "/" || url.pathname === "/app.js")
      ) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(
          new URL(`./public/${file}`, import.meta.url),
        );
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      sendJson(res, err.status ?? 500, { error: err.status ? err.message : "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  createApp().listen(PORT, () =>
    console.log(`Job board on http://localhost:${PORT}`),
  );
}
