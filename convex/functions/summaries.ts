import { v } from "convex/values";
import { mutation, query } from "../_generated/server";

// Get summary by meeting ID
export const getByMeeting = query({
  args: { meetingId: v.id("meetings") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("summaries")
      .withIndex("by_meeting", (q) => q.eq("meetingId", args.meetingId))
      .first();
  },
});

// Update action item status (for swipe actions)
export const updateActionItemStatus = mutation({
  args: {
    summaryId: v.id("summaries"),
    actionItemId: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("exported"),
      v.literal("dismissed")
    ),
  },
  handler: async (ctx, args) => {
    const summary = await ctx.db.get(args.summaryId);
    if (!summary) throw new Error("Summary not found");

    const updatedActionItems = summary.actionItems.map((item) =>
      item.id === args.actionItemId ? { ...item, status: args.status } : item
    );

    await ctx.db.patch(args.summaryId, { actionItems: updatedActionItems });
  },
});

// Update email draft
export const updateEmailDraft = mutation({
  args: {
    summaryId: v.id("summaries"),
    emailDraft: v.object({
      to: v.array(v.string()),
      subject: v.string(),
      body: v.string(),
    }),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.summaryId, { emailDraft: args.emailDraft });
  },
});

// Internal: Save a new summary (called from AI pipeline)
export const save = mutation({
  args: {
    meetingId: v.id("meetings"),
    transcriptionId: v.id("transcriptions"),
    summary: v.string(),
    actionItems: v.array(
      v.object({
        id: v.string(),
        text: v.string(),
        assignee: v.optional(v.string()),
        dueDate: v.optional(v.string()),
        status: v.union(
          v.literal("pending"),
          v.literal("exported"),
          v.literal("dismissed")
        ),
      })
    ),
    keyDecisions: v.array(v.string()),
    emailDraft: v.object({
      to: v.array(v.string()),
      subject: v.string(),
      body: v.string(),
    }),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("summaries", {
      meetingId: args.meetingId,
      transcriptionId: args.transcriptionId,
      summary: args.summary,
      actionItems: args.actionItems,
      keyDecisions: args.keyDecisions,
      emailDraft: args.emailDraft,
      createdAt: Date.now(),
    });
  },
});
