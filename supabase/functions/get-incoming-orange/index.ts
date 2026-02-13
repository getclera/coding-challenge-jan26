import "@supabase/functions-js/edge-runtime.d.ts";
import { handleIncomingFruit } from "../_shared/handleIncomingFruit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  return handleIncomingFruit("orange", corsHeaders);
});
