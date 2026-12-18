package pl.ferrnote.nativebridge

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** System budzi aplikację o czasie przypomnienia. */
class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Alarms.show(context, intent)
    }
}

/** Przyciski „Odłóż” i „Wyłącz” w powiadomieniu. */
class ActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Alarms.cancelNotification(context, intent)
        if (intent.action == Alarms.ACTION_SNOOZE) {
            Alarms.snooze(context, intent)
        }
    }
}

/** Po restarcie telefonu lub aktualizacji aplikacji ustawia budziki ponownie. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED -> {
                Alarms.restore(context)
                Days.restore(context)
            }
        }
    }
}
