import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

async function withServer(run) {
  const directory = await mkdtemp(join(tmpdir(), "job-board-test-"));
  const server = createApp({ savedPath: join(directory, "saved-jobs.json") });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await rm(directory, { recursive: true, force: true });
  }
}

test("saved jobs can be added, listed, deduplicated, and removed", async () => {
  await withServer(async (base) => {
    assert.deepEqual(await (await fetch(`${base}/api/saved`)).json(), []);

    const first = await fetch(`${base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "j1" }),
    });
    assert.equal(first.status, 201);
    assert.equal((await first.json()).id, "j1");

    await fetch(`${base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "j1" }),
    });
    const saved = await (await fetch(`${base}/api/saved`)).json();
    assert.deepEqual(saved.map((job) => job.id), ["j1"]);

    const removed = await fetch(`${base}/api/saved/j1`, { method: "DELETE" });
    assert.equal(removed.status, 200);
    assert.deepEqual(await (await fetch(`${base}/api/saved`)).json(), []);
  });
});

test("unknown jobs and malformed save requests return clear errors", async () => {
  await withServer(async (base) => {
    const unknown = await fetch(`${base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "missing" }),
    });
    assert.equal(unknown.status, 404);
    assert.match((await unknown.json()).error, /Unknown job id: missing/);

    const invalid = await fetch(`${base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" }, body: "{}",
    });
    assert.equal(invalid.status, 400);
    assert.match((await invalid.json()).error, /jobId/);
  });
});

test("saved jobs persist across server instances", async () => {
  const directory = await mkdtemp(join(tmpdir(), "job-board-persist-"));
  const savedPath = join(directory, "saved-jobs.json");
  try {
    const first = createApp({ savedPath });
    await new Promise((resolve) => first.listen(0, "127.0.0.1", resolve));
    const port = first.address().port;
    await fetch(`http://127.0.0.1:${port}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "j2" }),
    });
    await new Promise((resolve, reject) => first.close((error) => error ? reject(error) : resolve()));

    const second = createApp({ savedPath });
    await new Promise((resolve) => second.listen(0, "127.0.0.1", resolve));
    const jobs = await (await fetch(`http://127.0.0.1:${second.address().port}/api/saved`)).json();
    assert.deepEqual(jobs.map((job) => job.id), ["j2"]);
    await new Promise((resolve, reject) => second.close((error) => error ? reject(error) : resolve()));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
