package pl.ferrnote.nativebridge

import android.content.Context

/** Język powiadomień (z ustawień Ferrnote): "pl" albo "en". */
object Lang {
    private const val PREFS = "ferrnote_lang"
    fun set(ctx: Context, lang: String) {
        val l = if (lang == "en") "en" else "pl"
        val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        if (p.getString("lang", "pl") != l) {
            p.edit().putString("lang", l).apply()
            Alarms.renameChannels(ctx)
            Days.renameChannels(ctx)
        }
    }
    fun en(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("lang", "pl") == "en"
    fun t(ctx: Context, pl: String, en: String) = if (en(ctx)) en else pl
}
