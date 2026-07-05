import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  DATABASE_URL: z.string().default("file:./dev.db"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  PORT: z.coerce.number().default(4000),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  OPTIMIZATION_SERVICE_URL: z.string().url().default("http://localhost:8000"),
  WAREHOUSE_LATITUDE: z.coerce.number().default(12.9716),
  WAREHOUSE_LONGITUDE: z.coerce.number().default(77.5946)
});

export const env = envSchema.parse(process.env);
