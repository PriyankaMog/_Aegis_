const express = require("express");

const { invokeGateway } = require("../controllers/gateway.controller");
const authenticateRequest = require("../middleware/auth.middleware");
const validateRequest = require("../middleware/validation.middleware");

const router = express.Router();

/*
 POST /chat
 Main endpoint for chatting with AI
*/
router.post(
  "/",
  authenticateRequest,
  validateRequest,
  invokeGateway
);

/*
 GET /chat
 Simple API information endpoint
*/
router.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    service: "Aegis AI Chat API",
    message: "Use POST /chat to interact with the AI Gateway."
  });
});

module.exports = router;