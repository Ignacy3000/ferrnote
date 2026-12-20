package pl.ferrnote.nativebridge

import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * „Ważne dni” (np. urodziny): w dniu wydarzenia, po każdym włączeniu ekranu, wyskakuje
 * ciche powiadomienie, które samo znika. Trwa to, dopóki dzień nie zostanie odhaczony w aplikacji.
 * Android nie budzi aplikacji przy odblokowaniu, dlatego tego dnia działa krótka usługa
 * pierwszoplanowa, która nasłuchuje włączenia ekranu.
 */
object Days {
    private const val PREFS = "ferrnote_days"
    const val CH_POP = "ferrnote_day_pop"
    const val CH_SERVICE = "ferrnote_day_service2"
    const val ACTION_DAY = "pl.ferrnote.DAY"
    const val SERVICE_NOTIF_ID = 0x4E0D
    const val POP_NOTIF_ID = 0x4E0E

    data class Day(val date: String, val startMs: Long, val id: String, val title: String, val body: String) {
        fun json(): JSONObject = JSONObject().put("date", date).put("startMs", startMs).put("id", id).put("title", title).put("body", body)

        companion object {
            fun from(o: JSONObject) = Day(o.optString("date"), o.optLong("startMs"), o.optString("id"), o.optString("title"), o.optString("body"))
        }
    }

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun today(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    fun load(ctx: Context): List<Day> {
        val arr = JSONArray(prefs(ctx).getString("days", "[]") ?: "[]")
        return (0 until arr.length()).map { Day.from(arr.getJSONObject(it)) }
    }

    fun forToday(ctx: Context): List<Day> {
        val t = today()
        return load(ctx).filter { it.date == t }
    }

    fun renameChannels(ctx: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        nm.getNotificationChannel(CH_POP)?.let { it.name = Lang.t(ctx, "Ważne dni", "Important days"); nm.createNotificationChannel(it) }
        nm.getNotificationChannel(CH_SERVICE)?.let { it.name = Lang.t(ctx, "Ważny dzień", "Important day"); nm.createNotificationChannel(it) }
    }

    fun ensureChannels(ctx: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        if (nm.getNotificationChannel(CH_POP) == null) {
            // wysoka ważność = wyskakuje na górze ekranu, ale bez dźwięku
            val ch = NotificationChannel(CH_POP, Lang.t(ctx, "Ważne dni", "Important days"), NotificationManager.IMPORTANCE_HIGH)
            ch.description = Lang.t(ctx, "Ciche przypomnienie przy każdym włączeniu ekranu w ważny dzień", "A silent reminder every time the screen turns on, on an important day")
            ch.setSound(null, null)
            ch.enableVibration(false)
            nm.createNotificationChannel(ch)
        }
        if (nm.getNotificationChannel(CH_SERVICE) == null) {
            // stary kanał bez licznika na ikonie
            nm.deleteNotificationChannel("ferrnote_day_service")
            val ch = NotificationChannel(CH_SERVICE, Lang.t(ctx, "Ważny dzień", "Important day"), NotificationManager.IMPORTANCE_LOW)
            ch.description = Lang.t(ctx, "Przypomina o ważnym dniu i pokazuje licznik na ikonie Ferrnote", "Reminds you of an important day and shows a count on the Ferrnote icon")
            ch.setSound(null, null)
            ch.enableVibration(false)
            ch.setShowBadge(true)
            nm.createNotificationChannel(ch)
        }
    }

    private fun startIntent(ctx: Context, d: Day) =
        Intent(ctx, DayReceiver::class.java)
            .setAction(ACTION_DAY)
            .setData(Uri.parse("ferrnote://day/" + Uri.encode(d.date)))

    /** Zapisuje listę i ustawia budzik na początek każdego ważnego dnia. */
    fun schedule(ctx: Context, days: List<Day>) {
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return
        for (old in load(ctx)) {
            val pi = PendingIntent.getBroadcast(ctx, ("day" + old.date).hashCode(), startIntent(ctx, old), PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)
            if (pi != null) { am.cancel(pi); pi.cancel() }
        }
        val arr = JSONArray()
        days.forEach { arr.put(it.json()) }
        prefs(ctx).edit().putString("days", arr.toString()).apply()
        val now = System.currentTimeMillis()
        for (d in days.distinctBy { it.date }) {
            if (d.startMs <= now) continue
            setAlarm(ctx, am, d)
        }
    }

    private fun setAlarm(ctx: Context, am: AlarmManager, d: Day) {
        val pi = PendingIntent.getBroadcast(ctx, ("day" + d.date).hashCode(), startIntent(ctx, d), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, d.startMs, pi)
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, d.startMs, pi)
            }
        } catch (e: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, d.startMs, pi)
        }
    }

    fun restore(ctx: Context) {
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return
        val now = System.currentTimeMillis()
        load(ctx).distinctBy { it.date }.filter { it.startMs > now }.forEach { setAlarm(ctx, am, it) }
        sync(ctx)
    }

    /** Uruchamia lub zatrzymuje usługę zależnie od tego, czy dziś jest coś do odhaczenia. */
    fun sync(ctx: Context) {
        val todays = forToday(ctx)
        val svc = Intent(ctx, DayService::class.java)
        if (todays.isEmpty()) {
            ctx.stopService(svc)
            ctx.getSystemService(NotificationManager::class.java)?.cancel(POP_NOTIF_ID)
            return
        }
        try {
            ContextCompat.startForegroundService(ctx, svc)
        } catch (e: Exception) {
            // system nie pozwolił wystartować z tła – pokaż chociaż jedno powiadomienie
            pop(ctx)
        }
    }

    private fun openApp(ctx: Context): PendingIntent {
        val launch = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        } ?: Intent()
        return PendingIntent.getActivity(ctx, 0x4E0F, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun summary(ctx: Context, todays: List<Day>): Pair<String, String> {
        return if (todays.size == 1) {
            Pair(Lang.t(ctx, "Dziś: ", "Today: ") + todays[0].title, todays[0].body)
        } else {
            Pair(Lang.t(ctx, "Dziś ważne dni: ", "Important days today: ") + todays.size, todays.joinToString(" · ") { it.title })
        }
    }

    /** Ciche, wyskakujące powiadomienie, które samo znika po kilku sekundach. */
    @SuppressLint("MissingPermission")
    fun pop(ctx: Context) {
        val todays = forToday(ctx)
        if (todays.isEmpty() || !Alarms.canNotify(ctx)) return
        ensureChannels(ctx)
        val (title, body) = summary(ctx, todays)
        val n = NotificationCompat.Builder(ctx, CH_POP)
            .setSmallIcon(R.drawable.ic_ferrnote_bell)
            .setColor(0xFFE11D48.toInt())
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(openApp(ctx))
            .setAutoCancel(true)
            .setOnlyAlertOnce(false)
            .setTimeoutAfter(9000)
            .build()
        ctx.getSystemService(NotificationManager::class.java)?.notify(POP_NOTIF_ID, n)
    }

    fun serviceNotification(ctx: Context): Notification {
        ensureChannels(ctx)
        val todays = forToday(ctx)
        val (title, _) = summary(ctx, todays)
        return NotificationCompat.Builder(ctx, CH_SERVICE)
            .setNumber(todays.size)
            .setBadgeIconType(NotificationCompat.BADGE_ICON_SMALL)
            .setSmallIcon(R.drawable.ic_ferrnote_bell)
            .setColor(0xFF8B3DFF.toInt())
            .setContentTitle(title)
            .setContentText(Lang.t(ctx, "Otwórz Ferrnote i odhacz, żeby przestało przypominać", "Open Ferrnote and tick it off to stop the reminders"))
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(openApp(ctx))
            .setOngoing(true)
            .setSilent(true)
            .build()
    }
}

/** Budzik na początek ważnego dnia. */
class DayReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Days.sync(context)
    }
}

/** Działa tylko w ważny dzień: po każdym włączeniu ekranu pokazuje przypomnienie. */
class DayService : Service() {
    private var lastPop = 0L
    private val screen = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            val now = System.currentTimeMillis()
            if (now - lastPop < 4000) return
            if (Days.forToday(context).isEmpty()) {
                stopSelf()
                return
            }
            lastPop = now
            Days.pop(context)
        }
    }
    private var registered = false
    private val handler = android.os.Handler(android.os.Looper.getMainLooper())

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val n = Days.serviceNotification(this)
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(Days.SERVICE_NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(Days.SERVICE_NOTIF_ID, n)
        }
        if (Days.forToday(this).isEmpty()) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (!registered) {
            val f = IntentFilter().apply {
                addAction(Intent.ACTION_USER_PRESENT)
                addAction(Intent.ACTION_SCREEN_ON)
            }
            if (Build.VERSION.SDK_INT >= 33) {
                registerReceiver(screen, f, Context.RECEIVER_NOT_EXPORTED)
            } else {
                registerReceiver(screen, f)
            }
            registered = true
            Days.pop(this)
            lastPop = System.currentTimeMillis()
        }
        // o północy sprawdź, czy dalej jest po co działać
        handler.removeCallbacksAndMessages(null)
        val cal = java.util.Calendar.getInstance().apply {
            add(java.util.Calendar.DAY_OF_YEAR, 1)
            set(java.util.Calendar.HOUR_OF_DAY, 0); set(java.util.Calendar.MINUTE, 0); set(java.util.Calendar.SECOND, 10)
        }
        handler.postDelayed({ Days.sync(this); if (Days.forToday(this).isEmpty()) stopSelf() }, cal.timeInMillis - System.currentTimeMillis())
        return START_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        if (registered) {
            try { unregisterReceiver(screen) } catch (e: Exception) {}
            registered = false
        }
        super.onDestroy()
    }
}
