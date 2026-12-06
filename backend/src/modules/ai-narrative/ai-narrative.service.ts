import { AiNarrativeRepository } from "./ai-narrative.repository.js";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { env } from "../../config/index.js";
import { ListingRepository } from "../listing/listing.repository.js";
import { EbayService } from "../listing/ebay.service.js";
import { SoldCompsService } from "../listing/sold-comps.service.js";
import { MyslabsService } from "../listing/myslabs.service.js";
import { vertexAiClient } from "../../lib/vertex-ai.client.js";
import { CARD_SCAN_PROMPT } from "../../config/prompts.js";
import { BadRequestError } from "../../errors/index.js";
import { fetchPsaCert, parseCertNumber, psaCertToCard } from "./psa-cert.js";



const norm = (s: string | null | undefined) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const generateCardId = (c: {
  player_name: string;
  year: number;
  set_name: string;
  variation?: string;
  card_number?: string;
}) =>
  [
    norm(c.player_name),
    c.year,
    norm(c.set_name),
    norm(c.card_number || ""),
  ]
    .join("_")
    .slice(0, 255);

export class AiNarrativeService {
  constructor(private readonly repository: AiNarrativeRepository) { }

  async getFeed(userId: string) {
    return this.repository.getFeed(userId);
  }

  async getInventoryNarratives(userId: string) {
    return this.repository.getInventoryNarratives(userId);
  }

  async getDailyInsight(userId: string) {
    return this.repository.getDailyInsight(userId);
  }

  async getWeeklyRecap(userId: string) {
    return this.repository.getWeeklyRecap(userId);
  }

  async getPlayerNarratives(playerName: string) {
    return this.repository.getPlayerNarratives(playerName);
  }

  async getCardNarratives(cardId: string) {
    return this.repository.getCardNarratives(cardId);
  }

  async getNarrative(id: string) {
    return this.repository.getNarrative(id);
  }

  async adminGenerate(body: any) {
    return this.repository.adminGenerate(body);
  }

  async adminApprove(id: string) {
    return this.repository.adminApprove(id);
  }

  async adminReject(id: string) {
    return this.repository.adminReject(id);
  }

  async adminUpdate(id: string, body: any) {
    return this.repository.adminUpdate(id, body);
  }

  async scanCard(body: { image: string; mimeType?: string }) {
    const { image, mimeType = "image/jpeg" } = body;
    if (!image) {
      throw new Error("image (base64) required");
    }

    if (!env.VERTEX_AI_PROJECT_ID) {
      throw new Error("Vertex AI Project ID not configured");
    }

    const generateImageHash = (b: string) =>
      createHash("sha256").update(b).digest("hex").slice(0, 64);

    // 1. Image hash cache check
    const imageHash = generateImageHash(image);
    const cached = await db.execute(sql`
      SELECT
        c.id AS card_id, c.year, c.set_name, c.card_number, c.manufacturer,
        c.is_rookie, c.source,
        p.name AS player_name, p.sport AS player_sport,
        cv.id AS variant_id, cv.rsl_card_id, cv.name AS variation, cv.is_autograph, cv.is_relic,
        cv.is_parallel, cv.print_run,
        ih.confidence
      FROM image_hashes ih
      JOIN cards c ON c.id = ih.card_id
      JOIN players p ON p.id = c.player_id
      LEFT JOIN card_variants cv ON cv.id = ih.variant_id
      WHERE ih.image_hash = ${imageHash}
      LIMIT 1
    `);

    if (cached.rows.length > 0 && (cached.rows[0] as any).variant_id) {
      const r = cached.rows[0] as any;

      // 4. Trigger price refresh in background
      if (r.variant_id) {
        const query = `${r.player_name} ${r.year} ${r.set_name} ${r.variation || ""}`.trim();
        const listingRepo = new ListingRepository();
        const ebayService = new EbayService(env);
        const myslabsService = new MyslabsService(env);
        const soldCompsService = new SoldCompsService(env);
        
        listingRepo.ebaySold({ q: query, variant_id: r.variant_id, grade_key: "RAW" }, ebayService, soldCompsService)
          .catch((err) => console.error("scan-card (cache): failed to trigger ebay price refresh:", err));
          
        listingRepo.myslabsSold({ q: query, variant_id: r.variant_id, grade_key: "RAW" }, myslabsService)
          .catch((err) => console.error("scan-card (cache): failed to trigger myslabs price refresh:", err));
      }

      return {
        card: {
          player_name: r.player_name,
          year: r.year,
          set_name: r.set_name,
          variation: r.variation,
          card_number: r.card_number,
          sport: r.sport ?? r.player_sport,
          manufacturer: r.manufacturer ?? null,
          is_rookie: r.is_rookie ?? false,
          is_autograph: r.is_autograph ?? false,
          is_relic: r.is_relic ?? false,
          grading: null,
        },
        cardId: r.card_id,
        variantId: r.variant_id,
        rslCardId: r.rsl_card_id,
        fromCache: true,
        confidence: r.confidence,
      };
    }

    // 2. Call Vertex AI
    let geminiCard: any = null;
    let lastError: any = null;

    // We can still try a fallback chain if needed, but we'll stick to the requested model.
    const modelsToTry = [
      "gemini-3.1-flash-lite"
    ];

    for (const modelName of modelsToTry) {
      try {
        console.log(`[SCAN-CARD] Attempting to scan card with model: ${modelName}...`);
        const startTime = Date.now();
        const rawResponse = await vertexAiClient.generateFromImage(CARD_SCAN_PROMPT, image, mimeType, modelName);
        const duration = Date.now() - startTime;
        console.log(`[PERF] ⏱️ Vertex AI Model Extraction took ${duration}ms`);
        
        const parseGeminiResponse = (text: string) => {
          let cleaned = text.replace(/```json|```/g, "").trim();
          try {
            return JSON.parse(cleaned);
          } catch (err) {
            const objMatch = cleaned.match(/\{[\s\S]*\}/);
            if (objMatch) {
              try {
                return JSON.parse(objMatch[0]);
              } catch (e2) {}
            }
            console.error(`[SCAN-CARD] Failed to parse JSON. Raw response: ${text}`);
            throw err;
          }
        };
        const parsedCard = parseGeminiResponse(rawResponse);
        
        if (!parsedCard.player_name || parsedCard.player_name.trim() === "" || parsedCard.player_name.toLowerCase() === "unknown") {
          throw new Error("No card identified in image");
        }

        geminiCard = parsedCard;
        console.log(`\n======================================================`);
        console.log(`[AI_CARD_SCAN] 🤖 EXTRACTED CARD DETAILS FROM MODAL/GEMINI:`);
        console.log(`[AI_CARD_SCAN]  👉 Player: "${geminiCard.player_name}"`);
        console.log(`[AI_CARD_SCAN]  👉 Year: ${geminiCard.year || 'N/A'}`);
        console.log(`[AI_CARD_SCAN]  👉 Set: "${geminiCard.set_name || ''}"`);
        console.log(`[AI_CARD_SCAN]  👉 Variation: "${geminiCard.variation || ''}"`);
        console.log(`[AI_CARD_SCAN]  👉 Card #: "${geminiCard.card_number || ''}"`);
        console.log(`[AI_CARD_SCAN]  👉 Search String: "${geminiCard.search_string || ''}"`);
        console.log(`[AI_CARD_SCAN]  👉 Grading: ${JSON.stringify(geminiCard.grading || null)}`);
        console.log(`[AI_CARD_SCAN] 📦 FULL AI JSON:`, JSON.stringify(geminiCard));
        console.log(`======================================================\n`);
        break;
      } catch (err: any) {
        console.warn(`[SCAN-CARD] ❌ Model ${modelName} failed: ${err.message}`);
        lastError = err;
        // Basic fallback logic: if rate limited, server error, not found, or timeout, try next
        if (
          err.status !== 404 &&
          err.status !== 503 &&
          err.status !== 429 &&
          err.status !== 400 &&
          !err.message?.includes("timed out")
        )
          break;
      }
    }

    if (!geminiCard) {
      throw new Error(`Card scan failed: ${lastError?.message || "Unknown error"}`);
    }

    const { cardId, variantId, rslCardId } = await this.persistScannedCard(geminiCard, imageHash);

    return {
      card: geminiCard,
      cardId,
      variantId,
      rslCardId: variantId ? rslCardId : null,
      fromCache: false,
      confidence: geminiCard.confidence ?? 0.9,
    };
  }

  /** Identifies a PSA slab from the cert number in its label barcode or QR code. */
  async scanBarcode(body: { barcode?: string }) {
    const certNumber = parseCertNumber(body?.barcode ?? "");
    if (!certNumber) {
      throw new BadRequestError("That barcode isn't a PSA cert number. Tap Capture to scan the card instead.");
    }

    const card = psaCertToCard(await fetchPsaCert(certNumber));
    const { cardId, variantId, rslCardId } = await this.persistScannedCard(card, null, "psa");

    return {
      card,
      cardId,
      variantId,
      rslCardId: variantId ? rslCardId : null,
      fromCache: false,
      confidence: card.confidence,
    };
  }

  /**
   * Saves a scanned card (player, card, variant) and starts a background comps refresh.
   * Shared by photo scans (Gemini) and slab cert scans (PSA). DB errors are logged, not thrown.
   */
  private async persistScannedCard(card: any, imageHash: string | null, source: "gemini" | "psa" = "gemini") {
    // 3. Persist to DB (best-effort, fire-and-forget errors)
    const cardId = generateCardId(card);
    let variantId: string | null = null;
    let finalCardId = cardId;
    let finalRslCardId: string | null = null;

    try {
      // 3a. Ensure player exists
      const normPlayerName = card.player_name;
      const playerLookup = await db.execute(sql`
        SELECT id FROM players WHERE LOWER(name) = LOWER(${normPlayerName}) LIMIT 1
      `);
      let playerId = (playerLookup.rows[0] as any)?.id;

      if (!playerId) {
        const playerInsert = await db.execute(sql`
          INSERT INTO players (id, name, sport, created_at, updated_at)
          VALUES (gen_random_uuid(), ${normPlayerName}, ${card.sport || "basketball"}, NOW(), NOW())
          ON CONFLICT (name) DO UPDATE SET updated_at = NOW()
          RETURNING id
        `);
        playerId = (playerInsert.rows[0] as any)?.id;
      }

      if (playerId) {
        // 3b. Ensure base card exists
        const cardPkCheck = await db.execute(sql`
          SELECT id FROM cards WHERE id = ${cardId} LIMIT 1
        `);
        let hasCard = cardPkCheck.rows.length > 0;

        if (!hasCard) {
          try {
            await db.execute(sql`
              INSERT INTO cards (
                id, player_id, year, set_name, card_number,
                manufacturer, is_rookie, source, created_at, updated_at
              ) VALUES (
                ${cardId}, ${playerId}, ${card.year ?? null}::integer,
                ${card.set_name ?? null}::varchar, ${card.card_number ?? null}::varchar,
                ${card.manufacturer ?? null}::varchar,
                ${card.is_rookie ?? false}::boolean, ${source}, NOW(), NOW()
              )
            `);
          } catch (err: any) {
            if (!err.message.includes("uq_card_player_year_set_number")) {
              throw err;
            }
          }
        } else {
          await db.execute(sql`
            UPDATE cards SET updated_at = NOW() WHERE id = ${cardId}
          `);
        }

        // Re-verify cardId in case it already existed under a different ID
        const finalCardRow = await db.execute(sql`
          SELECT id FROM cards 
          WHERE player_id = ${playerId} 
            AND (year = ${card.year ?? null}::integer OR (year IS NULL AND ${card.year ?? null}::integer IS NULL))
            AND (set_name = ${card.set_name ?? null}::varchar OR (set_name IS NULL AND ${card.set_name ?? null}::varchar IS NULL))
            AND (
              card_number = ${card.card_number ?? null}::varchar 
              OR card_number IS NULL 
              OR ${card.card_number ?? null}::varchar IS NULL
            )
          ORDER BY (card_number = ${card.card_number ?? null}::varchar) DESC, created_at ASC
          LIMIT 1
        `);
        finalCardId = (finalCardRow.rows[0] as any)?.id || cardId;

        // 3c. Upsert variant
        const variantName = card.variation || "Base";
        const rslCardUniqueName = `${finalCardId}_${norm(variantName)}`;
        const isAutograph = card.is_autograph ?? /auto|autograph/i.test(variantName);
        const isRelic = card.is_relic ?? /patch|relic|mem/i.test(variantName);
        const isParallel = variantName.toLowerCase() !== "base";
        const printRunMatch = variantName.match(/\/(\d+)/);
        const printRun = printRunMatch ? parseInt(printRunMatch[1]) : null;

        const setName = card.set_name || null;
        const cardYear = card.year || null;

        // Ensure "Base" variant exists
        const baseVariantRes = await db.execute(sql`
          SELECT id FROM card_variants 
          WHERE card_id = ${finalCardId} 
            AND name = 'Base'
            AND (year = ${cardYear}::integer OR (year IS NULL AND ${cardYear}::integer IS NULL))
            AND (set_name = ${setName}::varchar OR (set_name IS NULL AND ${setName}::varchar IS NULL))
          LIMIT 1
        `);

        if (baseVariantRes.rows.length === 0) {
          const baseRslCardUniqueName = `${finalCardId}_base`;
          await db.execute(sql`
            INSERT INTO card_variants (id, card_id, rsl_card_id, rsl_card_unique_name, year, set_name, name, is_parallel, is_base, created_at, updated_at)
            VALUES (gen_random_uuid(), ${finalCardId}, 'rsl-' || gen_random_uuid(), ${baseRslCardUniqueName}, ${cardYear}, ${setName}, 'Base', false, true, NOW(), NOW())
          `);
        }

        // Check if variation already exists
        const varRes = await db.execute(sql`
          SELECT id, rsl_card_id FROM card_variants 
          WHERE card_id = ${finalCardId} 
            AND name = ${variantName}
            AND (year = ${cardYear}::integer OR (year IS NULL AND ${cardYear}::integer IS NULL))
            AND (set_name = ${setName}::varchar OR (set_name IS NULL AND ${setName}::varchar IS NULL))
            AND (print_run = ${printRun}::integer OR (print_run IS NULL AND ${printRun}::integer IS NULL))
          LIMIT 1
        `);

        let resolvedId: string | null = null;
        let resolvedRslCardId: string | null = null;
        if (varRes.rows.length === 0) {
          const insertRes = await db.execute(sql`
            INSERT INTO card_variants (
              id, card_id, rsl_card_id, rsl_card_unique_name, year, set_name, name, is_parallel, is_base,
              is_autograph, is_relic, print_run,
              created_at, updated_at
            ) VALUES (
              gen_random_uuid(), ${finalCardId}, 'rsl-' || gen_random_uuid(), ${rslCardUniqueName}, ${cardYear}, ${setName}, ${variantName},
              ${isParallel}, ${!isParallel},
              ${isAutograph}, ${isRelic}, ${printRun},
              NOW(), NOW()
            )
            RETURNING id, rsl_card_id
          `);
          resolvedId = (insertRes.rows[0] as any)?.id || null;
          resolvedRslCardId = (insertRes.rows[0] as any)?.rsl_card_id || null;
        } else {
          resolvedId = (varRes.rows[0] as any)?.id || null;
          resolvedRslCardId = (varRes.rows[0] as any)?.rsl_card_id || null;
        }

        if (!resolvedId) {
          const fallbackRow = await db.execute(sql`
            SELECT id, rsl_card_id FROM card_variants WHERE card_id = ${finalCardId} AND is_base = true LIMIT 1
          `);
          resolvedId = (fallbackRow.rows[0] as any)?.id || null;
          resolvedRslCardId = (fallbackRow.rows[0] as any)?.rsl_card_id || null;
        }

        variantId = resolvedId;
        finalCardId = finalCardId; // just dummy
        finalRslCardId = resolvedRslCardId;
      }

      // 3d. Save image hash (photo scans only)
      if (imageHash) {
        await db.execute(sql`
          INSERT INTO image_hashes (id, image_hash, card_id, variant_id, confidence, created_at)
          VALUES (gen_random_uuid(), ${imageHash}, ${finalCardId}, ${variantId}, ${card.confidence ?? 0.9}, NOW())
          ON CONFLICT (image_hash) DO NOTHING
        `);
      }
    } catch (dbErr: any) {
      console.warn("scan-card: DB persist failed (non-fatal):", dbErr.message);
    }

    // 4. Trigger price refresh in background
    if (variantId) {
      const query = card.search_string || `${card.player_name} ${card.year} ${card.set_name} ${card.variation || ""}`.trim();
      const grades = ["RAW", "PSA_10", "PSA_9"];
      // A slab with a known grade also refreshes that exact grade's comps.
      const ownGrade = card.grading?.company && card.grading?.grade ? `${card.grading.company}_${card.grading.grade}` : null;
      if (ownGrade && /^[A-Z]+_\d+(\.5)?$/.test(ownGrade) && !grades.includes(ownGrade)) grades.push(ownGrade);
      const listingRepo = new ListingRepository();
      const ebayService = new EbayService(env);
      const myslabsService = new MyslabsService(env);
      const soldCompsService = new SoldCompsService(env);

      for (const grade of grades) {
        listingRepo.ebaySold({ q: query, variant_id: variantId, grade_key: grade, filter: card.filter }, ebayService, soldCompsService)
          .catch((err) => console.error("scan-card (live): failed to trigger ebay price refresh for grade:", grade, err));
          
        listingRepo.myslabsSold({ q: query, variant_id: variantId, grade_key: grade, filter: card.filter }, myslabsService)
          .catch((err) => console.error("scan-card (live): failed to trigger myslabs price refresh for grade:", grade, err));
      }
    }

    return { cardId, variantId, rslCardId: finalRslCardId };
  }
}
