const express = require("express");

const queueService = require("../services/queue.service");
const worker = require("../workers/job.worker");

const authenticateRequest = require("../middleware/auth.middleware");
const requestLogger = require("../middleware/requestLogger");

const router = express.Router();

/*
 * POST /jobs
 * Create a new async job
 */
router.post(
  "/",
  requestLogger,
  authenticateRequest,
  async (req, res) => {
    try {
      const payload = req.body || {};

      const job = queueService.enqueue({
        ...payload,
        type: "ai-job",
        createdAt: new Date().toISOString()
      });

      const result = await worker.process(job);

      return res.status(202).json({
        success: true,
        message: "Job accepted successfully.",
        job,
        result
      });

    } catch (error) {
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
);

/*
 * GET /jobs
 * List all jobs
 */
router.get(
  "/",
  requestLogger,
  authenticateRequest,
  (req, res) => {
    return res.status(200).json({
      success: true,
      queueDepth: queueService.getDepth(),
      jobs: queueService.getAll()
    });
  }
);

/*
 * GET /jobs/:id
 * Get a specific job
 */
router.get(
  "/:id",
  requestLogger,
  authenticateRequest,
  (req, res) => {

    const job = queueService.getById(req.params.id);

    if (!job) {
      return res.status(404).json({
        success: false,
        error: "Job not found"
      });
    }

    return res.status(200).json({
      success: true,
      job
    });

  }
);

module.exports = router;