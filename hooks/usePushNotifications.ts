import { useState, useEffect, useCallback, useRef } from "react";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Platform } from "react-native";

// Configure how notifications are handled when app is in foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export interface NotificationData {
  meetingId?: string;
  type?: "meeting_ready" | "meeting_reminder" | "general";
}

export function usePushNotifications() {
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [notification, setNotification] =
    useState<Notifications.Notification | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const notificationListener = useRef<Notifications.EventSubscription | null>(
    null
  );
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

  const registerForPushNotifications =
    useCallback(async (): Promise<string | null> => {
      try {
        // Push notifications only work on physical devices
        if (!Device.isDevice) {
          console.log("Push notifications require a physical device");
          return null;
        }

        // Check existing permissions
        const { status: existingStatus } =
          await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        // Request permission if not already granted
        if (existingStatus !== "granted") {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }

        if (finalStatus !== "granted") {
          setError(new Error("Push notification permission denied"));
          return null;
        }

        // Get the Expo push token
        const projectId = Constants.expoConfig?.extra?.eas?.projectId;
        const tokenData = await Notifications.getExpoPushTokenAsync({
          projectId,
        });

        const token = tokenData.data;
        setExpoPushToken(token);

        // Android requires a notification channel
        if (Platform.OS === "android") {
          await Notifications.setNotificationChannelAsync("default", {
            name: "Default",
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: "#FF231F7C",
          });
        }

        return token;
      } catch (e) {
        setError(
          e instanceof Error ? e : new Error("Failed to register for push")
        );
        return null;
      }
    }, []);

  // Set up notification listeners
  useEffect(() => {
    // Listener for when a notification is received while app is open
    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        setNotification(notification);
      });

    // Listener for when user taps on a notification
    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content
          .data as NotificationData;
        // Handle navigation based on notification data
        if (data.meetingId) {
          // TODO: Navigate to meeting detail screen
          console.log("Navigate to meeting:", data.meetingId);
        }
      });

    return () => {
      if (notificationListener.current) {
        Notifications.removeNotificationSubscription(
          notificationListener.current
        );
      }
      if (responseListener.current) {
        Notifications.removeNotificationSubscription(responseListener.current);
      }
    };
  }, []);

  // Schedule a local notification (for calendar reminders)
  const scheduleLocalNotification = useCallback(
    async (
      title: string,
      body: string,
      triggerDate: Date,
      data?: NotificationData
    ): Promise<string | null> => {
      try {
        const identifier = await Notifications.scheduleNotificationAsync({
          content: {
            title,
            body,
            data: data || {},
            sound: true,
          },
          trigger: {
            date: triggerDate,
            type: Notifications.SchedulableTriggerInputTypes.DATE,
          },
        });
        return identifier;
      } catch (e) {
        setError(
          e instanceof Error
            ? e
            : new Error("Failed to schedule notification")
        );
        return null;
      }
    },
    []
  );

  // Cancel a scheduled notification
  const cancelNotification = useCallback(
    async (identifier: string): Promise<void> => {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    },
    []
  );

  // Cancel all scheduled notifications
  const cancelAllNotifications = useCallback(async (): Promise<void> => {
    await Notifications.cancelAllScheduledNotificationsAsync();
  }, []);

  return {
    expoPushToken,
    notification,
    error,
    registerForPushNotifications,
    scheduleLocalNotification,
    cancelNotification,
    cancelAllNotifications,
  };
}
