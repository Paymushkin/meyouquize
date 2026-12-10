import cluster from "node:cluster";
import { createServer } from "node:http";
import { setupMaster, setupWorker } from "@socket.io/sticky";
import { buildServer } from "./app.js";
import { env } from "./env.js";
import { formatErrorForLog, formatRejectionForLog } from "./logging.js";
import { ensureMigrationsAppliedOrThrow, resetProjectorViewOnStartup } from "./startup-checks.js";
import { ensureDemoQuizExists } from "./demo-seed.js";

function isIpcDisconnectedError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as NodeJS.ErrnoException).code === "ERR_IPC_DISCONNECTED"
  );
}

function swallowIpcDisconnectError(err: NodeJS.ErrnoException) {
  if (isIpcDisconnectedError(err)) return;
  console.error("[cluster] worker error", formatErrorForLog(err));
}

function attachClusterWorkerErrorGuards() {
  if (!cluster.isWorker || !cluster.worker) return;
  cluster.worker.prependListener("error", swallowIpcDisconnectError);
  process.on("error", swallowIpcDisconnectError);
  process.on("disconnect", () => {
    process.exit(0);
  });
}

function attachUnhandledRejectionGuard() {
  process.on("unhandledRejection", (reason) => {
    console.error("[process] unhandledRejection", formatRejectionForLog(reason));
  });
}

function attachGracefulShutdown(opts: {
  io: { close: () => void };
  httpServer: { close: (cb?: (err?: Error) => void) => void };
}) {
  let shutdownInProgress = false;
  async function gracefulShutdown(signal: string) {
    if (shutdownInProgress) return;
    shutdownInProgress = true;
    console.info(`[server] received ${signal}, shutting down...`);
    opts.io.close();
    opts.httpServer.close(() => {
      console.info("[server] HTTP server closed");
      process.exit(0);
    });
    setTimeout(() => {
      console.error("[server] forced shutdown timeout");
      process.exit(1);
    }, 10_000).unref();
  }

  process.on("SIGTERM", () => {
    void gracefulShutdown("SIGTERM");
  });
  process.on("SIGINT", () => {
    void gracefulShutdown("SIGINT");
  });
}

async function startListening() {
  attachUnhandledRejectionGuard();

  const { httpServer, io } = await buildServer();
  const server = httpServer.listen(env.port, "0.0.0.0", () => {
    const role = cluster.isPrimary ? "primary" : "worker";
    console.log(`[server] listening http://0.0.0.0:${env.port} pid=${process.pid} (${role})`);
  });

  attachGracefulShutdown({ io, httpServer: server });
}

/** Worker under @socket.io/sticky: do not listen — primary routes by Engine.IO sid. */
async function startStickyWorker() {
  attachUnhandledRejectionGuard();

  const { httpServer, io } = await buildServer();
  setupWorker(io);
  console.info(`[server] sticky worker ready pid=${process.pid}`);

  attachGracefulShutdown({ io, httpServer });
}

async function runSingleProcess() {
  await ensureMigrationsAppliedOrThrow();
  await resetProjectorViewOnStartup();
  await ensureDemoQuizExists();
  await startListening();
}

let primaryShutdownInProgress = false;
let stickyMasterServer: ReturnType<typeof createServer> | null = null;

function shutdownClusterPrimary(signal: string) {
  if (primaryShutdownInProgress) return;
  primaryShutdownInProgress = true;
  console.info(`[cluster] primary received ${signal}, disconnecting workers...`);
  stickyMasterServer?.close();
  cluster.disconnect(() => {
    console.info("[cluster] workers stopped");
    process.exit(0);
  });
  setTimeout(() => {
    console.error("[cluster] primary forced exit");
    process.exit(1);
  }, 12_000).unref();
}

async function runClusterPrimary() {
  if (!env.redisUrl) {
    console.error(
      "[cluster] CLUSTER_WORKERS>1 requires REDIS_URL. Set CLUSTER_WORKERS=1 or add Redis.",
    );
    process.exit(1);
  }

  await ensureMigrationsAppliedOrThrow();
  await resetProjectorViewOnStartup();
  await ensureDemoQuizExists();

  const n = env.clusterWorkers;
  console.info(
    `[cluster] primary sticky-routing ${n} workers on :${env.port} (Redis adapter + @socket.io/sticky)`,
  );

  // Needed so sticky can pass socket handles / buffers between primary and workers.
  cluster.setupPrimary({ serialization: "advanced" });

  const httpServer = createServer((_req, res) => {
    res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("workers starting");
  });
  stickyMasterServer = httpServer;
  setupMaster(httpServer, {
    loadBalancingMethod: "least-connection",
  });

  for (let i = 0; i < n; i++) {
    const worker = cluster.fork();
    worker.prependListener("error", swallowIpcDisconnectError);
  }

  cluster.on("fork", (worker) => {
    worker.prependListener("error", swallowIpcDisconnectError);
  });

  cluster.on("exit", (worker, code, signal) => {
    if (primaryShutdownInProgress) return;
    console.warn(
      `[cluster] worker pid=${worker.process.pid} exited code=${code} signal=${signal ?? ""} — restarting`,
    );
    cluster.fork();
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(env.port, "0.0.0.0", () => {
      console.info(`[cluster] sticky master listening http://0.0.0.0:${env.port}`);
      resolve();
    });
  });

  process.on("SIGTERM", () => shutdownClusterPrimary("SIGTERM"));
  process.on("SIGINT", () => shutdownClusterPrimary("SIGINT"));
}

if (cluster.isPrimary) {
  if (env.clusterWorkers <= 1) {
    await runSingleProcess();
  } else {
    await runClusterPrimary();
  }
} else {
  attachClusterWorkerErrorGuards();
  await startStickyWorker();
}
