/**
 * Edge Functions HTTP Server for Docker
 *
 * Serves edge functions on port 54321 with CORS support
 */

const PORT = 54321;

// CORS headers for all responses
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

console.log(`🚀 Edge Functions Server starting on port ${PORT}...`);
console.log(`📍 Available endpoints:`);
console.log(`   POST http://localhost:${PORT}/functions/v1/get-incoming-apple`);
console.log(`   POST http://localhost:${PORT}/functions/v1/get-incoming-orange`);
console.log(`   GET  http://localhost:${PORT}/health`);
console.log();

// Import edge function handlers
async function loadHandler(path: string) {
  const module = await import(path);
  return module.default || module.handler;
}

async function handleRequest(req: Request): Promise<Response> {
  const url = new URL(req.url);

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders, status: 200 });
  }

  // Health check
  if (url.pathname === "/health") {
    return new Response(
      JSON.stringify({
        status: "ok",
        port: PORT,
        endpoints: ["/functions/v1/get-incoming-apple", "/functions/v1/get-incoming-orange", "/api/stats"],
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  }

  // All matches endpoint (debug)
  if (url.pathname === "/api/all-matches") {
    try {
      const { getDB } = await import("./supabase/functions/_shared/db.ts");
      const db = await getDB();
      const matches = await db.select("match");
      return new Response(JSON.stringify(matches), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    } catch (error) {
      console.error("All matches error:", error);
      return new Response(JSON.stringify({ error: "Failed to get matches" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }
  }

  // Enriched matches endpoint (with fruit data)
  if (url.pathname === "/api/matches") {
    try {
      const { getDB, getFruitById } = await import("./supabase/functions/_shared/db.ts");
      const { makeCombinedDecision } = await import("./supabase/functions/_shared/decision-matrix.ts");
      const db = await getDB();
      const allMatches = await db.select("match");

      // Enrich matches with full fruit data
      const enrichedMatches = await Promise.all(
        allMatches.map(async (match: any) => {
          const appleId = String(match.appleId);
          const orangeId = String(match.orangeId);

          const apple = await getFruitById(db, appleId);
          const orange = await getFruitById(db, orangeId);

          // If match doesn't have decision or completeness, calculate it
          let decision = match.decision;
          let combinedCompleteness = match.combinedCompleteness;
          let appleToOrangeCompleteness = match.appleToOrangeCompleteness;
          let orangeToAppleCompleteness = match.orangeToAppleCompleteness;

          if (!decision && apple && orange) {
            // Calculate completeness if missing
            if (combinedCompleteness === undefined || combinedCompleteness === null) {
              combinedCompleteness = 50; // Default fallback
            }

            decision = makeCombinedDecision(
              match.mutualScore || 0,
              combinedCompleteness,
              apple.attributes,
              apple.preferences,
              orange.attributes,
              orange.preferences
            );
          }

          return {
            ...match,
            apple,
            orange,
            decision,
            combinedCompleteness,
            appleToOrangeCompleteness,
            orangeToAppleCompleteness,
          };
        })
      );

      // Sort by createdAt descending
      enrichedMatches.sort((a: any, b: any) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      return new Response(JSON.stringify(enrichedMatches), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    } catch (error) {
      console.error("Matches error:", error);
      return new Response(JSON.stringify({ error: "Failed to get matches" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }
  }

  // Stats endpoint
  if (url.pathname === "/api/stats") {
    try {
      const { getDB } = await import("./supabase/functions/_shared/db.ts");
      const db = await getDB();
      const [fruitsResult] = await db.query("SELECT type, count() FROM fruit GROUP BY type");
      const [matchesResult] = await db.query("SELECT count() FROM match GROUP ALL");

      let appleCount = 0, orangeCount = 0;
      if (fruitsResult) {
        for (const row of fruitsResult as any[]) {
          if (row.type === "apple") appleCount = row.count;
          if (row.type === "orange") orangeCount = row.count;
        }
      }

      const matchCount = (matchesResult as any)?.[0]?.count || 0;

      return new Response(
        JSON.stringify({
          totalApples: appleCount,
          totalOranges: orangeCount,
          totalMatches: matchCount,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        }
      );
    } catch (error) {
      console.error("Stats error:", error);
      return new Response(JSON.stringify({ error: "Failed to get stats" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }
  }

  // Get all fruits
  if (url.pathname === "/api/fruits") {
    try {
      const { getDB } = await import("./supabase/functions/_shared/db.ts");
      const db = await getDB();
      const fruits = await db.select("fruit");
      return new Response(JSON.stringify(fruits), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    } catch (error) {
      console.error("Fruits error:", error);
      return new Response(JSON.stringify({ error: "Failed to get fruits" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }
  }

  // Get matches for a specific fruit
  if (url.pathname.startsWith("/api/fruit/") && url.pathname.endsWith("/matches")) {
    try {
      const fruitId = url.pathname.split("/")[3];
      const { getDB, getFruitById } = await import("./supabase/functions/_shared/db.ts");
      const db = await getDB();

      // Get all matches and filter in JavaScript
      // Note: appleId/orangeId are RecordId objects, need to convert to string
      const allMatches = await db.select("match");
      console.log(`📊 Total matches in DB: ${allMatches.length}`);
      const matches = allMatches.filter((m: any) =>
        String(m.appleId) === fruitId || String(m.orangeId) === fruitId
      );
      console.log(`🔍 Matches for ${fruitId}: ${matches.length}`);

      // Enrich matches with full fruit data
      console.log(`🔧 Enriching ${matches.length} matches with fruit data...`);
      const enrichedMatches = await Promise.all(
        matches.map(async (match: any) => {
          const appleId = String(match.appleId);
          const orangeId = String(match.orangeId);

          const apple = await getFruitById(db, appleId);
          const orange = await getFruitById(db, orangeId);

          console.log(`🍎 Apple ${appleId}:`, JSON.stringify(apple, null, 2));
          console.log(`🍊 Orange ${orangeId}:`, JSON.stringify(orange, null, 2));

          if (!apple) {
            console.error(`❌ Failed to load apple: ${appleId} for match ${match.id}`);
          }
          if (!orange) {
            console.error(`❌ Failed to load orange: ${orangeId} for match ${match.id}`);
          }

          return {
            ...match,
            apple,
            orange,
          };
        })
      );

      // Sort by mutualScore (descending) then by combinedCompleteness (descending)
      enrichedMatches.sort((a: any, b: any) => {
        const scoreDiff = (b.mutualScore || 0) - (a.mutualScore || 0);
        if (scoreDiff !== 0) return scoreDiff;
        return (b.combinedCompleteness || 0) - (a.combinedCompleteness || 0);
      });

      return new Response(JSON.stringify(enrichedMatches), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    } catch (error) {
      console.error("Fruit matches error:", error);
      return new Response(JSON.stringify({ error: "Failed to get fruit matches" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }
  }

  // Route edge functions
  try {
    if (url.pathname === "/functions/v1/get-incoming-apple") {
      console.log("📥 Handling get-incoming-apple request");

      // Import and execute the function inline
      const { generateApple, communicateAttributes, communicatePreferences } = await import(
        "./supabase/functions/_shared/generateFruit.ts"
      );
      const { getDB, createFruit, getVerifiedFruitsByType, createMatch } = await import(
        "./supabase/functions/_shared/db.ts"
      );
      const { findBestMatches, checkMustHaves } = await import("./supabase/functions/_shared/matching.ts");
      const { generateMatchAnnouncement } = await import("./supabase/functions/_shared/llm.ts");
      const { makeCombinedDecision } = await import("./supabase/functions/_shared/decision-matrix.ts");

      // Execute edge function logic
      const apple = generateApple();
      const appleAttrs = communicateAttributes(apple);
      const applePrefs = communicatePreferences(apple);

      const db = await getDB();
      try {
        const storedApple = await createFruit(db, {
          type: "apple",
          name: apple.name,
          verified: false,
          attributes: apple.attributes,
          preferences: apple.preferences,
          communication: { attributes: appleAttrs, preferences: applePrefs },
        });

        const oranges = await getVerifiedFruitsByType(db, "orange");
        const orangeCandidates = oranges.map((o: any) => ({
          type: "orange" as const,
          attributes: o.attributes,
          preferences: o.preferences,
        }));

        // Find ALL matches (no limit) for complete statistics
        const matches = findBestMatches(
          { type: "apple", attributes: apple.attributes, preferences: apple.preferences },
          orangeCandidates,
          100  // High limit to get all candidates
        );

        let topMatchAnnouncement: string | null = null;
        let topMatchDecision = null;
        let storedMatch = null;
        const matchStatistics: Record<string, number> = {};

        if (matches.length > 0) {
          console.log(`🔍 Found ${matches.length} matches for apple ${storedApple.id}`);

          // First pass: prepare match data and decisions (sync operations)
          const matchesToProcess = [];
          for (let i = 0; i < matches.length; i++) {
            const match = matches[i];
            const matchedOrange = oranges.find(
              (o: any) =>
                JSON.stringify(o.attributes) === JSON.stringify(match.fruit.attributes) &&
                JSON.stringify(o.preferences) === JSON.stringify(match.fruit.preferences)
            );

            if (!matchedOrange) {
              console.warn(`⚠️ Could not find orange for match ${i + 1}`);
              continue;
            }

            // Generate decision for ALL matches (cheap, no API call)
            // Note: We now store ALL matches regardless of score for full observability
            const decision = makeCombinedDecision(
              match.score.combined.score,
              match.score.combined.completeness,
              storedApple.attributes,
              storedApple.preferences,
              matchedOrange.attributes,
              matchedOrange.preferences
            );

            // Track statistics by decision action
            matchStatistics[decision.action] = (matchStatistics[decision.action] || 0) + 1;

            matchesToProcess.push({
              index: i,
              match,
              matchedOrange,
              decision,
            });
          }

          // Second pass: generate announcements only for non-zero matches (to save LLM costs)
          const matchesNeedingAnnouncements = matchesToProcess.filter(({ match }) => match.score.mutualScore > 0);
          console.log(`🚀 Generating ${matchesNeedingAnnouncements.length} announcements in parallel (skipping ${matchesToProcess.length - matchesNeedingAnnouncements.length} zero-score matches)...`);

          const announcementMap = new Map();
          const announcementPromises = matchesNeedingAnnouncements.map(async ({ index, match, matchedOrange, decision }) => {
            try {
              const announcement = await generateMatchAnnouncement({
                apple: storedApple,
                orange: matchedOrange,
                score: match.score,
                decision: decision,
              });
              announcementMap.set(index, announcement);
              return announcement;
            } catch (error) {
              console.error("Failed to generate announcement:", error);
              const fallback = "Match announcement unavailable.";
              announcementMap.set(index, fallback);
              return fallback;
            }
          });

          await Promise.all(announcementPromises);
          console.log(`✅ Generated ${announcementMap.size} announcements`);

          // Third pass: store ALL matches to database (with announcements for non-zero matches only)
          for (let i = 0; i < matchesToProcess.length; i++) {
            const { index, match, matchedOrange, decision } = matchesToProcess[i];
            const announcement = announcementMap.get(index) || null; // null for zero-score matches

            // Track top match
            if (index === 0) {
              topMatchAnnouncement = announcement;
              topMatchDecision = decision;
            }

            // Store match to database
            const createdMatch = await createMatch(db, {
              appleId: storedApple.id,
              orangeId: matchedOrange.id,
              appleToOrangeScore: match.score.appleToOrangeScore,
              orangeToAppleScore: match.score.orangeToAppleScore,
              mutualScore: match.score.mutualScore,
              appleToOrangeCompleteness: match.score.appleToOrange?.completeness,
              orangeToAppleCompleteness: match.score.orangeToApple?.completeness,
              combinedCompleteness: match.score.combined?.completeness,
              announcement: announcement,
            });

            if (createdMatch) {
              if (index === 0) {
                storedMatch = createdMatch;
              }
              console.log(`✅ Created match ${index + 1}/${matches.length}: ${createdMatch.id} (${storedApple.id} → ${matchedOrange.id}, score: ${match.score.mutualScore}%, decision: ${decision.action})`);
            } else {
              console.log(`⏭️ Skipped duplicate match ${index + 1}/${matches.length} (${storedApple.id} → ${matchedOrange.id})`);
            }
          }
        }

        // Build displayable matches: only top 5 above LOW quality
        const displayableActions = ["STRONG_RECOMMEND", "RECOMMEND", "CAUTIOUS_RECOMMEND", "MODERATE_MATCH", "TENTATIVE"];
        const displayMatches = matches
          .map((m: any, index: number) => {
            const matchedOrange = oranges.find(
              (o: any) =>
                JSON.stringify(o.attributes) === JSON.stringify(m.fruit.attributes) &&
                JSON.stringify(o.preferences) === JSON.stringify(m.fruit.preferences)
            );

            const decision = makeCombinedDecision(
              m.score.combined.score,
              m.score.combined.completeness,
              storedApple.attributes,
              storedApple.preferences,
              matchedOrange?.attributes,
              matchedOrange?.preferences
            );

            return {
              rank: index + 1,
              score: m.score,
              orangeId: matchedOrange?.id,
              orangeName: matchedOrange?.name,
              decision,
            };
          })
          .filter((m: any) => displayableActions.includes(m.decision.action))
          .slice(0, 5);  // Only top 5

        const response = {
          success: true,
          apple: {
            id: storedApple.id,
            name: storedApple.name,
            type: "apple",
            communication: { attributes: appleAttrs, preferences: applePrefs }
          },
          topMatch: matches.length > 0 ? {
            matchId: storedMatch?.id,
            orangeId: matches[0] && oranges.find(
              (o: any) =>
                JSON.stringify(o.attributes) === JSON.stringify(matches[0].fruit.attributes) &&
                JSON.stringify(o.preferences) === JSON.stringify(matches[0].fruit.preferences)
            )?.id,
            orangeName: matches[0] && oranges.find(
              (o: any) =>
                JSON.stringify(o.attributes) === JSON.stringify(matches[0].fruit.attributes) &&
                JSON.stringify(o.preferences) === JSON.stringify(matches[0].fruit.preferences)
            )?.name,
            score: matches[0].score,
            decision: topMatchDecision,
            announcement: topMatchAnnouncement,
          } : null,
          allMatches: displayMatches,
          statistics: matchStatistics,
          totalCandidates: oranges.length,
        };

        return new Response(JSON.stringify(response), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      } finally {
        await db.close();
      }
    }

    if (url.pathname === "/functions/v1/get-incoming-orange") {
      console.log("📥 Handling get-incoming-orange request");

      // Similar logic for orange - import and execute inline
      const { generateOrange, communicateAttributes, communicatePreferences } = await import(
        "./supabase/functions/_shared/generateFruit.ts"
      );
      const { getDB, createFruit, getVerifiedFruitsByType, createMatch } = await import(
        "./supabase/functions/_shared/db.ts"
      );
      const { findBestMatches } = await import("./supabase/functions/_shared/matching.ts");
      const { generateMatchAnnouncement } = await import("./supabase/functions/_shared/llm.ts");
      const { makeCombinedDecision } = await import("./supabase/functions/_shared/decision-matrix.ts");

      const orange = generateOrange();
      const orangeAttrs = communicateAttributes(orange);
      const orangePrefs = communicatePreferences(orange);

      const db = await getDB();
      try {
        const storedOrange = await createFruit(db, {
          type: "orange",
          name: orange.name,
          verified: false,
          attributes: orange.attributes,
          preferences: orange.preferences,
          communication: { attributes: orangeAttrs, preferences: orangePrefs },
        });

        const apples = await getVerifiedFruitsByType(db, "apple");
        const appleCandidates = apples.map((a: any) => ({
          type: "apple" as const,
          attributes: a.attributes,
          preferences: a.preferences,
        }));

        // Find ALL matches (no limit) for complete statistics
        const matches = findBestMatches(
          { type: "orange", attributes: orange.attributes, preferences: orange.preferences },
          appleCandidates,
          100  // High limit to get all candidates
        );

        let topMatchAnnouncement: string | null = null;
        let topMatchDecision = null;
        let storedMatch = null;
        const matchStatistics: Record<string, number> = {};

        if (matches.length > 0) {
          console.log(`🔍 Found ${matches.length} matches for orange ${storedOrange.id}`);

          // First pass: prepare match data and decisions (sync operations)
          const matchesToProcess = [];
          for (let i = 0; i < matches.length; i++) {
            const match = matches[i];
            const matchedApple = apples.find(
              (a: any) =>
                JSON.stringify(a.attributes) === JSON.stringify(match.fruit.attributes) &&
                JSON.stringify(a.preferences) === JSON.stringify(match.fruit.preferences)
            );

            if (!matchedApple) {
              console.warn(`⚠️ Could not find apple for match ${i + 1}`);
              continue;
            }

            // Generate decision for ALL matches (cheap, no API call)
            // Note: We now store ALL matches regardless of score for full observability
            const decision = makeCombinedDecision(
              match.score.combined.score,
              match.score.combined.completeness,
              matchedApple.attributes,
              matchedApple.preferences,
              storedOrange.attributes,
              storedOrange.preferences
            );

            // Track statistics by decision action
            matchStatistics[decision.action] = (matchStatistics[decision.action] || 0) + 1;

            matchesToProcess.push({
              index: i,
              match,
              matchedApple,
              decision,
            });
          }

          // Second pass: generate announcements only for non-zero matches (to save LLM costs)
          const matchesNeedingAnnouncements = matchesToProcess.filter(({ match }) => match.score.mutualScore > 0);
          console.log(`🚀 Generating ${matchesNeedingAnnouncements.length} announcements in parallel (skipping ${matchesToProcess.length - matchesNeedingAnnouncements.length} zero-score matches)...`);

          const announcementMap = new Map();
          const announcementPromises = matchesNeedingAnnouncements.map(async ({ index, match, matchedApple, decision }) => {
            try {
              const announcement = await generateMatchAnnouncement({
                apple: matchedApple,
                orange: storedOrange,
                score: match.score,
                decision: decision,
              });
              announcementMap.set(index, announcement);
              return announcement;
            } catch (error) {
              console.error("Failed to generate announcement:", error);
              const fallback = "Match announcement unavailable.";
              announcementMap.set(index, fallback);
              return fallback;
            }
          });

          await Promise.all(announcementPromises);
          console.log(`✅ Generated ${announcementMap.size} announcements`);

          // Third pass: store ALL matches to database (with announcements for non-zero matches only)
          for (let i = 0; i < matchesToProcess.length; i++) {
            const { index, match, matchedApple, decision } = matchesToProcess[i];
            const announcement = announcementMap.get(index) || null; // null for zero-score matches

            // Track top match
            if (index === 0) {
              topMatchAnnouncement = announcement;
              topMatchDecision = decision;
            }

            // Store match to database
            const createdMatch = await createMatch(db, {
              appleId: matchedApple.id,
              orangeId: storedOrange.id,
              appleToOrangeScore: match.score.appleToOrangeScore,
              orangeToAppleScore: match.score.orangeToAppleScore,
              mutualScore: match.score.mutualScore,
              appleToOrangeCompleteness: match.score.appleToOrange?.completeness,
              orangeToAppleCompleteness: match.score.orangeToApple?.completeness,
              combinedCompleteness: match.score.combined?.completeness,
              announcement: announcement,
            });

            if (createdMatch) {
              if (index === 0) {
                storedMatch = createdMatch;
              }
              console.log(`✅ Created match ${index + 1}/${matches.length}: ${createdMatch.id} (${matchedApple.id} ← ${storedOrange.id}, score: ${match.score.mutualScore}%, decision: ${decision.action})`);
            } else {
              console.log(`⏭️ Skipped duplicate match ${index + 1}/${matches.length} (${matchedApple.id} ← ${storedOrange.id})`);
            }
          }
        }

        // Build displayable matches: only top 5 above LOW quality
        const displayableActions = ["STRONG_RECOMMEND", "RECOMMEND", "CAUTIOUS_RECOMMEND", "MODERATE_MATCH", "TENTATIVE"];
        const displayMatches = matches
          .map((m: any, index: number) => {
            const matchedApple = apples.find(
              (a: any) =>
                JSON.stringify(a.attributes) === JSON.stringify(m.fruit.attributes) &&
                JSON.stringify(a.preferences) === JSON.stringify(m.fruit.preferences)
            );

            const decision = makeCombinedDecision(
              m.score.combined.score,
              m.score.combined.completeness,
              matchedApple?.attributes,
              matchedApple?.preferences,
              storedOrange.attributes,
              storedOrange.preferences
            );

            return {
              rank: index + 1,
              score: m.score,
              appleId: matchedApple?.id,
              appleName: matchedApple?.name,
              decision,
            };
          })
          .filter((m: any) => displayableActions.includes(m.decision.action))
          .slice(0, 5);  // Only top 5

        const response = {
          success: true,
          orange: {
            id: storedOrange.id,
            name: storedOrange.name,
            type: "orange",
            communication: { attributes: orangeAttrs, preferences: orangePrefs }
          },
          topMatch: matches.length > 0 ? {
            matchId: storedMatch?.id,
            appleId: matches[0] && apples.find(
              (a: any) =>
                JSON.stringify(a.attributes) === JSON.stringify(matches[0].fruit.attributes) &&
                JSON.stringify(a.preferences) === JSON.stringify(matches[0].fruit.preferences)
            )?.id,
            appleName: matches[0] && apples.find(
              (a: any) =>
                JSON.stringify(a.attributes) === JSON.stringify(matches[0].fruit.attributes) &&
                JSON.stringify(a.preferences) === JSON.stringify(matches[0].fruit.preferences)
            )?.name,
            score: matches[0].score,
            decision: topMatchDecision,
            announcement: topMatchAnnouncement,
          } : null,
          allMatches: displayMatches,
          statistics: matchStatistics,
          totalCandidates: apples.length,
        };

        return new Response(JSON.stringify(response), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      } finally {
        await db.close();
      }
    }

    // 404
    return new Response(
      JSON.stringify({ error: "Not found", path: url.pathname }),
      {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error processing request:", error);
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
}

// Start server
console.log(`✅ Server ready on port ${PORT}!`);
Deno.serve({ port: PORT }, handleRequest);
