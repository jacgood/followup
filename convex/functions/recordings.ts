import { v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { internal } from "../_generated/api";

// Generate an upload URL for audio files
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

// Save recording metadata after upload
export const saveRecording = mutation({
  args: {
    meetingId: v.id("meetings"),
    storageId: v.id("_storage"),
    durationMs: v.number(),
    sizeBytes: v.number(),
    format: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const recordingId = await ctx.db.insert("recordings", {
      meetingId: args.meetingId,
      audioStorageId: args.storageId,
      durationMs: args.durationMs,
      sizeBytes: args.sizeBytes,
      format: args.format ?? "audio/mp4",
      createdAt: Date.now(),
    });

    // Link recording to meeting
    await ctx.db.patch(args.meetingId, {
      recordingId,
      status: "processing",
      updatedAt: Date.now(),
    });

    // Trigger AI processing pipeline
    // Uncomment when pipeline is implemented:
    // await ctx.scheduler.runAfter(0, internal.internal.pipeline.processRecording, {
    //   recordingId,
    //   meetingId: args.meetingId,
    // });

    return recordingId;
  },
});

// Get recording by ID
export const getById = query({
  args: { recordingId: v.id("recordings") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.recordingId);
  },
});

// Get recording by meeting ID
export const getByMeeting = query({
  args: { meetingId: v.id("meetings") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("recordings")
      .withIndex("by_meeting", (q) => q.eq("meetingId", args.meetingId))
      .first();
  },
});

// Get audio URL for playback
export const getAudioUrl = query({
  args: { recordingId: v.id("recordings") },
  handler: async (ctx, args) => {
    const recording = await ctx.db.get(args.recordingId);
    if (!recording) return null;
    return await ctx.storage.getUrl(recording.audioStorageId);
  },
});
