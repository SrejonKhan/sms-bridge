import { runBalanceSync } from "./balance-sync.job.js";

async function main() {
  console.log("Starting balance sync pulse...");
  await runBalanceSync();

  const intervalMinutes = parseInt(
    process.env.PULSE_INTERVAL_MINUTES || "5",
    10,
  );
  const intervalMs = intervalMinutes * 60 * 1000;

  setInterval(async () => {
    console.log("Running scheduled balance sync...");
    await runBalanceSync();
  }, intervalMs);
}

main().catch((err) => {
  console.error("Pulse crashed:", err);
  process.exit(1);
});
