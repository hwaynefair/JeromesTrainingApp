const { processVideoJob } = require("./processor");

let jobCounter = 0;
const jobs = new Map();

async function add(name, data) {
  const id = ++jobCounter;
  const job = { id, name, data, status: "queued", error: null };
  jobs.set(id, job);

  setImmediate(async () => {
    job.status = "running";
    try {
      if (name === "process-video") {
        await processVideoJob(data.videoId);
      }
      job.status = "completed";
    } catch (error) {
      job.status = "failed";
      job.error = error instanceof Error ? error.message : "Job failed";
    }
  });

  return job;
}

function getJob(id) {
  return jobs.get(Number(id)) || null;
}

module.exports = {
  add,
  getJob,
};
