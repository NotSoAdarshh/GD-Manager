package com.gddentallab.manager;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import java.time.LocalDate;
import java.util.Set;
import org.junit.Test;

public class CaseReminderReceiverTest {

    @Test
    public void skipsOverdueCasesAndPicksTheNextDueDate() {
        LocalDate today = LocalDate.parse("2026-12-05");
        Set<String> dueDates = Set.of("2026-12-04", "2026-12-07", "2026-12-05");

        assertEquals(today, CaseReminderReceiver.nextReminderDate(dueDates, today, ""));
        assertEquals(today.plusDays(2), CaseReminderReceiver.nextReminderDate(dueDates, today, today.toString()));
    }

    @Test
    public void doesNotRepeatTodaysReminderOrDeliverItTomorrow() {
        LocalDate today = LocalDate.parse("2026-12-05");
        Set<String> dueDates = Set.of(today.toString());

        assertNull(CaseReminderReceiver.nextReminderDate(dueDates, today, today.toString()));
        assertNull(CaseReminderReceiver.nextReminderDate(dueDates, today.plusDays(1), ""));
    }
}
