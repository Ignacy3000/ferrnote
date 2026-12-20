package pl.ferrnote.nativebridge

import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject

/** Budziki Ferrnote: planowanie w AlarmManager, powiadomienia z dzwonkiem, drzemka. */
object Alarms {
    private const val PREFS = "ferrnote_alarms"
    private const val CHANNEL_PREFIX = "ferrnote_alarm_"
    private const val CHANNEL_SILENT = "ferrnote_silent"
    const val ACTION_FIRE = "pl.ferrnote.ALARM"
    const val ACTION_SNOOZE = "pl.ferrnote.SNOOZE"
    const val ACTION_DISMISS = "pl.ferrnote.DISMISS"

    val SOUNDS: Map<String, Int> = mapOf(
        "krysztal" to R.raw.krysztal,
        "poranek" to R.raw.poranek,
        "puls" to R.raw.puls,
        "echo" to R.raw.echo,
        "iskra" to R.raw.iskra
    )
    private val SOUND_NAMES = mapOf(
        "krysztal" to "Kryształ", "poranek" to "Poranek", "puls" to "Puls", "echo" to "Echo", "iskra" to "Iskra"
    )

    data class Item(
        val key: String,
        val id: String,
        val title: String,
        val body: String,
        val atMs: Long,
        val sound: String,
        val ring: Boolean = true
    ) {
        fun toJson(): JSONObject = JSONObject()
            .put("key", key).put("id", id).put("title", title)
            .put("body", body).put("atMs", atMs).put("sound", sound).put("ring", ring)

        companion object {
            fun fromJson(o: JSONObject) = Item(
                o.optString("key"), o.optString("id"), o.optString("title"),
                o.optString("body"), o.optLong("atMs"), o.optString("sound", "krysztal"),
                o.optBoolean("ring", true)
            )
        }
    }

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun snoozeMinutes(ctx: Context): Int = prefs(ctx).getInt("snooze", 5)

    fun soundUri(ctx: Context, sound: String): Uri {
        val res = SOUNDS[sound] ?: R.raw.krysztal
        return Uri.parse("android.resource://${ctx.packageName}/$res")
    }

    fun channelId(sound: String) = CHANNEL_PREFIX + (if (SOUNDS.containsKey(sound)) sound else "krysztal")

    /** Zmiana języka: te same kanały, nowe nazwy (dźwięk i ważność zostają). */
    fun renameChannels(ctx: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        nm.getNotificationChannel(CHANNEL_SILENT)?.let {
            it.name = Lang.t(ctx, "Ciche przypomnienia", "Silent reminders")
            it.description = Lang.t(ctx, "Przypomnienia Ferrnote bez dzwonka", "Ferrnote reminders without a ringtone")
            nm.createNotificationChannel(it)
        }
        for (s in SOUNDS.keys) nm.getNotificationChannel(channelId(s))?.let {
            it.name = Lang.t(ctx, "Dzwonek: ${SOUND_NAMES[s]}", "Ringtone: ${SOUND_NAMES[s]}")
            it.description = Lang.t(ctx, "Przypomnienia Ferrnote z dźwiękiem ${SOUND_NAMES[s]}", "Ferrnote reminders with the ${SOUND_NAMES[s]} sound")
            nm.createNotificationChannel(it)
        }
    }

    fun ensureChannels(ctx: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        val attrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        if (nm.getNotificationChannel(CHANNEL_SILENT) == null) {
            val ch = NotificationChannel(CHANNEL_SILENT, Lang.t(ctx, "Ciche przypomnienia", "Silent reminders"), NotificationManager.IMPORTANCE_DEFAULT)
            ch.description = Lang.t(ctx, "Przypomnienia Ferrnote bez dzwonka", "Ferrnote reminders without a ringtone")
            ch.setSound(null, null)
            ch.enableVibration(false)
            nm.createNotificationChannel(ch)
        }
        for (s in SOUNDS.keys) {
            val id = channelId(s)
            if (nm.getNotificationChannel(id) != null) continue
            val ch = NotificationChannel(id, Lang.t(ctx, "Dzwonek: ${SOUND_NAMES[s]}", "Ringtone: ${SOUND_NAMES[s]}"), NotificationManager.IMPORTANCE_HIGH)
            ch.description = Lang.t(ctx, "Przypomnienia Ferrnote z dźwiękiem ${SOUND_NAMES[s]}", "Ferrnote reminders with the ${SOUND_NAMES[s]} sound")
            ch.enableVibration(true)
            ch.vibrationPattern = longArrayOf(0, 450, 250, 450)
            ch.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            ch.setSound(soundUri(ctx, s), attrs)
            nm.createNotificationChannel(ch)
        }
    }

    private fun fireIntent(ctx: Context, item: Item): Intent =
        Intent(ctx, AlarmReceiver::class.java)
            .setAction(ACTION_FIRE)
            .setData(Uri.parse("ferrnote://alarm/" + Uri.encode(item.key)))
            .putExtra("key", item.key)
            .putExtra("id", item.id)
            .putExtra("title", item.title)
            .putExtra("body", item.body)
            .putExtra("sound", item.sound)
            .putExtra("ring", item.ring)

    private fun flags(extra: Int) = extra or PendingIntent.FLAG_IMMUTABLE

    private fun setOne(ctx: Context, am: AlarmManager, item: Item) {
        val pi = PendingIntent.getBroadcast(ctx, item.key.hashCode(), fireIntent(ctx, item), flags(PendingIntent.FLAG_UPDATE_CURRENT))
        val canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
        try {
            if (canExact) {
                val show = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)
                val showPi = PendingIntent.getActivity(ctx, 0, show ?: Intent(), flags(PendingIntent.FLAG_UPDATE_CURRENT))
                am.setAlarmClock(AlarmManager.AlarmClockInfo(item.atMs, showPi), pi)
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, item.atMs, pi)
            }
        } catch (e: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, item.atMs, pi)
        }
    }

    private fun cancelOne(ctx: Context, am: AlarmManager, item: Item) {
        val pi = PendingIntent.getBroadcast(ctx, item.key.hashCode(), fireIntent(ctx, item), flags(PendingIntent.FLAG_NO_CREATE))
        if (pi != null) {
            am.cancel(pi)
            pi.cancel()
        }
    }

    private fun load(ctx: Context): List<Item> {
        val arr = JSONArray(prefs(ctx).getString("items", "[]") ?: "[]")
        return (0 until arr.length()).map { Item.fromJson(arr.getJSONObject(it)) }
    }

    /** Zastępuje wszystkie zaplanowane dzwonki nową listą. */
    fun schedule(ctx: Context, items: List<Item>, snooze: Int) {
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return
        ensureChannels(ctx)
        val newKeys = items.map { it.key }.toSet()
        for (old in load(ctx)) {
            if (!newKeys.contains(old.key)) cancelOne(ctx, am, old)
        }
        val now = System.currentTimeMillis()
        val arr = JSONArray()
        for (item in items) {
            if (item.atMs <= now) continue
            setOne(ctx, am, item)
            arr.put(item.toJson())
        }
        prefs(ctx).edit().putString("items", arr.toString()).putInt("snooze", snooze).apply()
    }

    /** Po restarcie telefonu system zapomina budziki – ustawiamy je ponownie. */
    fun restore(ctx: Context) {
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return
        ensureChannels(ctx)
        val now = System.currentTimeMillis()
        for (item in load(ctx)) {
            if (item.atMs > now) setOne(ctx, am, item)
        }
        val snz = prefs(ctx).getString("snoozes", "[]") ?: "[]"
        val arr = JSONArray(snz)
        for (i in 0 until arr.length()) {
            val item = Item.fromJson(arr.getJSONObject(i))
            if (item.atMs > now) setOne(ctx, am, item)
        }
    }

    fun snooze(ctx: Context, intent: Intent) {
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return
        val mins = snoozeMinutes(ctx)
        val id = intent.getStringExtra("id") ?: ""
        val at = System.currentTimeMillis() + mins * 60_000L
        val item = Item(
            "snooze:$id:$at", id,
            intent.getStringExtra("title") ?: "Ferrnote",
            intent.getStringExtra("body") ?: "",
            at,
            intent.getStringExtra("sound") ?: "krysztal",
            intent.getBooleanExtra("ring", true)
        )
        setOne(ctx, am, item)
        val p = prefs(ctx)
        val arr = JSONArray(p.getString("snoozes", "[]") ?: "[]")
        val keep = JSONArray()
        val now = System.currentTimeMillis()
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            if (o.optLong("atMs") > now) keep.put(o)
        }
        keep.put(item.toJson())
        p.edit().putString("snoozes", keep.toString()).apply()
    }

    fun canNotify(ctx: Context): Boolean =
        Build.VERSION.SDK_INT < 33 ||
            ContextCompat.checkSelfPermission(ctx, android.Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    @SuppressLint("MissingPermission")
    fun show(ctx: Context, intent: Intent) {
        if (!canNotify(ctx)) return
        ensureChannels(ctx)
        val key = intent.getStringExtra("key") ?: return
        val title = intent.getStringExtra("title") ?: "Ferrnote"
        val body = intent.getStringExtra("body") ?: ""
        val sound = intent.getStringExtra("sound") ?: "krysztal"
        val ring = intent.getBooleanExtra("ring", true)
        val notifId = key.hashCode()

        val launch = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        } ?: Intent()
        val contentPi = PendingIntent.getActivity(ctx, notifId, launch, flags(PendingIntent.FLAG_UPDATE_CURRENT))

        fun action(act: String, code: Int): PendingIntent {
            val i = Intent(ctx, ActionReceiver::class.java)
                .setAction(act)
                .setData(Uri.parse("ferrnote://$act/" + Uri.encode(key)))
                .putExtras(intent)
            return PendingIntent.getBroadcast(ctx, code, i, flags(PendingIntent.FLAG_UPDATE_CURRENT))
        }
        val snoozePi = action(ACTION_SNOOZE, notifId + 1)
        val dismissPi = action(ACTION_DISMISS, notifId + 2)

        if (!ring) {
            // ciche przypomnienie: zwykłe powiadomienie, bez dzwonka i pełnego ekranu
            val quiet = NotificationCompat.Builder(ctx, CHANNEL_SILENT)
                .setSmallIcon(R.drawable.ic_ferrnote_bell)
                .setColor(0xFF8B3DFF.toInt())
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setContentIntent(contentPi)
                .setAutoCancel(true)
                .addAction(0, Lang.t(ctx, "Odłóż ${snoozeMinutes(ctx)} min", "Snooze ${snoozeMinutes(ctx)} min"), snoozePi)
                .build()
            ctx.getSystemService(NotificationManager::class.java)?.notify(notifId, quiet)
            return
        }
        val b = NotificationCompat.Builder(ctx, channelId(sound))
            .setSmallIcon(R.drawable.ic_ferrnote_bell)
            .setColor(0xFFE11D48.toInt())
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(contentPi)
            .setFullScreenIntent(contentPi, true)
            .setDeleteIntent(dismissPi)
            .setAutoCancel(true)
            .setOngoing(true)
            .setTimeoutAfter(10 * 60_000L)
            .addAction(0, Lang.t(ctx, "Odłóż ${snoozeMinutes(ctx)} min", "Snooze ${snoozeMinutes(ctx)} min"), snoozePi)
            .addAction(0, Lang.t(ctx, "Wyłącz", "Turn off"), dismissPi)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            b.setSound(soundUri(ctx, sound), android.media.AudioManager.STREAM_ALARM)
            b.setVibrate(longArrayOf(0, 450, 250, 450))
        }
        val n = b.build()
        // dźwięk powtarza się, dopóki użytkownik nie zareaguje
        n.flags = n.flags or Notification.FLAG_INSISTENT
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        nm.notify(notifId, n)
    }

    fun cancelNotification(ctx: Context, intent: Intent) {
        val key = intent.getStringExtra("key") ?: return
        ctx.getSystemService(NotificationManager::class.java)?.cancel(key.hashCode())
    }
}
