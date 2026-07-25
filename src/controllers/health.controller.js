const os = require("os");
const queueService = require("../services/queue.service");

exports.getHealth = async (req, res) => {
  res.status(200).json({
    success: true,
    service: "Aegis AI Gateway",
    status: "healthy",
    version: "1.0.0",
    environment: process.env.NODE_ENV || "development",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    hostname: os.hostname(),
    nodeVersion: process.version
  });
};

exports.getMetricsEndpoint = async (req, res) => {
  const memory = process.memoryUsage();

  res.status(200).json({
    success: true,
    metrics: {
      uptimeSeconds: Math.round(process.uptime()),
      queueDepth: queueService.getDepth(),

      memory: {
        rssMB: +(memory.rss / 1024 / 1024).toFixed(2),
        heapUsedMB: +(memory.heapUsed / 1024 / 1024).toFixed(2),
        heapTotalMB: +(memory.heapTotal / 1024 / 1024).toFixed(2)
      },

      cpuCount: os.cpus().length,
      platform: process.platform,
      nodeVersion: process.version,
      timestamp: new Date().toISOString()
    }
  });
};