package pl.ferrnote.nativebridge

import android.app.Activity
import android.app.AlarmManager
import android.app.NotificationManager
import android.content.Intent
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import androidx.core.content.FileProvider
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.File

@InvokeArg
class AlarmArg {
    var key: String = ""
    var id: String = ""
    var title: String = ""
    var body: String = ""
    var atMs: Long = 0
    var sound: String = "krysztal"
    var ring: Boolean = true
}

@InvokeArg
class DayArg {
    var date: String = ""
    var startMs: Long = 0
    var id: String = ""
    var title: String = ""
    var body: String = ""
}

@InvokeArg
class ScheduleArgs {
    var alarms: Array<AlarmArg> = arrayOf()
    var days: Array<DayArg> = arrayOf()
    var snoozeMinutes: Int = 5
    var lang: String = "pl"
}

@InvokeArg
class SoundArgs {
    var sound: String = "krysztal"
}

@InvokeArg
class PathArgs {
    var path: String = ""
}

@InvokeArg
class PermArgs {
    var force: Boolean = false
}

@TauriPlugin
class FerrnotePlugin(private val activity: Activity) : Plugin(activity) {
    private var player: MediaPlayer? = null
    private val handler = Handler(Looper.getMainLooper())

    @Command
    fun schedule(invoke: Invoke) {
        val args = invoke.parseArgs(ScheduleArgs::class.java)
        Lang.set(activity.applicationContext, args.lang)
        val items = args.alarms.map { Alarms.Item(it.key, it.id, it.title, it.body, it.atMs, it.sound, it.ring) }
        Alarms.schedule(activity.applicationContext, items, args.snoozeMinutes)
        val ctx = activity.applicationContext
        Days.schedule(ctx, args.days.map { Days.Day(it.date, it.startMs, it.id, it.title, it.body) })
        Days.sync(ctx)
        val r = JSObject()
        r.put("count", items.size)
        invoke.resolve(r)
    }

    @Command
    fun askPermissions(invoke: Invoke) {
        val args = try { invoke.parseArgs(PermArgs::class.java) } catch (e: Exception) { PermArgs() }
        val prefs = activity.getSharedPreferences("ferrnote_perm", 0)
        val askedBefore = prefs.getBoolean("asked", false)
        val ask = args.force || !askedBefore

        if (Build.VERSION.SDK_INT >= 33 && !Alarms.canNotify(activity)) {
            activity.requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 7001)
        }
        if (ask) {
            val am = activity.getSystemService(AlarmManager::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && am != null && !am.canScheduleExactAlarms()) {
                tryOpen(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${activity.packageName}")))
            } else if (Build.VERSION.SDK_INT >= 34) {
                val nm = activity.getSystemService(NotificationManager::class.java)
                if (nm != null && !nm.canUseFullScreenIntent()) {
                    tryOpen(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:${activity.packageName}")))
                }
            }
            prefs.edit().putBoolean("asked", true).apply()
        }
        Alarms.ensureChannels(activity.applicationContext)
        Days.ensureChannels(activity.applicationContext)
        invoke.resolve()
    }

    private fun tryOpen(i: Intent) {
        try {
            activity.startActivity(i)
        } catch (e: Exception) {
            // starsze systemy nie mają tego ekranu
        }
    }

    @Command
    fun previewSound(invoke: Invoke) {
        val args = invoke.parseArgs(SoundArgs::class.java)
        stopPlayer()
        val res = Alarms.SOUNDS[args.sound] ?: R.raw.krysztal
        player = MediaPlayer.create(activity, res)?.also { it.start() }
        handler.postDelayed({ stopPlayer() }, 6000)
        invoke.resolve()
    }

    @Command
    fun stopSound(invoke: Invoke) {
        stopPlayer()
        invoke.resolve()
    }

    private fun stopPlayer() {
        handler.removeCallbacksAndMessages(null)
        player?.let {
            try { it.stop() } catch (e: Exception) {}
            it.release()
        }
        player = null
    }

    @Command
    fun testAlarm(invoke: Invoke) {
        val args = invoke.parseArgs(SoundArgs::class.java)
        val i = Intent(activity, AlarmReceiver::class.java)
            .setAction(Alarms.ACTION_FIRE)
            .putExtra("key", "test:" + System.currentTimeMillis())
            .putExtra("id", "__test__")
            .putExtra("title", "Test dzwonka")
            .putExtra("body", "Tak będzie wyglądać Twoje przypomnienie.")
            .putExtra("sound", args.sound)
            .putExtra("ring", true)
        Alarms.show(activity.applicationContext, i)
        invoke.resolve()
    }

    @Command
    fun installApk(invoke: Invoke) {
        val args = invoke.parseArgs(PathArgs::class.java)
        val r = JSObject()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.packageManager.canRequestPackageInstalls()) {
            tryOpen(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${activity.packageName}")))
            r.put("needsPermission", true)
            invoke.resolve(r)
            return
        }
        try {
            val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.ferrnote.files", File(args.path))
            val i = Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            activity.startActivity(i)
            r.put("needsPermission", false)
            invoke.resolve(r)
        } catch (e: Exception) {
            invoke.reject("Nie udało się otworzyć instalatora: ${e.message}")
        }
    }
}
