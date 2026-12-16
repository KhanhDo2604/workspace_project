import "dotenv/config";
import http from "node:http";
import connection from "./db.js";
import { createApp } from "./app.js";
import { createRealtimeServer } from "./realtime.js";
import { restoreScheduledMeetings } from "./Services/meeting-scheduler.js";
import { logger } from "./utils/logger.js";

const server = http.createServer(createApp());
createRealtimeServer(server);

try {
  await connection();
  await restoreScheduledMeetings();
} catch (error) {
  logger.fatal({ err: error }, "Database connection failed");
  process.exit(1);
}

server.listen(process.env.PORT, () => {
  logger.info(`Server listening on port ${process.env.PORT}`);
});
