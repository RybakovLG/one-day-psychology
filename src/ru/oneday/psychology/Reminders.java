package ru.oneday.psychology;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;

public final class Reminders extends BroadcastReceiver {
    private static final String ACTION = "ru.oneday.psychology.REMIND";
    private static final String CHANNEL = "reading";
    private static final int ID = 1;

    static boolean notificationsAllowed(Context context) {
        return (Build.VERSION.SDK_INT < 33 ||
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
            && context.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    static boolean exactAllowed(Context context) {
        return Build.VERSION.SDK_INT < 31 || context.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    static void schedule(Context context) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        Progress progress = new Progress(context);
        PendingIntent alarm = PendingIntent.getBroadcast(context, ID,
            new Intent(context, Reminders.class).setAction(ACTION),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        alarms.cancel(alarm);
        if (!progress.started() || progress.readCount() >= Progress.TOTAL || !notificationsAllowed(context)) return;

        ZonedDateTime now = ZonedDateTime.now();
        ZonedDateTime next = nextReminder(now, progress.available(now.toLocalDate()));
        long timestamp = next.toInstant().toEpochMilli();
        try {
            if (exactAllowed(context)) {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, timestamp, alarm);
                return;
            }
        } catch (SecurityException ignored) {
            // Permission can change between the check and the call.
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, timestamp, alarm);
    }

    static ZonedDateTime nextReminder(ZonedDateTime now, boolean availableToday) {
        ZonedDateTime date = now.toLocalDate().atStartOfDay(now.getZone());
        ZonedDateTime morning = date.withHour(8);
        ZonedDateTime evening = date.withHour(22);
        if (availableToday && morning.isAfter(now)) return morning;
        if (availableToday && evening.isAfter(now)) return evening;
        return now.toLocalDate().plusDays(1).atStartOfDay(now.getZone()).withHour(8);
    }

    static void clear(Context context) {
        context.getSystemService(NotificationManager.class).cancel(ID);
    }

    @Override public void onReceive(Context context, Intent intent) {
        Progress progress = new Progress(context);
        if (ACTION.equals(intent.getAction()) && progress.available(LocalDate.now(ZoneId.systemDefault()))
            && notificationsAllowed(context)) {
            show(context, progress);
        }
        schedule(context);
    }

    private static void show(Context context, Progress progress) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = new NotificationChannel(CHANNEL, "Чтение", NotificationManager.IMPORTANCE_DEFAULT);
        channel.setShowBadge(true);
        manager.createNotificationChannel(channel);
        Intent open = new Intent(context, MainActivity.class).setAction("ru.oneday.psychology.OPEN_TODAY")
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(context, ID, open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        boolean quiz = progress.readCount() > 0 && progress.passedAnswers() != Progress.ALL_ANSWERS;
        manager.notify(ID, new Notification.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.notification_book)
            .setContentTitle("Психология на день · День " + (progress.readCount() + 1))
            .setContentText(quiz ? "Вспомни прочитанное в трёх вопросах." : "Твой материал на сегодня готов.")
            .setAutoCancel(false)
            .setContentIntent(tap)
            .build());
    }
}
