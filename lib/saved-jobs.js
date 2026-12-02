import { readFile, writeFile } from "node:fs/promises";

async function readIds(path) {
  try {
    const ids = JSON.parse(await readFile(path, "utf8"));
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) {
      throw new Error("Saved jobs file must contain an array of job IDs");
    }
    return [...new Set(ids)];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function writeIds(path, ids) {
  await writeFile(path, `${JSON.stringify(ids, null, 2)}\n`, "utf8");
}

export const loadSavedJobs = readIds;

export async function addSavedJob(path, jobId) {
  const ids = await readIds(path);
  if (!ids.includes(jobId)) ids.push(jobId);
  await writeIds(path, ids);
}

export async function removeSavedJob(path, jobId) {
  const ids = await readIds(path);
  const remaining = ids.filter((id) => id !== jobId);
  if (remaining.length === ids.length) return false;
  await writeIds(path, remaining);
  return true;
}
