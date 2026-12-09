import postgres from "postgres";
import { connectViaFixie, getFixieProxy } from "../fixie-socks.ts";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not configured");
}

const proxy = getFixieProxy();
export const rateLimitDb = postgres(connectionString, {
  max: 5,
  idle_timeout: 20,
  connect_timeout: 10,
  ...(proxy && {
    ssl: { rejectUnauthorized: true },
    // Postgres.js describes a subset of net.Socket with a narrower end() overload.
    socket: async (_options, host, port) => (await connectViaFixie(proxy, host, port)) as postgres.SocketLike,
  }),
});
