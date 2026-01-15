import { useState, useRef, useCallback } from "react";
import { Audio } from "expo-audio";
import * as FileSystem from "expo-file-system";
import { useKeepAwake } from "expo-keep-awake";
import { RecordingState } from "@/types";

export function useAudioRecorder() {
  // Keep screen awake while this hook is mounted in a recording screen
  useKeepAwake();

  const [state, setState] = useState<RecordingState>({
    isRecording: false,
    isPaused: false,
    durationMs: 0,
    uri: null,
    error: null,
  });

  const recordingRef = useRef<Audio.Recording | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const requestPermissions = useCallback(async (): Promise<boolean> => {
    try {
      const { granted } = await Audio.requestPermissionsAsync();
      if (!granted) {
        setState((prev) => ({
          ...prev,
          error: new Error("Microphone permission denied"),
        }));
        return false;
      }
      return true;
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error : new Error("Permission error"),
      }));
      return false;
    }
  }, []);

  const startRecording = useCallback(async (): Promise<boolean> => {
    try {
      const hasPermission = await requestPermissions();
      if (!hasPermission) return false;

      // Configure audio mode for recording
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false, // Foreground only per PRD
      });

      // Create and start recording
      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      await recording.startAsync();

      recordingRef.current = recording;

      // Start duration timer
      const startTime = Date.now();
      intervalRef.current = setInterval(() => {
        setState((prev) => ({
          ...prev,
          durationMs: Date.now() - startTime,
        }));
      }, 100);

      setState((prev) => ({
        ...prev,
        isRecording: true,
        isPaused: false,
        durationMs: 0,
        uri: null,
        error: null,
      }));

      return true;
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error : new Error("Recording error"),
      }));
      return false;
    }
  }, [requestPermissions]);

  const stopRecording = useCallback(async (): Promise<string | null> => {
    try {
      if (!recordingRef.current) return null;

      // Stop timer
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }

      // Stop recording
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();

      // Reset audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
      });

      recordingRef.current = null;

      setState((prev) => ({
        ...prev,
        isRecording: false,
        isPaused: false,
        uri,
      }));

      return uri;
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error : new Error("Stop error"),
      }));
      return null;
    }
  }, []);

  const pauseRecording = useCallback(async (): Promise<void> => {
    try {
      if (!recordingRef.current || !state.isRecording) return;

      await recordingRef.current.pauseAsync();

      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }

      setState((prev) => ({ ...prev, isPaused: true }));
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error : new Error("Pause error"),
      }));
    }
  }, [state.isRecording]);

  const resumeRecording = useCallback(async (): Promise<void> => {
    try {
      if (!recordingRef.current || !state.isPaused) return;

      await recordingRef.current.startAsync();

      const pausedDuration = state.durationMs;
      const resumeTime = Date.now();
      intervalRef.current = setInterval(() => {
        setState((prev) => ({
          ...prev,
          durationMs: pausedDuration + (Date.now() - resumeTime),
        }));
      }, 100);

      setState((prev) => ({ ...prev, isPaused: false }));
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error : new Error("Resume error"),
      }));
    }
  }, [state.isPaused, state.durationMs]);

  const getFileInfo = useCallback(
    async (): Promise<{ size: number } | null> => {
      if (!state.uri) return null;
      try {
        const info = await FileSystem.getInfoAsync(state.uri);
        if (info.exists && "size" in info) {
          return { size: info.size };
        }
        return null;
      } catch {
        return null;
      }
    },
    [state.uri]
  );

  return {
    ...state,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    getFileInfo,
  };
}
