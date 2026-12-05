package com.gddentallab.manager;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Collections;
import java.util.Set;

public class CaseReminderReceiver extends BroadcastReceiver {

    private static final String CHANNEL = "cases-due-today";
    private static final int NOTIFICATION_ID = 1;
    private static final LocalTime REMINDER_TIME = LocalTime.of(9, 0);
    private static final String DATES = "due-dates";
    private static final String ZONE = "lab-timezone";
    private static final String LAST_NOTIFIED = "last-notified";
    private static final String SCHEDULED_AT = "scheduled-at";

    @Override
    public void onReceive(Context context, Intent intent) {
        refresh(context, true);
    }

    static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("case-reminders", Context.MODE_PRIVATE);
    }

    static synchronized void update(Context context, Set<String> dueDates, ZoneId zone) {
        preferences(context).edit().putStringSet(DATES, dueDates).putString(ZONE, zone.getId()).apply();
        refresh(context, false);
    }

    static synchronized void clear(Context context) {
        preferences(context).edit().remove(DATES).remove(ZONE).apply();
        refresh(context, false);
    }

    static synchronized void refresh(Context context, boolean alarmConsumed) {
        SharedPreferences store = preferences(context);
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent alarm = PendingIntent.getBroadcast(
            context, 0, new Intent(context, CaseReminderReceiver.class), PendingIntent.FLAG_IMMUTABLE
        );
        Set<String> dates = store.getStringSet(DATES, Collections.emptySet());
        ZoneId zone = ZoneId.of(store.getString(ZONE, "UTC"));
        ZonedDateTime now = ZonedDateTime.now(zone);
        LocalDate today = now.toLocalDate();
        String lastNotified = store.getString(LAST_NOTIFIED, "");
        long previouslyScheduled = store.getLong(SCHEDULED_AT, 0);
        long scheduled = 0;

        if (!dates.contains(today.toString())) {
            notifications.cancel(NOTIFICATION_ID);
        }
        if (!dates.isEmpty() && notifications.areNotificationsEnabled()) {
            notifications.createNotificationChannel(new NotificationChannel(
                CHANNEL, context.getString(R.string.case_reminder_channel), NotificationManager.IMPORTANCE_DEFAULT
            ));
            if (notifications.getNotificationChannel(CHANNEL).getImportance() != NotificationManager.IMPORTANCE_NONE) {
                LocalDate next = nextReminderDate(dates, today, lastNotified);
                if (today.equals(next) && !now.toLocalTime().isBefore(REMINDER_TIME)) {
                    long untilMidnight = Duration.between(now, today.plusDays(1).atStartOfDay(zone)).toMillis();
                    if (showNotification(context, notifications, untilMidnight)) {
                        store.edit().putString(LAST_NOTIFIED, today.toString()).apply();
                    }
                    next = nextReminderDate(dates, today, today.toString());
                }
                if (next != null) {
                    scheduled = next.atTime(REMINDER_TIME).atZone(zone).toInstant().toEpochMilli();
                }
            }
        }

        if (scheduled == 0) {
            alarms.cancel(alarm);
            store.edit().remove(SCHEDULED_AT).apply();
        } else if (alarmConsumed || scheduled != previouslyScheduled) {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, scheduled, alarm);
            store.edit().putLong(SCHEDULED_AT, scheduled).apply();
        }
    }

    static LocalDate nextReminderDate(Set<String> dates, LocalDate today, String lastNotified) {
        return dates.stream()
            .map(LocalDate::parse)
            .filter(date -> !date.isBefore(today) && !date.toString().equals(lastNotified))
            .min(LocalDate::compareTo)
            .orElse(null);
    }

    private static boolean showNotification(Context context, NotificationManager notifications, long timeout) {
        if (Build.VERSION.SDK_INT >= 33
            && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        Intent intent = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openApp = PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_IMMUTABLE);
        notifications.notify(NOTIFICATION_ID, new Notification.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_case_reminder)
            .setContentTitle(context.getString(R.string.case_reminder_title))
            .setContentText(context.getString(R.string.case_reminder_message))
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setTimeoutAfter(timeout)
            .setAutoCancel(true)
            .setContentIntent(openApp)
            .build());
        return true;
    }
}
