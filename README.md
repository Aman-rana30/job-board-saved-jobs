# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `jobs.json`: the jobs.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

## Saved jobs feature

Built a save button for each job, a saved jobs list, and a remove action. The
API supports `POST /api/saved`, `GET /api/saved`, and
`DELETE /api/saved/:jobId`. Saved IDs are kept in `saved-jobs.json` on the
server, so they remain saved after a reload or server restart. Saving an
already saved job does not create another copy, and unknown IDs return a clear
404 error.

The page includes live text search, a location filter, saved/open role counts,
shortlist feedback, responsive job cards, and empty states.

Run with Node 20 or newer:

```
npm start      # then open http://localhost:3000
npm test       # runs the built-in Node tests
```

One decision: the JSON file stores job IDs rather than duplicate job details.
The current job list remains the source of truth, while the saved file stays
small and simple.

Next, I would add a small persistence helper that writes atomically to protect
saved data if the server stops during a write.

## Tool assistance

I used ChatGPT to help create and polish the frontend.

## Verification

I ran `npm test`; all six tests passed.
