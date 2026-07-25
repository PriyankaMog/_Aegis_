class QueueRetryService {
  constructor(queueService, options = {}) {
    this.queueService = queueService;

    this.maxRetries = options.maxRetries || 3;
    this.retryDelay = options.retryDelay || 3000;
  }

  async processNext(worker) {
    const job = this.queueService.dequeue();

    if (!job) {
      return null;
    }

    job.attempts = (job.attempts || 0) + 1;

    try {
      const result = await worker.process(job);

      job.status = "completed";
      job.completedAt = new Date().toISOString();
      job.result = result;

      return job;

    } catch (error) {

      job.status = "failed";
      job.error = error.message;

      if (job.attempts < this.maxRetries) {

        job.status = "retrying";

        setTimeout(() => {
          this.queueService.enqueue(job);
        }, this.retryDelay);

      }

      return job;
    }
  }
}

module.exports = QueueRetryService;