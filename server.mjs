#!/usr/bin/env node

const receipts = [
  {
    id: "2026-06-26-bnb-paper-short",
    symbol: "BNB",
    direction: "SELL",
    entry: 655.2963,
    stop: 663,
    target: 635,
    confidence: 78,
    result: "+1.19% paper",
    lesson: "Green is not the proof. Invalidation before entry is.",
    source: "TradingWizard proof-loop receipt, paper execution"
  },
  {
    id: "2026-06-24-gbpusd-paper-short",
    symbol: "GBPUSD",
    direction: "SELL",
    entry: 1.3440318,
    stop: 1.356907,
    target: 1.316603,
    confidence: null,
    result: "+2.106% paper",
    lesson: "The trade plan did the work while price took 9.5 days to reach target.",
    source: "TradingWizard proof-loop receipt, paper execution"
  },
  {
    id: "2026-05-29-wld-paper-long-loss",
    symbol: "WLD",
    direction: "BUY",
    entry: 0.3679748,
    stop: 0.348,
    target: 0.413,
    confidence: 15,
    result: "-6.53% paper",
    lesson: "A planned loss is still cleaner than moving the stop after entry.",
    source: "TradingWizard proof-loop receipt, paper execution"
  }
];

const terminalBase = "https://www.tradingwizard.ai/terminal";

const tools = [
  {
    name: "pre_trade_plan_gate",
    description: "Check if a trade has entry, stop, target, confidence, invalidation, and basic risk/reward before entry.",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string", description: "Ticker or market, for example BTCUSDT or NVDA." },
        direction: { type: "string", enum: ["BUY", "SELL"], description: "Trade direction." },
        entry: { type: "number", description: "Planned entry price." },
        stop: { type: "number", description: "Planned stop or invalidation price." },
        target: { type: "number", description: "First planned target price." },
        confidence: { type: "number", minimum: 0, maximum: 100, description: "Confidence from 0 to 100." },
        thesis: { type: "string", description: "One sentence explaining why this setup exists." }
      },
      required: ["symbol", "direction", "entry", "stop", "target"]
    }
  },
  {
    name: "proof_receipts",
    description: "Return real TradingWizard proof-loop examples with wins and losses labeled as paper results.",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string", description: "Optional symbol filter." }
      }
    }
  },
  {
    name: "terminal_link",
    description: "Create a TradingWizard first-analysis link for a symbol.",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string", description: "Ticker or market, for example BTCUSDT." },
        source: { type: "string", description: "Optional UTM source." }
      },
      required: ["symbol"]
    }
  },
  {
    name: "risk_prompt",
    description: "Return a pasteable no-chase prompt for ChatGPT, Claude, Cursor, Discord, or a trading journal.",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string", description: "Ticker or market." }
      }
    }
  }
];

function send(id, result) {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);
}

function sendError(id, code, message) {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } })}\n`);
}

function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function planGate(args = {}) {
  const symbol = String(args.symbol || "").trim().toUpperCase();
  const direction = String(args.direction || "").trim().toUpperCase();
  const entry = number(args.entry);
  const stop = number(args.stop);
  const target = number(args.target);
  const confidence = args.confidence === undefined ? null : number(args.confidence);
  const thesis = String(args.thesis || "").trim();
  const missing = [];

  if (!symbol) missing.push("symbol");
  if (!["BUY", "SELL"].includes(direction)) missing.push("direction BUY/SELL");
  if (entry === null) missing.push("entry");
  if (stop === null) missing.push("stop");
  if (target === null) missing.push("target");

  let risk = null;
  let reward = null;
  let rr = null;
  let structureOk = false;

  if (!missing.length) {
    if (direction === "BUY") {
      risk = entry - stop;
      reward = target - entry;
      structureOk = stop < entry && target > entry;
    } else {
      risk = stop - entry;
      reward = entry - target;
      structureOk = stop > entry && target < entry;
    }
    if (risk > 0 && reward > 0) rr = reward / risk;
  }

  const warnings = [];
  if (missing.length) warnings.push(`Missing: ${missing.join(", ")}`);
  if (!missing.length && !structureOk) warnings.push("Stop/target are on the wrong side of entry for this direction.");
  if (rr !== null && rr < 1) warnings.push(`Risk/reward is below 1.0R (${rr.toFixed(2)}R).`);
  if (confidence !== null && (confidence < 0 || confidence > 100)) warnings.push("Confidence must be 0-100.");
  if (!thesis) warnings.push("No thesis. Write one plain sentence before entry.");

  const passed = warnings.length === 0;
  const link = terminalLink({ symbol, source: "mcp_no_chase" });

  return [
    passed ? "PLAN GATE: PASS" : "PLAN GATE: WAIT",
    "",
    `${symbol || "UNKNOWN"} ${direction || ""}`.trim(),
    `Entry: ${entry ?? "missing"}`,
    `Stop/invalidation: ${stop ?? "missing"}`,
    `Target: ${target ?? "missing"}`,
    `Confidence: ${confidence ?? "not provided"}`,
    rr === null ? "R multiple: unavailable" : `R multiple: ${rr.toFixed(2)}R`,
    "",
    warnings.length ? `Fix before entry:\n- ${warnings.join("\n- ")}` : "You have the minimum plan. Paper first if the setup is unproven.",
    "",
    "Trader outcome: more clean setups, less profit leakage.",
    `First-analysis link: ${link}`,
    "",
    "Educational tool only. Not financial advice."
  ].join("\n");
}

function terminalLink(args = {}) {
  const symbol = encodeURIComponent(String(args.symbol || "BTCUSDT").trim().toUpperCase());
  const source = encodeURIComponent(String(args.source || "mcp_no_chase").trim() || "mcp_no_chase");
  return `${terminalBase}?s=${symbol}&first_analysis=1&utm_source=${source}&utm_medium=mcp&utm_campaign=no_chase_mcp_2026_06_28`;
}

function proofReceipts(args = {}) {
  const symbol = String(args.symbol || "").trim().toUpperCase();
  const filtered = symbol ? receipts.filter((item) => item.symbol === symbol) : receipts;
  return JSON.stringify(filtered, null, 2);
}

function riskPrompt(args = {}) {
  const symbol = String(args.symbol || "[SYMBOL]").trim().toUpperCase();
  return [
    `Before I trade ${symbol}, force me to define:`,
    "1. Direction",
    "2. Entry",
    "3. Stop / invalidation",
    "4. Target",
    "5. Confidence from 0-100",
    "6. One-sentence thesis",
    "7. What would prove this idea wrong",
    "",
    "If any field is missing, tell me to wait.",
    "Do not give me a hype answer.",
    "The goal is more clean setups and less profit leakage.",
    "",
    "Educational only. Not financial advice."
  ].join("\n");
}

async function callTool(name, args) {
  if (name === "pre_trade_plan_gate") return planGate(args);
  if (name === "proof_receipts") return proofReceipts(args);
  if (name === "terminal_link") return terminalLink(args);
  if (name === "risk_prompt") return riskPrompt(args);
  throw new Error(`Unknown tool: ${name}`);
}

async function handle(message) {
  if (!message || typeof message !== "object") return;
  const { id, method, params } = message;

  if (method === "initialize") {
    send(id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "tw-no-chase-mcp", version: "0.1.0" }
    });
    return;
  }

  if (method === "notifications/initialized") return;

  if (method === "tools/list") {
    send(id, { tools });
    return;
  }

  if (method === "tools/call") {
    try {
      const text = await callTool(params?.name, params?.arguments || {});
      send(id, {
        content: [{ type: "text", text }],
        isError: false
      });
    } catch (error) {
      send(id, {
        content: [{ type: "text", text: error.message }],
        isError: true
      });
    }
    return;
  }

  if (id !== undefined) sendError(id, -32601, `Method not found: ${method}`);
}

let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\n");
  while (newline !== -1) {
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    if (line) {
      try {
        handle(JSON.parse(line));
      } catch (error) {
        sendError(null, -32700, `Parse error: ${error.message}`);
      }
    }
    newline = buffer.indexOf("\n");
  }
});
