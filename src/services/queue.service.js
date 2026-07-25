const crypto = require("crypto");

class QueueService {
  constructor() {
    this.queue = [];
    this.completedJobs = [];
    this.failedJobs = [];
  }

  enqueue(payload = {}) {
    const job = {
      id: payload.idempotencyKey || crypto.randomUUID(),
      payload,
      status: "queued",
      attempts: 0,
      queuedAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
      error: null
    };

    this.queue.push(job);

    return job;
  }

  dequeue() {
    if (this.queue.length === 0) {
      return null;
    }

    const job = this.queue.shift();

    job.status = "processing";
    job.startedAt = new Date().toISOString();

    return job;
  }

  completeJob(id, result = null) {
    const job = this.completedJobs.find(j => j.id === id);

    if (job) return job;

    return result;
  }

  // Previously this only added the job to completedJobs without ever
  // removing it from `this.queue` (that only happened in dequeue()).
  // Since job.worker.js processes jobs without always calling
  // dequeue() first, a finished job could sit in BOTH the queue AND
  // completedJobs at once - inflating queueDepth forever. Filtering
  // it out of the live queue here makes this safe either way.
  markCompleted(job) {
    job.status = "completed";
    job.completedAt = new Date().toISOString();

    this.queue = this.queue.filter(j => j.id !== job.id);
    this.completedJobs.push(job);

    return job;
  }

  markFailed(job, error) {
    job.status = "failed";
    job.error = error;

    this.queue = this.queue.filter(j => j.id !== job.id);
    this.failedJobs.push(job);

    return job;
  }

  getDepth() {
    return this.queue.length;
  }

  getAll() {
    return {
      queued: this.queue,
      completed: this.completedJobs,
      failed: this.failedJobs
    };
  }

  getById(id) {
    return (
      this.queue.find(j => j.id === id) ||
      this.completedJobs.find(j => j.id === id) ||
      this.failedJobs.find(j => j.id === id) ||
      null
    );
  }

  clear() {
    this.queue = [];
    this.completedJobs = [];
    this.failedJobs = [];
  }

  stats() {
    return {
      queued: this.queue.length,
      completed: this.completedJobs.length,
      failed: this.failedJobs.length,
      total:
        this.queue.length +
        this.completedJobs.length +
        this.failedJobs.length
    };
  }
}

module.exports = new QueueService();