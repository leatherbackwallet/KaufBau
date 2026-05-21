import type { Server as SocketIOServer } from "socket.io";
import type { Logger } from "pino";

export type SocketRegistrationDeps = {
  logger: Logger;
};

/**
 * Real-time entry point.
 *
 * Phase 4 will wire the cookie-session auth, the namespace structure
 * (`/realtime` with rooms `user:<id>`, `conversation:<id>`,
 * `estate-inquiries:<estateId>`, `deal:<id>`), and the Redis adapter.
 *
 * For Phase 1 we only confirm the server boots and accepts connections.
 */
export function registerSocketHandlers(io: SocketIOServer, deps: SocketRegistrationDeps): void {
  io.on("connection", (socket) => {
    deps.logger.debug({ sid: socket.id }, "socket connected");
    socket.on("disconnect", (reason) => {
      deps.logger.debug({ sid: socket.id, reason }, "socket disconnected");
    });
  });
}
