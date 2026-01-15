import { v } from "convex/values";
import { mutation, query } from "../_generated/server";

// Create a new meeting
export const create = mutation({
  args: {
    userId: v.id("users"),
    title: v.string(),
    calendarEventId: v.optional(v.string()),
    attendees: v.optional(v.array(v.string())),
    scheduledTime: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const meetingId = await ctx.db.insert("meetings", {
      userId: args.userId,
      title: args.title,
      calendarEventId: args.calendarEventId,
      attendees: args.attendees,
      scheduledTime: args.scheduledTime,
      status: "recording",
      createdAt: now,
      updatedAt: now,
    });

    return meetingId;
  },
});

// Get a meeting by ID
export const getById = query({
  args: { meetingId: v.id("meetings") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.meetingId);
  },
});

// List meetings for a user
export const listByUser = query({
  args: {
    userId: v.id("users"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 20;
    return await ctx.db
      .query("meetings")
      .withIndex("by_user_created", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(limit);
  },
});

// List meetings by status
export const listByStatus = query({
  args: {
    userId: v.id("users"),
    status: v.union(
      v.literal("scheduled"),
      v.literal("recording"),
      v.literal("processing"),
      v.literal("ready"),
      v.literal("sent")
    ),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("meetings")
      .withIndex("by_status", (q) =>
        q.eq("userId", args.userId).eq("status", args.status)
      )
      .collect();
  },
});

// Update meeting status
export const updateStatus = mutation({
  args: {
    meetingId: v.id("meetings"),
    status: v.union(
      v.literal("scheduled"),
      v.literal("recording"),
      v.literal("processing"),
      v.literal("ready"),
      v.literal("sent")
    ),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.meetingId, {
      status: args.status,
      updatedAt: Date.now(),
    });
  },
});

// Update meeting title
export const updateTitle = mutation({
  args: {
    meetingId: v.id("meetings"),
    title: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.meetingId, {
      title: args.title,
      updatedAt: Date.now(),
    });
  },
});

// Link recording to meeting
export const linkRecording = mutation({
  args: {
    meetingId: v.id("meetings"),
    recordingId: v.id("recordings"),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.meetingId, {
      recordingId: args.recordingId,
      updatedAt: Date.now(),
    });
  },
});

// Delete a meeting and related data
export const deleteMeeting = mutation({
  args: { meetingId: v.id("meetings") },
  handler: async (ctx, args) => {
    const meeting = await ctx.db.get(args.meetingId);
    if (!meeting) return;

    // Delete related records
    const transcriptions = await ctx.db
      .query("transcriptions")
      .withIndex("by_meeting", (q) => q.eq("meetingId", args.meetingId))
      .collect();
    for (const t of transcriptions) {
      await ctx.db.delete(t._id);
    }

    const summaries = await ctx.db
      .query("summaries")
      .withIndex("by_meeting", (q) => q.eq("meetingId", args.meetingId))
      .collect();
    for (const s of summaries) {
      await ctx.db.delete(s._id);
    }

    const jobs = await ctx.db
      .query("processingJobs")
      .withIndex("by_meeting", (q) => q.eq("meetingId", args.meetingId))
      .collect();
    for (const j of jobs) {
      await ctx.db.delete(j._id);
    }

    // Delete recording and audio file
    if (meeting.recordingId) {
      const recording = await ctx.db.get(meeting.recordingId);
      if (recording) {
        await ctx.storage.delete(recording.audioStorageId);
        await ctx.db.delete(recording._id);
      }
    }

    // Delete the meeting
    await ctx.db.delete(args.meetingId);
  },
});
