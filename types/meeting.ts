import { Id } from "@/convex/_generated/dataModel";

export type MeetingStatus =
  | "scheduled"
  | "recording"
  | "processing"
  | "ready"
  | "sent";

export interface Meeting {
  _id: Id<"meetings">;
  userId: Id<"users">;
  title: string;
  calendarEventId?: string;
  attendees?: string[];
  scheduledTime?: number;
  recordingId?: Id<"recordings">;
  status: MeetingStatus;
  createdAt: number;
  updatedAt: number;
}

export interface ActionItem {
  text: string;
  assignee?: string;
  dueDate?: string;
  status: "pending" | "exported" | "dismissed";
}

export interface TranscriptSegment {
  speaker: string;
  text: string;
  startTime: number;
  endTime: number;
}

export interface EmailDraft {
  to: string[];
  subject: string;
  body: string;
}

export interface Summary {
  _id: Id<"summaries">;
  meetingId: Id<"meetings">;
  summary: string;
  actionItems: ActionItem[];
  keyDecisions: string[];
  emailDraft: EmailDraft;
  createdAt: number;
}
