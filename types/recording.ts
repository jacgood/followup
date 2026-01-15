import { Id } from "@/convex/_generated/dataModel";

export interface Recording {
  _id: Id<"recordings">;
  meetingId: Id<"meetings">;
  audioStorageId: Id<"_storage">;
  durationMs: number;
  sizeBytes: number;
  format: string;
  createdAt: number;
}

export interface RecordingState {
  isRecording: boolean;
  isPaused: boolean;
  durationMs: number;
  uri: string | null;
  error: Error | null;
}

export interface Transcription {
  _id: Id<"transcriptions">;
  recordingId: Id<"recordings">;
  meetingId: Id<"meetings">;
  fullText: string;
  segments: TranscriptSegment[];
  createdAt: number;
}

export interface TranscriptSegment {
  speaker: string;
  text: string;
  startTime: number;
  endTime: number;
}
