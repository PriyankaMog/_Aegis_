const app = require("./app");
const { PORT } = require("./config/env");

const server = app.listen(PORT, () => {
  console.log(`🚀 Aegis AI Gateway is running on port ${PORT}`);
});

process.on("SIGINT", () => {
  console.log("\n🛑 Shutting down server...");
  server.close(() => {
    console.log("✅ Server stopped.");
    process.exit(0);
  });
});

process.on("SIGTERM", () => {
  console.log("\n🛑 Server terminated.");
  server.close(() => {
    process.exit(0);
  });
});





// | SIGINT                           | SIGTERM                                             |
// | -------------------------------- | --------------------------------------------------- |
// | **Full Form:** Signal Interrupt  | **Full Form:** Signal Terminate                     |
// | Sent when you press **Ctrl + C** | Sent by the Operating System or deployment platform |
// | Used during development          | Used in production deployments                      |
// | Stops the server safely          | Stops the server safely                             |
