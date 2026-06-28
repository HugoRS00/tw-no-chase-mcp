import { spawn } from "node:child_process";
import { once } from "node:events";

const child = spawn(process.execPath, ["server.mjs"], {
  cwd: new URL(".", import.meta.url),
  stdio: ["pipe", "pipe", "inherit"]
});

const responses = [];
child.stdout.setEncoding("utf8");
child.stdout.on("data", (chunk) => {
  for (const line of chunk.trim().split("\n").filter(Boolean)) {
    responses.push(JSON.parse(line));
  }
});

function write(payload) {
  child.stdin.write(`${JSON.stringify(payload)}\n`);
}

write({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
write({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
write({
  jsonrpc: "2.0",
  id: 3,
  method: "tools/call",
  params: {
    name: "pre_trade_plan_gate",
    arguments: {
      symbol: "BNB",
      direction: "SELL",
      entry: 655.2963,
      stop: 663,
      target: 635,
      confidence: 78,
      thesis: "Testing whether sellers still control the move below resistance."
    }
  }
});

setTimeout(() => child.kill("SIGTERM"), 250);
await once(child, "exit");

if (responses.length !== 3) throw new Error(`Expected 3 responses, got ${responses.length}`);
if (!responses[1].result.tools.find((tool) => tool.name === "pre_trade_plan_gate")) {
  throw new Error("tools/list did not include pre_trade_plan_gate");
}
const callText = responses[2].result.content[0].text;
if (!callText.includes("PLAN GATE: PASS")) throw new Error("Plan gate did not pass valid BNB example");
if (!callText.includes("First-analysis link")) throw new Error("Missing first-analysis link");

console.log("ok");
