import { useState, useCallback } from "react";
import * as Calendar from "expo-calendar";
import { Platform } from "react-native";

export interface CalendarEvent {
  id: string;
  title: string;
  startDate: Date;
  endDate: Date;
  attendees: string[];
  notes?: string;
  location?: string;
}

export function useCalendarEvents() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  const requestPermissions = useCallback(async (): Promise<boolean> => {
    try {
      const { status } = await Calendar.requestCalendarPermissionsAsync();
      const granted = status === "granted";
      setHasPermission(granted);
      return granted;
    } catch (e) {
      setError(e instanceof Error ? e : new Error("Permission error"));
      return false;
    }
  }, []);

  const fetchUpcomingEvents = useCallback(
    async (hoursAhead: number = 24): Promise<CalendarEvent[]> => {
      setLoading(true);
      setError(null);

      try {
        // Check/request permissions
        if (hasPermission === null) {
          const granted = await requestPermissions();
          if (!granted) {
            setLoading(false);
            return [];
          }
        } else if (!hasPermission) {
          setLoading(false);
          return [];
        }

        // Get all calendars
        const calendars = await Calendar.getCalendarsAsync(
          Calendar.EntityTypes.EVENT
        );

        // Filter to writable calendars on iOS, all on Android
        const calendarIds = calendars
          .filter((cal) => {
            if (Platform.OS === "ios") {
              return cal.allowsModifications;
            }
            return true;
          })
          .map((cal) => cal.id);

        if (calendarIds.length === 0) {
          setEvents([]);
          setLoading(false);
          return [];
        }

        // Calculate time range
        const now = new Date();
        const future = new Date(now.getTime() + hoursAhead * 60 * 60 * 1000);

        // Fetch events
        const rawEvents = await Calendar.getEventsAsync(
          calendarIds,
          now,
          future
        );

        // Transform to our format
        const transformedEvents: CalendarEvent[] = rawEvents.map((event) => ({
          id: event.id,
          title: event.title || "Untitled Event",
          startDate: new Date(event.startDate),
          endDate: new Date(event.endDate),
          attendees:
            event.attendees?.map(
              (a) => a.email || a.name || "Unknown Attendee"
            ) || [],
          notes: event.notes || undefined,
          location: event.location || undefined,
        }));

        // Sort by start date
        transformedEvents.sort(
          (a, b) => a.startDate.getTime() - b.startDate.getTime()
        );

        setEvents(transformedEvents);
        setLoading(false);
        return transformedEvents;
      } catch (e) {
        setError(e instanceof Error ? e : new Error("Failed to fetch events"));
        setLoading(false);
        return [];
      }
    },
    [hasPermission, requestPermissions]
  );

  const getCurrentOrNextMeeting = useCallback((): CalendarEvent | null => {
    const now = new Date();

    // First, check if there's an ongoing meeting
    const ongoingMeeting = events.find(
      (event) => event.startDate <= now && event.endDate >= now
    );
    if (ongoingMeeting) return ongoingMeeting;

    // Otherwise, get the next upcoming meeting
    const upcomingMeetings = events.filter((event) => event.startDate > now);
    return upcomingMeetings[0] || null;
  }, [events]);

  const getMeetingById = useCallback(
    (id: string): CalendarEvent | undefined => {
      return events.find((event) => event.id === id);
    },
    [events]
  );

  return {
    events,
    loading,
    error,
    hasPermission,
    requestPermissions,
    fetchUpcomingEvents,
    getCurrentOrNextMeeting,
    getMeetingById,
  };
}
