import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // User profiles (linked to Clerk)
  users: defineTable({
    clerkId: v.string(),
    email: v.string(),
    name: v.optional(v.string()),
    pushToken: v.optional(v.string()),
    onboardingCompleted: v.optional(v.boolean()),
    createdAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_email", ["email"]),

  // Meetings (parent record for each recording session)
  meetings: defineTable({
    userId: v.id("users"),
    title: v.string(),
    calendarEventId: v.optional(v.string()),
    attendees: v.optional(v.array(v.string())),
    scheduledTime: v.optional(v.number()),
    recordingId: v.optional(v.id("recordings")),
    status: v.union(
      v.literal("scheduled"),
      v.literal("recording"),
      v.literal("processing"),
      v.literal("ready"),
      v.literal("sent")
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_status", ["userId", "status"])
    .index("by_user_created", ["userId", "createdAt"]),

  // Audio recordings (stored in Convex file storage)
  recordings: defineTable({
    meetingId: v.id("meetings"),
    audioStorageId: v.id("_storage"),
    durationMs: v.number(),
    sizeBytes: v.number(),
    format: v.string(), // e.g., "audio/mp4", "audio/m4a"
    createdAt: v.number(),
  }).index("by_meeting", ["meetingId"]),

  // Transcriptions (from Deepgram)
  transcriptions: defineTable({
    recordingId: v.id("recordings"),
    meetingId: v.id("meetings"),
    fullText: v.string(),
    segments: v.array(
      v.object({
        speaker: v.string(),
        text: v.string(),
        startTime: v.number(),
        endTime: v.number(),
      })
    ),
    createdAt: v.number(),
  }).index("by_meeting", ["meetingId"]),

  // AI-generated summaries and action items
  summaries: defineTable({
    meetingId: v.id("meetings"),
    transcriptionId: v.id("transcriptions"),
    summary: v.string(),
    actionItems: v.array(
      v.object({
        id: v.string(), // UUID for tracking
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
    createdAt: v.number(),
  }).index("by_meeting", ["meetingId"]),

  // Processing job tracking (for pipeline status)
  processingJobs: defineTable({
    meetingId: v.id("meetings"),
    stage: v.union(
      v.literal("transcription"),
      v.literal("summarization"),
      v.literal("extraction"),
      v.literal("complete"),
      v.literal("failed")
    ),
    progress: v.optional(v.number()), // 0-100 percentage
    error: v.optional(v.string()),
    startedAt: v.number(),
    completedAt: v.optional(v.number()),
  }).index("by_meeting", ["meetingId"]),

  // Sent emails (audit log)
  sentEmails: defineTable({
    meetingId: v.id("meetings"),
    summaryId: v.id("summaries"),
    to: v.array(v.string()),
    subject: v.string(),
    resendId: v.optional(v.string()), // Resend email ID
    sentAt: v.number(),
  }).index("by_meeting", ["meetingId"]),
});
