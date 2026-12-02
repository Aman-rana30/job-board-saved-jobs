const list = document.getElementById("jobs");
const savedList = document.getElementById("saved-jobs");
const search = document.getElementById("search");
const locationFilter = document.getElementById("location-filter");
const message = document.getElementById("message");
const resultCount = document.getElementById("result-count");
const savedCount = document.getElementById("saved-count");

let allJobs = [];
let savedJobs = [];
let noticeTimer;

async function request(url, options) {
  const res = await fetch(url, options);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? "Request failed");
  return body;
}

function notify(text) {
  message.textContent = text;
  message.classList.add("visible");
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => message.classList.remove("visible"), 2600);
}

function makeEmpty(text) {
  const item = document.createElement("li");
  item.className = "empty";
  item.textContent = text;
  return item;
}

function createJobCard(job, saved = false) {
  const item = document.createElement("li");
  const copy = document.createElement("div");
  copy.className = "job-copy";
  const title = document.createElement("h3");
  title.className = "job-title";
  title.textContent = job.title;
  const meta = document.createElement("div");
  meta.className = "job-meta";
  meta.textContent = `${job.company} · ${job.location}`;
  const stipend = document.createElement("div");
  stipend.className = "job-stipend";
  stipend.textContent = `₹${job.stipend.toLocaleString("en-IN")} / month`;
  copy.append(title, meta, stipend);

  const actions = document.createElement("div");
  actions.className = "job-actions";
  const action = document.createElement("button");
  action.className = saved ? "button" : `button ${savedJobs.some((item) => item.id === job.id) ? "button-saved" : "button-primary"}`;
  action.textContent = saved ? "Remove" : savedJobs.some((item) => item.id === job.id) ? "Saved ✓" : "Save role";
  action.setAttribute("aria-label", `${saved ? "Remove" : "Save"} ${job.title}${!saved && savedJobs.some((item) => item.id === job.id) ? " from saved jobs" : ""}`);
  action.addEventListener("click", async () => {
    action.disabled = true;
    try {
      if (saved) {
        await request(`/api/saved/${encodeURIComponent(job.id)}`, { method: "DELETE" });
        notify(`${job.title} removed from your shortlist`);
      } else {
        await request("/api/saved", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jobId: job.id }),
        });
        notify(`${job.title} added to your shortlist`);
      }
      await refreshSaved();
      renderJobs();
    } catch (error) {
      notify(error.message);
      action.disabled = false;
    }
  });
  actions.append(action);
  item.append(copy, actions);
  return item;
}

function renderJobs() {
  const query = search.value.trim().toLowerCase();
  const location = locationFilter.value;
  const filtered = allJobs.filter((job) => {
    const matchesQuery = [job.title, job.company, job.location].some((value) => value.toLowerCase().includes(query));
    const matchesLocation = location === "all" || (location === "Remote" ? job.location.toLowerCase() === "remote" : job.location.toLowerCase() !== "remote");
    return matchesQuery && matchesLocation;
  });
  resultCount.textContent = filtered.length;
  list.replaceChildren(...(filtered.length ? filtered.map((job) => createJobCard(job)) : [makeEmpty("No roles match that search. Try another keyword or location.")]));
}

function renderSaved() {
  savedCount.textContent = savedJobs.length;
  savedList.replaceChildren(...(savedJobs.length ? savedJobs.map((job) => createJobCard(job, true)) : [makeEmpty("Your shortlist is empty. Save a role above to keep it here.")]));
}

async function refreshSaved() {
  savedJobs = await request("/api/saved");
  renderSaved();
}

search.addEventListener("input", renderJobs);
locationFilter.addEventListener("change", renderJobs);

async function init() {
  try {
    [allJobs, savedJobs] = await Promise.all([request("/api/jobs"), request("/api/saved")]);
    renderJobs();
    renderSaved();
  } catch (error) {
    notify(error.message);
    list.replaceChildren(makeEmpty("Jobs could not be loaded. Please refresh and try again."));
    savedList.replaceChildren(makeEmpty("Saved jobs could not be loaded."));
  }
}

init();
