package com.leavingcheck.app.data

import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import com.leavingcheck.app.i18n.AppStrings
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class BackupFileManager(private val context: Context) {

    private val backupsCacheDir: File
        get() = File(context.cacheDir, BACKUPS_DIR_NAME)

    suspend fun writeBackupToUri(
        uri: Uri,
        jsonText: String,
        strings: AppStrings
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val stream = context.contentResolver.openOutputStream(uri, "wt")
                ?: context.contentResolver.openOutputStream(uri)
                ?: throw IllegalStateException(strings["backup.err_write_failed"])
            stream.use { output ->
                output.write(jsonText.toByteArray(Charsets.UTF_8))
                output.flush()
            }
        }.fold(
            onSuccess = { Result.success(Unit) },
            onFailure = { Result.failure(IllegalStateException(strings["backup.err_write_failed"], it)) }
        )
    }

    suspend fun createShareBackupIntent(
        jsonText: String,
        strings: AppStrings
    ): Result<Intent> = withContext(Dispatchers.IO) {
        runCatching {
            val dir = backupsCacheDir
            if (!dir.exists() && !dir.mkdirs()) {
                throw IllegalStateException(strings["backup.err_share_failed"])
            }
            dir.listFiles()?.forEach { oldFile ->
                runCatching { oldFile.delete() }
            }

            val fileName = defaultBackupFileName()
            val targetFile = File(dir, fileName)
            targetFile.writeText(jsonText, Charsets.UTF_8)

            val contentUri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                targetFile
            )

            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = "application/json"
                putExtra(Intent.EXTRA_STREAM, contentUri)
                putExtra(Intent.EXTRA_SUBJECT, fileName)
                clipData = ClipData.newRawUri(fileName, contentUri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }

            Intent.createChooser(sendIntent, strings["backup.share_chooser_title"]).apply {
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
        }.fold(
            onSuccess = { Result.success(it) },
            onFailure = { Result.failure(IllegalStateException(strings["backup.err_share_failed"], it)) }
        )
    }

    suspend fun readBackupFromUri(
        uri: Uri,
        strings: AppStrings
    ): Result<LeavingCheckBackup> = withContext(Dispatchers.IO) {
        val rawText = runCatching {
            val stream = context.contentResolver.openInputStream(uri)
                ?: return@withContext Result.failure(IllegalStateException(strings["backup.err_read_failed"]))

            stream.use { input ->
                val out = ByteArrayOutputStream()
                val buffer = ByteArray(8 * 1024)
                var totalRead = 0
                while (true) {
                    val read = input.read(buffer)
                    if (read == -1) break
                    totalRead += read
                    if (totalRead > MAX_BACKUP_BYTES) {
                        return@withContext Result.failure(
                            IllegalArgumentException(strings["backup.err_too_large"])
                        )
                    }
                    out.write(buffer, 0, read)
                }
                out.toString(Charsets.UTF_8.name())
            }
        }.getOrElse {
            return@withContext Result.failure(IllegalStateException(strings["backup.err_read_failed"], it))
        }

        BackupCodec.decodeAndValidate(rawText, strings)
    }

    fun cleanupTempBackupFiles() {
        runCatching {
            backupsCacheDir.listFiles()?.forEach { file ->
                runCatching { file.delete() }
            }
        }
    }

    companion object {
        private const val BACKUPS_DIR_NAME = "backups"

        fun defaultBackupFileName(nowMillis: Long = System.currentTimeMillis()): String {
            val stamp = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(nowMillis))
            return "leavingcheck-backup-$stamp.json"
        }
    }
}
