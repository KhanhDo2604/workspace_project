import { Router } from "express";
import { signoutController, syncUser } from "../Controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";

const authRouter = Router();

// Get
authRouter.get("/", (req, res) => {
  res.json({ message: "API v1 is working!" });
});

// authRouter.get("/verify-email", confirmEmailController);

//Post
authRouter.post("/sync-user", authenticate, syncUser);

authRouter.post("/sign-out", authenticate, signoutController);

export default authRouter;
