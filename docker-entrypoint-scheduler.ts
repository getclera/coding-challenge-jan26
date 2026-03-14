/**
 * Background Scheduler for Matchmaking Tasks
 *
 * Periodically generates new fruits and creates matches
 */

const BACKEND_URL = Deno.env.get("BACKEND_URL") || "http://backend:54321";
const INTERVAL = parseInt(Deno.env.get("SCHEDULE_INTERVAL") || "60000");

console.log("🕐 Matchmaking Scheduler starting...");
console.log(`   Backend: ${BACKEND_URL}`);
console.log(`   Interval: ${INTERVAL}ms (${INTERVAL / 1000}s)`);
console.log();

interface ScheduledTask {
  name: string;
  interval: number;
  lastRun: number;
  fn: () => Promise<void>;
}

// Task: Generate random apples
const generateAppleTask: ScheduledTask = {
  name: "Generate Apple",
  interval: INTERVAL,
  lastRun: 0,
  fn: async () => {
    try {
      console.log("🍎 Generating new apple...");
      const response = await fetch(`${BACKEND_URL}/functions/v1/get-incoming-apple`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      if (response.ok) {
        const data = await response.json();
        console.log(`   ✅ Apple created: ${data.apple?.id}`);
        if (data.topMatch) {
          console.log(
            `   🍐 Matched with orange: ${data.topMatch.orangeId} (${data.topMatch.score.combined.score}%)`
          );
          if (data.topMatch.decision) {
            console.log(`   ${data.topMatch.decision.icon} ${data.topMatch.decision.action}`);
          }
        }
      } else {
        console.error(`   ❌ Failed: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      console.error("   ❌ Error:", error instanceof Error ? error.message : error);
    }
  },
};

// Task: Generate random oranges
const generateOrangeTask: ScheduledTask = {
  name: "Generate Orange",
  interval: INTERVAL,
  lastRun: 0,
  fn: async () => {
    try {
      console.log("🍊 Generating new orange...");
      const response = await fetch(`${BACKEND_URL}/functions/v1/get-incoming-orange`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      if (response.ok) {
        const data = await response.json();
        console.log(`   ✅ Orange created: ${data.orange?.id}`);
        if (data.topMatch) {
          console.log(
            `   🍐 Matched with apple: ${data.topMatch.appleId} (${data.topMatch.score.combined.score}%)`
          );
          if (data.topMatch.decision) {
            console.log(`   ${data.topMatch.decision.icon} ${data.topMatch.decision.action}`);
          }
        }
      } else {
        console.error(`   ❌ Failed: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      console.error("   ❌ Error:", error instanceof Error ? error.message : error);
    }
  },
};

const tasks = [generateAppleTask, generateOrangeTask];

// Main scheduler loop
async function runScheduler() {
  console.log("✅ Scheduler running!");
  console.log();

  while (true) {
    const now = Date.now();

    for (const task of tasks) {
      if (now - task.lastRun >= task.interval) {
        task.lastRun = now;
        await task.fn();
        console.log();
      }
    }

    // Sleep for 1 second between checks
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

// Start scheduler
runScheduler().catch((error) => {
  console.error("💥 Scheduler crashed:", error);
  Deno.exit(1);
});
