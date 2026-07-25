const routerService = require("../ai/router.service");
const queueService = require("../services/queue.service");
const { invokeProvider } = require("../ai/providers");

class JobWorker {

  async process(job) {

    const start = Date.now();

    try {

      const payload = job.payload || {};

      const route = routerService.route(
        payload.prompt || "",
        payload.provider
      );

      // Previously this was a switch statement with only a `default`
      // case, so every job - regardless of provider - just returned
      // "Provider X not implemented yet." without ever calling
      // providers.js. Now it uses the same real-call-with-mock-
      // fallback path as the synchronous /gateway/invoke route.
      let aiResponse;

      try {
        const { text, mode } = await invokeProvider(route.provider, payload.prompt || "");
        aiResponse = { provider: route.provider, mode, text };
      } catch (providerError) {
        aiResponse = {
          provider: "local",
          mode: "mock",
          text: `Handled via local fallback after ${route.provider} failure.`
        };
      }

      const result = {
        jobId: job.id,
        status: "completed",
        provider: aiResponse.provider,
        latencyMs: Date.now() - start,
        response: aiResponse
      };

      queueService.markCompleted(job);

      return result;

    } catch (error) {

      queueService.markFailed(job, error.message);

      return {
        jobId: job.id,
        status: "failed",
        error: error.message
      };

    }

  }

}

module.exports = new JobWorker();