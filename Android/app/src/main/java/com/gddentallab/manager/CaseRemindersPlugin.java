package com.gddentallab.manager;

import android.Manifest;
import android.content.SharedPreferences;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONException;

@CapacitorPlugin(
    name = "CaseReminders",
    permissions = @Permission(alias = "notifications", strings = Manifest.permission.POST_NOTIFICATIONS)
)
public class CaseRemindersPlugin extends Plugin {

    @PluginMethod
    public void sync(PluginCall call) {
        JSArray dates = call.getArray("dates");
        String timezone = call.getString("timezone");
        if (dates == null || timezone == null) {
            call.reject("Reminder dates and lab timezone are required.");
            return;
        }

        Set<String> dueDates = new HashSet<>();
        ZoneId zone;
        try {
            zone = ZoneId.of(timezone);
            LocalDate today = LocalDate.now(zone);
            for (int index = 0; index < dates.length(); index++) {
                LocalDate date = LocalDate.parse(dates.getString(index));
                if (!date.isBefore(today)) {
                    dueDates.add(date.toString());
                }
            }
        } catch (DateTimeException | JSONException invalidDate) {
            call.reject("Invalid reminder date or lab timezone.");
            return;
        }

        CaseReminderReceiver.update(getContext(), dueDates, zone);
        SharedPreferences store = CaseReminderReceiver.preferences(getContext());
        if (!dueDates.isEmpty() && Build.VERSION.SDK_INT >= 33
            && getPermissionState("notifications") == PermissionState.PROMPT
            && !store.getBoolean("permission-requested", false)) {
            store.edit().putBoolean("permission-requested", true).apply();
            requestPermissionForAlias("notifications", call, "afterPermission");
            return;
        }
        call.resolve();
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        CaseReminderReceiver.refresh(getContext(), false);
        call.resolve();
    }

    @PluginMethod
    public void clear(PluginCall call) {
        CaseReminderReceiver.clear(getContext());
        call.resolve();
    }
}
