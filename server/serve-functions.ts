#!/usr/bin/env -S deno run --allow-net --allow-read --allow-env

/**
 * Simple HTTP server to serve edge functions locally
 *
 * This serves our edge functions without requiring full Supabase setup.
 * The frontend can call http://localhost:54321/functions/v1/...
 */

import { getIncomingApple } from "../supabase/functions/get-incoming-apple/index.ts";
import { getIncomingOrange } from "../supabase/functions/get-incoming-orange/index.ts";

const PORT = 54321;

console.log(`🚀 Edge Functions Server starting on port ${PORT}...`);
console.log(`📍 Available endpoints:`);
console.log(`   POST http://localhost:${PORT}/functions/v1/get-incoming-apple`);
console.log(`   POST http://localhost:${PORT}/functions/v1/get-incoming-orange`);
console.log();

// CORS headers for development
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function handleRequest(req: Request): Promise<Response> {
  const url = new URL(req.url);

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Route to appropriate function
  if (url.pathname === "/functions/v1/get-incoming-apple") {
    console.log("📥 Handling get-incoming-apple request");
    // The edge function handlers expect a Request object
    const response = await getIncomingApple(req);
    return response;
  }

  if (url.pathname === "/functions/v1/get-incoming-orange") {
    console.log("📥 Handling get-incoming-orange request");
    const response = await getIncomingOrange(req);
    return response;
  }

  // Health check
  if (url.pathname === "/health") {
    return new Response(JSON.stringify({ status: "ok", port: PORT }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // 404
  return new Response("Not found", {
    status: 404,
    headers: corsHeaders,
  });
}

// Start server
const server = Deno.serve({ port: PORT }, handleRequest);

console.log(`✅ Server ready!`);
console.log(`💡 Make sure SurrealDB is running on port 8000`);
console.log(`💡 Make sure Ollama is running on port 11434`);
console.log();
