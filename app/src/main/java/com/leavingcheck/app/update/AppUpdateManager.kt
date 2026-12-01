package com.leavingcheck.app.update

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

data class ReleaseUpdateInfo(
    val versionName: String,
    val tagName: String,
    val releaseName: String,
    val releaseNotes: String,
    val apkFileName: String,
    val apkDownloadUrl: String,
    val apkSizeBytes: Long,
    val htmlUrl: String
)

sealed interface AppUpdateStatus {
    data object Idle : AppUpdateStatus
    data object Checking : AppUpdateStatus
    data class UpToDate(val currentVersion: String) : AppUpdateStatus
    data class UpdateAvailable(val release: ReleaseUpdateInfo) : AppUpdateStatus
    data class Downloading(
        val release: ReleaseUpdateInfo,
        val downloadedBytes: Long,
        val totalBytes: Long,
        val progressPercent: Int?
    ) : AppUpdateStatus

    data class ReadyToInstall(
        val release: ReleaseUpdateInfo,
        val apkFilePath: String,
        val needsInstallPermission: Boolean = false
    ) : AppUpdateStatus

    data class Error(
        val message: String,
        val fallbackRelease: ReleaseUpdateInfo? = null
    ) : AppUpdateStatus
}

sealed interface UpdateCheckResult {
    data class Available(val release: ReleaseUpdateInfo) : UpdateCheckResult
    data object UpToDate : UpdateCheckResult
    data class Failure(val message: String) : UpdateCheckResult
}

@Serializable
private data class GitHubReleaseDto(
    @SerialName("tag_name") val tagName: String = "",
    val name: String? = null,
    val body: String? = null,
    @SerialName("html_url") val htmlUrl: String? = null,
    val draft: Boolean = false,
    val prerelease: Boolean = false,
    val assets: List<GitHubAssetDto> = emptyList()
)

@Serializable
private data class GitHubAssetDto(
    val name: String = "",
    @SerialName("browser_download_url") val browserDownloadUrl: String = "",
    val size: Long = 0L
)

object SemVerComparator {

    fun normalize(raw: String): String {
        return raw.trim().removePrefix("v").removePrefix("V")
    }

    fun isNewerVersion(candidate: String, current: String): Boolean {
        return compare(candidate, current) > 0
    }

    fun compare(a: String, b: String): Int {
        val partsA = extractNumericParts(a)
        val partsB = extractNumericParts(b)
        val maxLen = maxOf(partsA.size, partsB.size)
        for (i in 0 until maxLen) {
            val valA = partsA.getOrElse(i) { 0 }
            val valB = partsB.getOrElse(i) { 0 }
            if (valA != valB) return valA.compareTo(valB)
        }
        return 0
    }

    private fun extractNumericParts(raw: String): List<Int> {
        val core = normalize(raw).substringBefore("-").substringBefore("+")
        return core.split(".").map { segment ->
            segment.takeWhile { it.isDigit() }.toIntOrNull() ?: 0
        }
    }
}

class AppUpdateManager(private val context: Context) {

    private val json = Json { ignoreUnknownKeys = true }

    private val updatesDir: File
        get() = File(context.cacheDir, UPDATES_SUBDIR)

    /**
     * Löscht nicht mehr benötigte, bereits installierte, unvollständige oder über 24 Std. alte
     * Update-APKs automatisch aus dem App-Cache, damit LeavingCheck dauerhaft klein bleibt.
     */
    suspend fun cleanupUnusedApks(
        installedVersionName: String,
        maxUnusedAgeMillis: Long = MAX_UNUSED_APK_AGE_MS
    ): Int = withContext(Dispatchers.IO) {
        val dir = updatesDir
        if (!dir.exists() || !dir.isDirectory) return@withContext 0

        val now = System.currentTimeMillis()
        var deletedCount = 0

        dir.listFiles()?.forEach { file ->
            val shouldDelete = when {
                !file.isFile -> false
                file.name.endsWith(".part", ignoreCase = true) -> true
                !file.name.endsWith(".apk", ignoreCase = true) -> true
                else -> {
                    val fileVersion = extractVersionFromApkFileName(file.name)
                    val isInstalledOrOlder = fileVersion != null &&
                        SemVerComparator.compare(fileVersion, installedVersionName) <= 0
                    val isExpired = (now - file.lastModified()) >= maxUnusedAgeMillis
                    isInstalledOrOlder || isExpired
                }
            }

            if (shouldDelete && runCatching { file.delete() }.getOrDefault(false)) {
                deletedCount += 1
            }
        }

        if (dir.listFiles().isNullOrEmpty()) {
            runCatching { dir.delete() }
        }
        deletedCount
    }

    /**
     * Entfernt sämtliche zwischengespeicherten APKs (z. B. vor neuem Download, bei Abbruch oder
     * beim Wegklicken eines Updates).
     */
    suspend fun clearAllCachedApks(): Int = withContext(Dispatchers.IO) {
        val dir = updatesDir
        if (!dir.exists() || !dir.isDirectory) return@withContext 0

        var deletedCount = 0
        dir.listFiles()?.forEach { file ->
            if (file.isFile && runCatching { file.delete() }.getOrDefault(false)) {
                deletedCount += 1
            }
        }
        if (dir.listFiles().isNullOrEmpty()) {
            runCatching { dir.delete() }
        }
        deletedCount
    }

    fun findValidCachedApk(versionName: String): File? {
        val candidate = buildSafeApkFile(versionName)
        if (!candidate.isFile || candidate.length() < 1024L) return null
        val ageMs = System.currentTimeMillis() - candidate.lastModified()
        if (ageMs >= MAX_UNUSED_APK_AGE_MS) {
            runCatching { candidate.delete() }
            return null
        }
        return if (hasZipMagicHeader(candidate)) candidate else null
    }

    suspend fun checkLatestRelease(installedVersionName: String): UpdateCheckResult =
        withContext(Dispatchers.IO) {
            var connection: HttpURLConnection? = null
            try {
                connection = openAllowedHttpsConnection(
                    rawUrl = GITHUB_LATEST_RELEASE_API,
                    userAgent = "LeavingCheck-Android/${SemVerComparator.normalize(installedVersionName)}",
                    acceptHeader = "application/vnd.github+json"
                )

                when (val code = connection.responseCode) {
                    HttpURLConnection.HTTP_OK -> {
                        val bodyText = connection.inputStream.bufferedReader().use { it.readText() }
                        val dto = json.decodeFromString<GitHubReleaseDto>(bodyText)
                        if (dto.draft || dto.tagName.isBlank()) {
                            return@withContext UpdateCheckResult.UpToDate
                        }

                        val normalizedRemote = SemVerComparator.normalize(dto.tagName)
                        if (!SemVerComparator.isNewerVersion(normalizedRemote, installedVersionName)) {
                            return@withContext UpdateCheckResult.UpToDate
                        }

                        val apkAsset = dto.assets.firstOrNull { asset ->
                            asset.name.startsWith("leavingCheck_", ignoreCase = true) &&
                                asset.name.endsWith(".apk", ignoreCase = true)
                        } ?: dto.assets.firstOrNull { asset ->
                            asset.name.endsWith(".apk", ignoreCase = true)
                        } ?: return@withContext UpdateCheckResult.Failure(
                            "Neues Release v$normalizedRemote gefunden, aber noch keine APK-Datei angehängt."
                        )

                        if (!isAllowedGitHubUrl(apkAsset.browserDownloadUrl)) {
                            return@withContext UpdateCheckResult.Failure(
                                "Download-Link des Releases stammt nicht von GitHub und wurde blockiert."
                            )
                        }

                        val safeHtmlUrl = dto.htmlUrl
                            ?.takeIf { isAllowedGitHubUrl(it) }
                            ?: GITHUB_RELEASES_PAGE

                        UpdateCheckResult.Available(
                            ReleaseUpdateInfo(
                                versionName = normalizedRemote,
                                tagName = dto.tagName,
                                releaseName = dto.name?.takeIf { it.isNotBlank() } ?: "LeavingCheck v$normalizedRemote",
                                releaseNotes = summarizeReleaseNotes(dto.body),
                                apkFileName = apkAsset.name,
                                apkDownloadUrl = apkAsset.browserDownloadUrl,
                                apkSizeBytes = apkAsset.size,
                                htmlUrl = safeHtmlUrl
                            )
                        )
                    }

                    HttpURLConnection.HTTP_NOT_FOUND -> UpdateCheckResult.UpToDate
                    HttpURLConnection.HTTP_FORBIDDEN, 429 -> UpdateCheckResult.Failure(
                        "GitHub-Abfragelimit vorübergehend erreicht. Bitte später erneut versuchen."
                    )
                    else -> UpdateCheckResult.Failure(
                        "Update-Prüfung fehlgeschlagen (HTTP $code)."
                    )
                }
            } catch (ce: CancellationException) {
                throw ce
            } catch (_: IOException) {
                UpdateCheckResult.Failure("Keine Internetverbindung – GitHub derzeit nicht erreichbar.")
            } catch (_: Exception) {
                UpdateCheckResult.Failure("Update-Antwort konnte nicht verarbeitet werden.")
            } finally {
                connection?.disconnect()
            }
        }

    suspend fun downloadApk(
        release: ReleaseUpdateInfo,
        installedVersionName: String,
        onProgress: (downloadedBytes: Long, totalBytes: Long, progressPercent: Int?) -> Unit
    ): Result<File> = withContext(Dispatchers.IO) {
        if (!isAllowedGitHubUrl(release.apkDownloadUrl)) {
            return@withContext Result.failure(
                SecurityException("Ungültige Download-Quelle (nur offizielle GitHub-URLs erlaubt).")
            )
        }

        // Vor jedem Download Cache leeren, damit nie mehrere APKs gleichzeitig liegen
        clearAllCachedApks()

        val dir = updatesDir
        if (!dir.exists() && !dir.mkdirs()) {
            return@withContext Result.failure(IOException("Update-Cache konnte nicht erstellt werden."))
        }

        val targetFile = buildSafeApkFile(release.versionName)
        val partFile = File(dir, "${targetFile.name}.part")
        var connection: HttpURLConnection? = null

        try {
            connection = openAllowedHttpsConnection(
                rawUrl = release.apkDownloadUrl,
                userAgent = "LeavingCheck-Android/${SemVerComparator.normalize(installedVersionName)}",
                acceptHeader = "application/octet-stream"
            )

            val responseCode = connection.responseCode
            if (responseCode != HttpURLConnection.HTTP_OK) {
                throw IOException("APK-Download fehlgeschlagen (HTTP $responseCode).")
            }

            val totalBytes = connection.contentLengthLong.takeIf { it > 0L } ?: release.apkSizeBytes
            if (totalBytes > MAX_APK_SIZE_BYTES) {
                throw IOException("APK überschreitet das zulässige Größenlimit.")
            }

            var downloadedBytes = 0L
            var lastReportedPercent = -1
            var lastReportedTime = 0L

            connection.inputStream.use { input ->
                FileOutputStream(partFile).use { output ->
                    val buffer = ByteArray(16 * 1024)
                    while (true) {
                        currentCoroutineContext().ensureActive()
                        val read = input.read(buffer)
                        if (read == -1) break
                        downloadedBytes += read
                        if (downloadedBytes > MAX_APK_SIZE_BYTES) {
                            throw IOException("Download abgebrochen: Datei zu groß.")
                        }
                        output.write(buffer, 0, read)

                        val now = System.currentTimeMillis()
                        val percent = if (totalBytes > 0L) {
                            ((downloadedBytes * 100L) / totalBytes).toInt().coerceIn(0, 100)
                        } else {
                            null
                        }

                        if (percent != lastReportedPercent || now - lastReportedTime >= 150L) {
                            lastReportedPercent = percent ?: -1
                            lastReportedTime = now
                            onProgress(downloadedBytes, totalBytes, percent)
                        }
                    }
                    output.flush()
                }
            }

            if (!hasZipMagicHeader(partFile)) {
                throw IOException("Heruntergeladene Datei ist keine gültige APK.")
            }

            if (targetFile.exists()) {
                targetFile.delete()
            }
            if (!partFile.renameTo(targetFile)) {
                partFile.copyTo(targetFile, overwrite = true)
                partFile.delete()
            }

            onProgress(downloadedBytes, if (totalBytes > 0L) totalBytes else downloadedBytes, 100)
            Result.success(targetFile)
        } catch (ce: CancellationException) {
            runCatching { partFile.delete() }
            runCatching { targetFile.delete() }
            throw ce
        } catch (ex: Exception) {
            runCatching { partFile.delete() }
            runCatching { targetFile.delete() }
            Result.failure(ex)
        } finally {
            connection?.disconnect()
        }
    }

    fun canRequestPackageInstalls(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.packageManager.canRequestPackageInstalls()
        } else {
            true
        }
    }

    fun createUnknownSourcesSettingsIntent(): Intent {
        return Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:${context.packageName}")
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
    }

    fun createInstallApkIntent(apkFilePath: String): Intent? {
        val file = File(apkFilePath)
        val canonicalBase = updatesDir.canonicalPath + File.separator
        val canonicalTarget = runCatching { file.canonicalPath }.getOrNull() ?: return null
        if (!canonicalTarget.startsWith(canonicalBase) || !file.isFile) return null

        val contentUri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            file
        )
        return Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(contentUri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
    }

    private fun openAllowedHttpsConnection(
        rawUrl: String,
        userAgent: String,
        acceptHeader: String
    ): HttpURLConnection {
        var currentUrl = rawUrl
        var redirects = 0

        while (redirects <= MAX_REDIRECTS) {
            if (!isAllowedGitHubUrl(currentUrl)) {
                throw SecurityException("Nicht erlaubte Ziel-URL: $currentUrl")
            }

            val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                instanceFollowRedirects = false
                connectTimeout = TIMEOUT_MS
                readTimeout = TIMEOUT_MS
                setRequestProperty("User-Agent", userAgent)
                setRequestProperty("Accept", acceptHeader)
            }

            val code = conn.responseCode
            if (code in listOf(301, 302, 303, 307, 308)) {
                val location = conn.getHeaderField("Location")
                conn.disconnect()
                if (location.isNullOrBlank()) {
                    throw IOException("Ungültige Weiterleitung ohne Zieladresse.")
                }
                currentUrl = URL(URL(currentUrl), location).toString()
                redirects += 1
                continue
            }

            return conn
        }

        throw IOException("Zu viele Weiterleitungen beim Abrufen des Updates.")
    }

    private fun buildSafeApkFile(versionName: String): File {
        val safeVersion = SemVerComparator.normalize(versionName)
            .replace(Regex("[^0-9A-Za-z._-]"), "_")
            .take(32)
            .ifBlank { "latest" }
        return File(updatesDir, "leavingCheck_${safeVersion}.apk")
    }

    private fun extractVersionFromApkFileName(fileName: String): String? {
        if (!fileName.startsWith("leavingCheck_", ignoreCase = true) ||
            !fileName.endsWith(".apk", ignoreCase = true)
        ) {
            return null
        }
        return fileName
            .substringAfter("_")
            .removeSuffix(".apk")
            .removeSuffix(".APK")
            .takeIf { it.isNotBlank() }
    }

    private fun hasZipMagicHeader(file: File): Boolean {
        if (!file.isFile || file.length() < 4L) return false
        return runCatching {
            file.inputStream().use { input ->
                val header = ByteArray(4)
                val count = input.read(header)
                count == 4 &&
                    header[0] == 0x50.toByte() &&
                    header[1] == 0x4B.toByte() &&
                    header[2] == 0x03.toByte() &&
                    header[3] == 0x04.toByte()
            }
        }.getOrDefault(false)
    }

    private fun summarizeReleaseNotes(rawBody: String?): String {
        if (rawBody.isNullOrBlank()) return "Neue Version auf GitHub verfügbar."
        val cleaned = rawBody
            .lines()
            .map { it.trim().removePrefix("#").removePrefix("*").removePrefix("-").trim() }
            .filter { it.isNotBlank() }
            .take(3)
            .joinToString(" · ")
        return cleaned.take(180).ifBlank { "Neue Version auf GitHub verfügbar." }
    }

    companion object {
        const val GITHUB_RELEASES_PAGE = "https://github.com/raphuchur/LeavingCheck/releases"
        private const val GITHUB_LATEST_RELEASE_API =
            "https://api.github.com/repos/raphuchur/LeavingCheck/releases/latest"
        private const val UPDATES_SUBDIR = "updates"
        private const val TIMEOUT_MS = 12_000
        private const val MAX_REDIRECTS = 5
        private const val MAX_APK_SIZE_BYTES = 150L * 1024L * 1024L
        const val AUTO_CHECK_INTERVAL_MS = 24L * 60L * 60L * 1000L
        const val MAX_UNUSED_APK_AGE_MS = 24L * 60L * 60L * 1000L

        private val ALLOWED_GITHUB_HOSTS = setOf(
            "api.github.com",
            "github.com",
            "objects.githubusercontent.com",
            "release-assets.githubusercontent.com",
            "codeload.github.com"
        )

        fun isAllowedGitHubUrl(rawUrl: String): Boolean {
            return runCatching {
                val url = URL(rawUrl)
                url.protocol.equals("https", ignoreCase = true) &&
                    url.host.lowercase() in ALLOWED_GITHUB_HOSTS
            }.getOrDefault(false)
        }
    }
}
