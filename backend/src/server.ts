import { createServer } from "http";
import { app } from "./app.js";
import { env } from "./config/env.js";
import { attachRealtime } from "./realtime/socket.js";

const httpServer = createServer(app);
attachRealtime(httpServer);

httpServer.listen(env.PORT, () => {
  console.log(`API server running on http://localhost:${env.PORT}`);
});
