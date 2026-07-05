import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { authRouter } from "./routes/authRoutes.js";
import { orderRouter } from "./routes/orderRoutes.js";
import { customerRouter } from "./routes/customerRoutes.js";
import { riderRouter } from "./routes/riderRoutes.js";
import { routeRouter } from "./routes/routeRoutes.js";
import { trackingRouter } from "./routes/trackingRoutes.js";

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));
app.use(rateLimit({ windowMs: 60_000, limit: 120 }));

app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRouter);
app.use("/api/orders", orderRouter);
app.use("/api/customers", customerRouter);
app.use("/api/riders", riderRouter);
app.use("/api/routes", routeRouter);
app.use("/api/tracking", trackingRouter);
app.use(errorHandler);
