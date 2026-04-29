import { Router } from "express";
import { db } from "../db/db.js";
import { commentary } from "../db/schema.js";
import { matchIdParamSchema } from "../validation/matches.js";
import {
  createCommentarySchema,
  listCommentaryQuerySchema,
} from "../validation/commentary.js";
import { eq } from "drizzle-orm";
import { desc } from "drizzle-orm";

const MAX_LIMIT = 100;

export const commentaryRouter = Router();

commentaryRouter.get("/", async (req, res) => {
  try {
    // Validate match ID from params
    const paramsValidation = matchIdParamSchema.safeParse({ id: req.query.id });
    if (!paramsValidation.success) {
      return res.status(400).json({
        error: "Invalid match ID",
        details: paramsValidation.error.errors,
      });
    }

    // Validate query parameters
    const queryValidation = listCommentaryQuerySchema.safeParse(req.query);
    if (!queryValidation.success) {
      return res.status(400).json({
        error: "Invalid query parameters",
        details: queryValidation.error.errors,
      });
    }

    // Determine limit (default to MAX_LIMIT, cap at MAX_LIMIT)
    const limit = Math.min(queryValidation.data.limit || MAX_LIMIT, MAX_LIMIT);

    // Fetch commentary data
    const results = await db
      .select()
      .from(commentary)
      .where(eq(commentary.matchId, paramsValidation.data.id))
      .orderBy(desc(commentary.createdAt))
      .limit(limit);

    res.status(200).json({ data: results });
  } catch (e) {
    console.error("Failed to fetch commentary: ", e);
    res.status(500).json({
      error: "Failed to fetch commentary",
      details: e.message,
    });
  }
});

commentaryRouter.post("/", async (req, res) => {
  try {
    // Validate match ID from params
    const paramsResult = matchIdParamSchema.safeParse({ id: req.query.id });
    if (!paramsResult.success) {
      return res.status(400).json({
        error: "Invalid match ID",
        details: paramsResult.error.issues,
      });
    }

    // Validate request body
    const bodyResult = createCommentarySchema.safeParse(req.body);
    if (!bodyResult.success) {
      return res.status(400).json({
        error: "Invalid commentary data",
        details: bodyResult.error.issues,
      });
    }

    // Insert commentary into database
    const { minute, ...rest } = bodyResult.data;
    const [result] = await db
      .insert(commentary)
      .values({
        matchId: paramsResult.data.id,
        minute: minute,
        ...rest,
      })
      .returning();

    if (res.app.locals.broadcastCommentary) {
      res.app.locals.broadcastCommentary(result.matchId, result);
    }

    res.status(201).json({ data: result });
  } catch (e) {
    console.error("Failed to create commentary: ", e);
    res.status(500).json({
      error: "Failed to create commentary",
    });
  }
});
