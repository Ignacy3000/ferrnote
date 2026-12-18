package pl.ferrnote.nativebridge

import androidx.core.content.FileProvider

/** Osobna klasa, żeby nie kolidować z FileProviderem Tauri w manifeście. */
class FerrnoteFileProvider : FileProvider()
