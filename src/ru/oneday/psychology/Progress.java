package ru.oneday.psychology;

import android.content.Context;
import android.content.SharedPreferences;
import java.time.LocalDate;

final class Progress {
    static final int TOTAL = 7;
    static final int ALL_ANSWERS = 0b111;
    private final SharedPreferences data;

    Progress(Context context) {
        data = context.getSharedPreferences("reading", Context.MODE_PRIVATE);
    }

    void start() {
        if (!started()) data.edit().putBoolean("started", true).apply();
    }

    boolean started() {
        return data.getBoolean("started", false);
    }

    int readCount() {
        return data.getInt("read", 0);
    }

    int passedAnswers() {
        return data.getInt("answers", 0);
    }

    boolean available(LocalDate date) {
        return started() && readCount() < TOTAL && (readCount() == 0 ||
            date.toEpochDay() > data.getLong("lastReadDay", Long.MAX_VALUE));
    }

    void acceptAnswer(int index, LocalDate today) {
        if (index >= 0 && index < 3 && readCount() > 0 && available(today)) {
            data.edit().putInt("answers", passedAnswers() | (1 << index)).apply();
        }
    }

    boolean markRead(LocalDate today) {
        if (!available(today) || (readCount() > 0 && passedAnswers() != ALL_ANSWERS)) {
            return false;
        }
        data.edit().putInt("read", readCount() + 1)
            .putLong("lastReadDay", today.toEpochDay()).putInt("answers", 0).apply();
        return true;
    }
}
