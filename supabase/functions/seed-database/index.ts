/**
 * Seed Database Edge Function
 *
 * Loads the raw_apples_and_oranges.json seed data into SurrealDB.
 * Also initializes the metrics records.
 *
 * POST /seed-database - Seeds the database with initial data
 * DELETE /seed-database - Clears all data from the database
 */

import {closeDb, getDb, type MetricsRecord,} from "../_shared/surrealdb.ts";

// Seed data embedded directly (loaded from raw_apples_and_oranges.json)
const SEED_DATA = {
  apples: [
    {
      attributes: {
        size: 7.2,
        weight: 185,
        hasStem: true,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "shiny",
        hasChemicals: false
      },
      preferences: {size: {min: 6, max: 10}, hasWorm: false, shineFactor: ["shiny", "extraShiny"]}
    },
    {
      attributes: {
        size: 5.8,
        weight: 142,
        hasStem: false,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "neutral",
        hasChemicals: true
      },
      preferences: {weight: {min: 100, max: 200}, hasChemicals: false}
    },
    {
      attributes: {
        size: 9.1,
        weight: 245,
        hasStem: true,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "extraShiny",
        hasChemicals: false
      },
      preferences: {size: {min: 7}, hasStem: true, shineFactor: "extraShiny"}
    },
    {
      attributes: {
        size: 6.5,
        weight: 168,
        hasStem: true,
        hasLeaf: false,
        hasWorm: true,
        shineFactor: "dull",
        hasChemicals: true
      },
      preferences: {hasWorm: false, hasLeaf: true}
    },
    {
      attributes: {
        size: 8.3,
        weight: 210,
        hasStem: false,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "shiny",
        hasChemicals: false
      },
      preferences: {size: {min: 5, max: 8}, weight: {max: 180}}
    },
    {
      attributes: {
        size: 4.2,
        weight: 98,
        hasStem: true,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "neutral",
        hasChemicals: false
      },
      preferences: {size: {max: 6}, shineFactor: ["neutral", "shiny"]}
    },
    {
      attributes: {
        size: 7.8,
        weight: 195,
        hasStem: true,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "shiny",
        hasChemicals: true
      },
      preferences: {hasStem: true, hasChemicals: false, hasWorm: false}
    },
    {
      attributes: {
        size: 6.1,
        weight: 155,
        hasStem: false,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "dull",
        hasChemicals: false
      },
      preferences: {weight: {min: 150, max: 250}, shineFactor: "shiny"}
    },
    {
      attributes: {
        size: 10.2,
        weight: 280,
        hasStem: true,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "extraShiny",
        hasChemicals: false
      },
      preferences: {size: {min: 8, max: 12}, hasLeaf: false}
    },
    {
      attributes: {
        size: 5.5,
        weight: 130,
        hasStem: false,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "neutral",
        hasChemicals: true
      },
      preferences: {hasChemicals: true, shineFactor: ["dull", "neutral"]}
    },
    {
      attributes: {
        size: 7.0,
        weight: 178,
        hasStem: true,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "shiny",
        hasChemicals: false
      },
      preferences: {size: {min: 6, max: 9}, hasWorm: false}
    },
    {
      attributes: {
        size: 8.7,
        weight: 225,
        hasStem: true,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "extraShiny",
        hasChemicals: false
      },
      preferences: {weight: {min: 200}, shineFactor: ["shiny", "extraShiny"], hasStem: true}
    },
    {
      attributes: {
        size: 3.8,
        weight: 85,
        hasStem: false,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "dull",
        hasChemicals: false
      },
      preferences: {size: {max: 5}, weight: {max: 120}}
    },
    {
      attributes: {
        size: 6.8,
        weight: 172,
        hasStem: true,
        hasLeaf: false,
        hasWorm: true,
        shineFactor: "neutral",
        hasChemicals: true
      },
      preferences: {hasLeaf: true, hasChemicals: false}
    },
    {
      attributes: {
        size: 9.5,
        weight: 260,
        hasStem: true,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "shiny",
        hasChemicals: false
      },
      preferences: {size: {min: 7, max: 11}, shineFactor: "shiny", hasWorm: false}
    },
    {
      attributes: {
        size: 5.2,
        weight: 125,
        hasStem: false,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "neutral",
        hasChemicals: false
      },
      preferences: {weight: {min: 100, max: 180}, hasStem: false}
    },
    {
      attributes: {
        size: 7.5,
        weight: 188,
        hasStem: true,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "shiny",
        hasChemicals: true
      },
      preferences: {hasLeaf: true, shineFactor: ["neutral", "shiny", "extraShiny"]}
    },
    {
      attributes: {
        size: 6.3,
        weight: 160,
        hasStem: false,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "dull",
        hasChemicals: false
      },
      preferences: {size: {min: 5, max: 7}, hasChemicals: false}
    },
    {
      attributes: {
        size: 8.0,
        weight: 205,
        hasStem: true,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "extraShiny",
        hasChemicals: false
      },
      preferences: {shineFactor: "extraShiny", hasStem: true, hasWorm: false}
    },
    {
      attributes: {
        size: 4.8,
        weight: 112,
        hasStem: true,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "neutral",
        hasChemicals: false
      },
      preferences: {size: {max: 6}, weight: {max: 150}, hasLeaf: true}
    }
  ],
  oranges: [
    {
      attributes: {
        size: 8.5,
        weight: 220,
        hasStem: false,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "shiny",
        hasChemicals: false
      },
      preferences: {size: {min: 6, max: 9}, hasStem: true, hasWorm: false}
    },
    {
      attributes: {
        size: 6.2,
        weight: 158,
        hasStem: true,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "neutral",
        hasChemicals: true
      },
      preferences: {weight: {min: 120, max: 200}, shineFactor: ["neutral", "shiny"]}
    },
    {
      attributes: {
        size: 9.8,
        weight: 275,
        hasStem: false,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "extraShiny",
        hasChemicals: false
      },
      preferences: {size: {min: 8}, shineFactor: "extraShiny", hasChemicals: false}
    },
    {
      attributes: {
        size: 5.5,
        weight: 135,
        hasStem: true,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "dull",
        hasChemicals: false
      },
      preferences: {hasWorm: false, hasLeaf: false, size: {max: 7}}
    },
    {
      attributes: {
        size: 7.3,
        weight: 185,
        hasStem: false,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "shiny",
        hasChemicals: true
      },
      preferences: {hasStem: true, weight: {min: 150, max: 220}}
    },
    {
      attributes: {
        size: 4.5,
        weight: 105,
        hasStem: true,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "neutral",
        hasChemicals: false
      },
      preferences: {size: {max: 6}, shineFactor: ["dull", "neutral"], hasChemicals: false}
    },
    {
      attributes: {
        size: 8.0,
        weight: 200,
        hasStem: true,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "shiny",
        hasChemicals: false
      },
      preferences: {hasLeaf: true, shineFactor: "shiny", hasWorm: false}
    },
    {
      attributes: {
        size: 6.8,
        weight: 170,
        hasStem: false,
        hasLeaf: false,
        hasWorm: true,
        shineFactor: "dull",
        hasChemicals: true
      },
      preferences: {weight: {min: 140, max: 190}, hasChemicals: true}
    },
    {
      attributes: {
        size: 10.5,
        weight: 295,
        hasStem: true,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "extraShiny",
        hasChemicals: false
      },
      preferences: {size: {min: 9, max: 12}, hasStem: true, shineFactor: ["shiny", "extraShiny"]}
    },
    {
      attributes: {
        size: 5.0,
        weight: 118,
        hasStem: false,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "neutral",
        hasChemicals: false
      },
      preferences: {hasLeaf: true, weight: {max: 160}}
    },
    {
      attributes: {
        size: 7.6,
        weight: 192,
        hasStem: true,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "shiny",
        hasChemicals: false
      },
      preferences: {size: {min: 6, max: 8}, hasWorm: false, shineFactor: "shiny"}
    },
    {
      attributes: {
        size: 9.2,
        weight: 248,
        hasStem: false,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "extraShiny",
        hasChemicals: true
      },
      preferences: {weight: {min: 180}, hasLeaf: true, shineFactor: ["shiny", "extraShiny"]}
    },
    {
      attributes: {
        size: 4.0,
        weight: 92,
        hasStem: true,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "dull",
        hasChemicals: false
      },
      preferences: {size: {max: 5}, weight: {max: 130}, hasChemicals: false}
    },
    {
      attributes: {
        size: 6.5,
        weight: 165,
        hasStem: false,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "neutral",
        hasChemicals: false
      },
      preferences: {hasStem: false, shineFactor: ["neutral", "shiny"]}
    },
    {
      attributes: {
        size: 8.8,
        weight: 235,
        hasStem: true,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "shiny",
        hasChemicals: false
      },
      preferences: {size: {min: 7, max: 10}, hasLeaf: true, hasWorm: false}
    },
    {
      attributes: {
        size: 5.8,
        weight: 145,
        hasStem: false,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "neutral",
        hasChemicals: true
      },
      preferences: {weight: {min: 130, max: 180}, shineFactor: "neutral"}
    },
    {
      attributes: {
        size: 7.1,
        weight: 180,
        hasStem: true,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "shiny",
        hasChemicals: false
      },
      preferences: {hasStem: true, hasChemicals: false, size: {min: 6, max: 9}}
    },
    {
      attributes: {
        size: 6.0,
        weight: 152,
        hasStem: false,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "dull",
        hasChemicals: false
      },
      preferences: {hasLeaf: true, shineFactor: ["dull", "neutral"], weight: {max: 200}}
    },
    {
      attributes: {
        size: 9.0,
        weight: 240,
        hasStem: true,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "extraShiny",
        hasChemicals: false
      },
      preferences: {shineFactor: "extraShiny", size: {min: 7}, hasWorm: false}
    },
    {
      attributes: {
        size: 4.8,
        weight: 110,
        hasStem: true,
        hasLeaf: true,
        hasWorm: false,
        shineFactor: "neutral",
        hasChemicals: false
      },
      preferences: {size: {max: 6}, hasLeaf: true, hasChemicals: false}
    }
  ]
};

// CORS headers
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, DELETE, OPTIONS",
};

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {headers: corsHeaders});
  }

  try {
    const db = await getDb();

    if (req.method === "DELETE") {
      // Clear all data
      await db.delete("apple");
      await db.delete("orange");
      await db.delete("match");
      await db.delete("metrics:apples");
      await db.delete("metrics:oranges");

      await closeDb();

      return new Response(
          JSON.stringify({success: true, message: "Database cleared"}),
          {headers: {...corsHeaders, "Content-Type": "application/json"}}
      );
    }

    if (req.method === "POST") {
      // Check if data already exists
      const existingApples = await db.select("apple");
      const existingOranges = await db.select("orange");

      if (existingApples.length > 0 || existingOranges.length > 0) {
        await closeDb();
        return new Response(
            JSON.stringify({
              success: false,
              message: "Database already seeded. Use DELETE first to clear data.",
              counts: {apples: existingApples.length, oranges: existingOranges.length}
            }),
            {headers: {...corsHeaders, "Content-Type": "application/json"}, status: 409}
        );
      }

      // Seed apples
      let applesCreated = 0;
      for (const apple of SEED_DATA.apples) {
        await db.create("apple", {
          attributes: apple.attributes,
          preferences: apple.preferences,
          created_at: new Date().toISOString(),
        });
        applesCreated++;
      }

      // Seed oranges
      let orangesCreated = 0;
      for (const orange of SEED_DATA.oranges) {
        await db.create("orange", {
          attributes: orange.attributes,
          preferences: orange.preferences,
          created_at: new Date().toISOString(),
        });
        orangesCreated++;
      }

      // Initialize metrics
      const initialMetrics: Omit<MetricsRecord, "id"> = {
        total_matches: 0,
        sum_scores: 0,
        sum_squared_scores: 0,
        sum_response_time_ms: 0,
        violation_buckets: [0, 0, 0, 0],
        score_distribution: [0, 0, 0, 0, 0],
        max_score: 0,
      };

      await db.create("metrics:apples", initialMetrics);
      await db.create("metrics:oranges", initialMetrics);

      await closeDb();

      return new Response(
          JSON.stringify({
            success: true,
            message: "Database seeded successfully",
            counts: {apples: applesCreated, oranges: orangesCreated}
          }),
          {headers: {...corsHeaders, "Content-Type": "application/json"}}
      );
    }

    return new Response(
        JSON.stringify({error: "Method not allowed"}),
        {headers: {...corsHeaders, "Content-Type": "application/json"}, status: 405}
    );

  } catch (error) {
    await closeDb();
    console.error("Seed database error:", error);
    return new Response(
        JSON.stringify({error: error instanceof Error ? error.message : "Unknown error"}),
        {headers: {...corsHeaders, "Content-Type": "application/json"}, status: 500}
    );
  }
});
