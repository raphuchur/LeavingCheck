import { AndroidProjectFile } from '../types/leavingCheck';

export const ANDROID_BUILD_FILES: AndroidProjectFile[] = [
  {
    path: '.github/workflows/build-apk.yml',
    category: 'APK-CI-Pipeline',
    language: 'yaml',
    summary: 'Automatische Versionierung (1.0.<Run>) und APK-Build als leavingCheck_<Version>.apk',
    content: `name: Build LeavingCheck APK

on:
  push:
    branches: [ main, master ]
    tags: [ 'v*' ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest

    steps:
      - name: Repository auschecken
        uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: Automatische Version berechnen
        id: version
        shell: bash
        run: |
          if [[ "\${GITHUB_REF}" == refs/tags/v* ]]; then
            APP_VERSION="\${GITHUB_REF#refs/tags/v}"
          else
            APP_VERSION="1.0.\${GITHUB_RUN_NUMBER}"
          fi
          APP_VERSION_CODE="\${GITHUB_RUN_NUMBER}"
          echo "version_name=\${APP_VERSION}" >> "\$GITHUB_OUTPUT"
          echo "version_code=\${APP_VERSION_CODE}" >> "\$GITHUB_OUTPUT"
          echo "APK-Version: leavingCheck_\${APP_VERSION}.apk (Code \${APP_VERSION_CODE})"

      - name: JDK 17 einrichten
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Gradle 8.10.2 einrichten
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.10.2'

      - name: Debug-APK kompilieren
        run: >
          gradle assembleDebug --no-daemon --stacktrace
          -PappVersionName="\${{ steps.version.outputs.version_name }}"
          -PappVersionCode="\${{ steps.version.outputs.version_code }}"

      - name: APK-Dateinamen verifizieren
        shell: bash
        run: |
          EXPECTED="app/build/outputs/apk/debug/leavingCheck_\${{ steps.version.outputs.version_name }}.apk"
          if [ ! -f "\$EXPECTED" ]; then
            cp app/build/outputs/apk/debug/*.apk "\$EXPECTED"
          fi
          ls -lh "\$EXPECTED"

      - name: leavingCheck_<Version>.apk als Download-Artefakt hochladen
        uses: actions/upload-artifact@v4
        with:
          name: leavingCheck_\${{ steps.version.outputs.version_name }}
          path: app/build/outputs/apk/debug/leavingCheck_\${{ steps.version.outputs.version_name }}.apk
          retention-days: 30
`,
  },
  {
    path: 'gradle/libs.versions.toml',
    category: 'Gradle & Build',
    language: 'toml',
    summary: 'Zentraler Gradle Version Catalog für AGP, Kotlin 2.0, Compose BOM, DataStore & WorkManager',
    content: `[versions]
agp = "8.7.3"
kotlin = "2.0.21"
coreKtx = "1.15.0"
lifecycleRuntimeKtx = "2.8.7"
activityCompose = "1.9.3"
composeBom = "2024.12.01"
datastore = "1.1.1"
workManager = "2.10.0"
serializationJson = "1.7.3"

[libraries]
androidx-core-ktx = { group = "androidx.core", name = "core-ktx", version.ref = "coreKtx" }
androidx-lifecycle-runtime-ktx = { group = "androidx.lifecycle", name = "lifecycle-runtime-ktx", version.ref = "lifecycleRuntimeKtx" }
androidx-lifecycle-runtime-compose = { group = "androidx.lifecycle", name = "lifecycle-runtime-compose", version.ref = "lifecycleRuntimeKtx" }
androidx-lifecycle-viewmodel-compose = { group = "androidx.lifecycle", name = "lifecycle-viewmodel-compose", version.ref = "lifecycleRuntimeKtx" }
androidx-activity-compose = { group = "androidx.activity", name = "activity-compose", version.ref = "activityCompose" }
androidx-compose-bom = { group = "androidx.compose", name = "compose-bom", version.ref = "composeBom" }
androidx-ui = { group = "androidx.compose.ui", name = "ui" }
androidx-ui-graphics = { group = "androidx.compose.ui", name = "ui-graphics" }
androidx-ui-tooling = { group = "androidx.compose.ui", name = "ui-tooling" }
androidx-ui-tooling-preview = { group = "androidx.compose.ui", name = "ui-tooling-preview" }
androidx-material3 = { group = "androidx.compose.material3", name = "material3" }
androidx-material-icons-extended = { group = "androidx.compose.material", name = "material-icons-extended" }
androidx-datastore-preferences = { group = "androidx.datastore", name = "datastore-preferences", version.ref = "datastore" }
androidx-work-runtime-ktx = { group = "androidx.work", name = "work-runtime-ktx", version.ref = "workManager" }
kotlinx-serialization-json = { group = "org.jetbrains.kotlinx", name = "kotlinx-serialization-json", version.ref = "serializationJson" }

[plugins]
android-application = { id = "com.android.application", version.ref = "agp" }
kotlin-android = { id = "org.jetbrains.kotlin.android", version.ref = "kotlin" }
kotlin-compose = { id = "org.jetbrains.kotlin.plugin.compose", version.ref = "kotlin" }
kotlin-serialization = { id = "org.jetbrains.kotlin.plugin.serialization", version.ref = "kotlin" }
`,
  },
  {
    path: 'settings.gradle.kts',
    category: 'Gradle & Build',
    language: 'kotlin',
    summary: 'Projekt-Settings und Plugin-Repositories',
    content: `pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\\\.android.*")
                includeGroupByRegex("com\\\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "LeavingCheck"
include(":app")
`,
  },
  {
    path: 'build.gradle.kts',
    category: 'Gradle & Build',
    language: 'kotlin',
    summary: 'Top-Level-Gradle-Konfiguration mit Kotlin-, Compose- und Serialization-Plugins',
    content: `plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.android) apply false
    alias(libs.plugins.kotlin.compose) apply false
    alias(libs.plugins.kotlin.serialization) apply false
}
`,
  },
  {
    path: 'app/build.gradle.kts',
    category: 'Gradle & Build',
    language: 'kotlin',
    summary: 'Automatische Versionierung (Git-Commits/CI) und direkter APK-Name leavingCheck_<Version>.apk',
    content: `plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

fun resolveGitCommitCount(): Int {
    return runCatching {
        val process = ProcessBuilder("git", "rev-list", "--count", "HEAD")
            .directory(rootDir)
            .redirectErrorStream(true)
            .start()
        val output = process.inputStream.bufferedReader().readText().trim()
        process.waitFor()
        output.toIntOrNull()?.coerceAtLeast(1) ?: 1
    }.getOrDefault(1)
}

val resolvedVersionCode: Int =
    (findProperty("appVersionCode") as? String)?.toIntOrNull()
        ?: resolveGitCommitCount()

val resolvedVersionName: String =
    (findProperty("appVersionName") as? String)?.takeIf { it.isNotBlank() }
        ?: "1.0.$resolvedVersionCode"

android {
    namespace = "com.leavingcheck.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.leavingcheck.app"
        minSdk = 26
        targetSdk = 35
        versionCode = resolvedVersionCode
        versionName = resolvedVersionName

        vectorDrawables {
            useSupportLibrary = true
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    applicationVariants.all {
        val variantVersion = versionName ?: resolvedVersionName
        outputs.all {
            val outputImpl = this as? com.android.build.gradle.internal.api.BaseVariantOutputImpl
            outputImpl?.outputFileName = "leavingCheck_\${variantVersion}.apk"
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.activity.compose)

    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.ui)
    implementation(libs.androidx.ui.graphics)
    implementation(libs.androidx.ui.tooling.preview)
    implementation(libs.androidx.material3)
    implementation(libs.androidx.material.icons.extended)

    implementation(libs.androidx.datastore.preferences)
    implementation(libs.androidx.work.runtime.ktx)
    implementation(libs.kotlinx.serialization.json)

    debugImplementation(libs.androidx.ui.tooling)
}
`,
  },
  {
    path: 'gradle.properties',
    category: 'Gradle & Build',
    language: 'properties',
    summary: 'Standard-JVM-Speicher, AndroidX und Kotlin-Code-Style-Einstellungen',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
  },
  {
    path: 'gradle/wrapper/gradle-wrapper.properties',
    category: 'Gradle & Build',
    language: 'properties',
    summary: 'Gradle-Version 8.10.2 für Android Studio Sync',
    content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.10.2-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'NFC-, WLAN- & Standort-Berechtigungen, singleTop NFC-Intent-Filter und Homescreen-Widget-Receiver',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.NFC" />
    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_BACKGROUND_LOCATION" />
    <uses-permission android:name="android.permission.NEARBY_WIFI_DEVICES" />

    <uses-feature
        android:name="android.hardware.nfc"
        android:required="false" />

    <application
        android:name=".LeavingCheckApplication"
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.LeavingCheck">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTop"
            android:theme="@style/Theme.LeavingCheck">

            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>

            <intent-filter>
                <action android:name="android.nfc.action.NDEF_DISCOVERED" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="*/*" />
            </intent-filter>

            <intent-filter>
                <action android:name="android.nfc.action.TECH_DISCOVERED" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>

            <meta-data
                android:name="android.nfc.action.TECH_DISCOVERED"
                android:resource="@xml/nfc_tech_filter" />

            <intent-filter>
                <action android:name="android.nfc.action.TAG_DISCOVERED" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
        </activity>

        <receiver
            android:name=".widget.LeavingCheckWidgetProvider"
            android:exported="false"
            android:label="@string/app_name">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/leaving_check_widget_info" />
        </receiver>
    </application>
</manifest>
`,
  },
  {
    path: 'app/src/main/res/xml/nfc_tech_filter.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'Unterstützte NFC-Tag-Technologien (NfcA, Ndef, MifareUltralight, NfcB, NfcF, NfcV, IsoDep)',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <tech-list>
        <tech>android.nfc.tech.NfcA</tech>
    </tech-list>
    <tech-list>
        <tech>android.nfc.tech.Ndef</tech>
    </tech-list>
    <tech-list>
        <tech>android.nfc.tech.MifareUltralight</tech>
    </tech-list>
    <tech-list>
        <tech>android.nfc.tech.NfcB</tech>
    </tech-list>
    <tech-list>
        <tech>android.nfc.tech.NfcF</tech>
    </tech-list>
    <tech-list>
        <tech>android.nfc.tech.NfcV</tech>
    </tech-list>
    <tech-list>
        <tech>android.nfc.tech.IsoDep</tech>
    </tech-list>
    <tech-list>
        <tech>android.nfc.tech.NdefFormatable</tech>
    </tech-list>
</resources>
`,
  },
  {
    path: 'app/src/main/res/xml/leaving_check_widget_info.xml',
    category: 'Homescreen-Widget',
    language: 'xml',
    summary: 'Widget-Metadaten für anpassbare Größe (2×1 kompakt bis 4×2 mittel)',
    content: `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/widget_description"
    android:initialLayout="@layout/widget_leaving_check"
    android:minWidth="110dp"
    android:minHeight="40dp"
    android:minResizeWidth="110dp"
    android:minResizeHeight="40dp"
    android:maxResizeWidth="320dp"
    android:maxResizeHeight="180dp"
    android:targetCellWidth="2"
    android:targetCellHeight="1"
    android:resizeMode="horizontal|vertical"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />
`,
  },
  {
    path: 'app/src/main/res/layout/widget_leaving_check.xml',
    category: 'Homescreen-Widget',
    language: 'xml',
    summary: 'Adaptives RemoteViews-Layout für 2×1 (Status + Uhrzeit) und 4×2 (inkl. offene Punkte)',
    content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_pending"
    android:gravity="center_vertical"
    android:orientation="vertical"
    android:padding="14dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <ImageView
            android:id="@+id/widget_icon"
            android:layout_width="28dp"
            android:layout_height="28dp"
            android:contentDescription="@string/app_name"
            android:src="@drawable/ic_widget_pending" />

        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_marginStart="10dp"
            android:layout_weight="1"
            android:orientation="vertical">

            <TextView
                android:id="@+id/widget_title"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="LeavingCheck"
                android:textColor="#78350F"
                android:textSize="14sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/widget_timestamp"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="Noch nie geprüft"
                android:textColor="#92400E"
                android:textSize="11sp" />
        </LinearLayout>
    </LinearLayout>

    <LinearLayout
        android:id="@+id/widget_expanded_container"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="10dp"
        android:orientation="vertical"
        android:visibility="gone">

        <TextView
            android:id="@+id/widget_details"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:ellipsize="end"
            android:lineSpacingExtra="2dp"
            android:maxLines="3"
            android:text=""
            android:textColor="#475569"
            android:textSize="12sp" />

        <TextView
            android:id="@+id/widget_footer_hint"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="6dp"
            android:text="Tippen zum Öffnen"
            android:textColor="#1D4ED8"
            android:textSize="11sp"
            android:textStyle="bold" />
    </LinearLayout>
</LinearLayout>
`,
  },
  {
    path: 'app/src/main/res/drawable/widget_bg_ready.xml',
    category: 'Homescreen-Widget',
    language: 'xml',
    summary: 'Grüner Widget-Hintergrund (Alles geprüft)',
    content: `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#ECFDF5" />
    <stroke android:width="1dp" android:color="#A7F3D0" />
    <corners android:radius="20dp" />
</shape>
`,
  },
  {
    path: 'app/src/main/res/drawable/widget_bg_pending.xml',
    category: 'Homescreen-Widget',
    language: 'xml',
    summary: 'Warmer Amber-Widget-Hintergrund (Noch Punkte offen)',
    content: `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#FFFBEB" />
    <stroke android:width="1dp" android:color="#FDE68A" />
    <corners android:radius="20dp" />
</shape>
`,
  },
  {
    path: 'app/src/main/res/drawable/widget_bg_empty.xml',
    category: 'Homescreen-Widget',
    language: 'xml',
    summary: 'Neutraler Widget-Hintergrund (Leere Checkliste)',
    content: `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#F8FAFC" />
    <stroke android:width="1dp" android:color="#CBD5E1" />
    <corners android:radius="20dp" />
</shape>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_widget_ready.xml',
    category: 'Homescreen-Widget',
    language: 'xml',
    summary: 'Vektor-Icon für vollständig geprüften Status im Homescreen-Widget',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#15803D"
        android:pathData="M12,2C6.48,2 2,6.48 2,12s4.48,10 10,10 10,-4.48 10,-10S17.52,2 12,2zM10,17l-5,-5 1.41,-1.41L10,14.17l7.59,-7.59L19,8l-9,9z" />
</vector>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_widget_pending.xml',
    category: 'Homescreen-Widget',
    language: 'xml',
    summary: 'Vektor-Icon für offene Prüfpunkte im Homescreen-Widget',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#B45309"
        android:pathData="M1,21h22L12,2 1,21zM13,18h-2v-2h2v2zM13,14h-2v-4h2v4z" />
</vector>
`,
  },
  {
    path: 'app/src/main/res/values/strings.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'App-Name und Widget-Beschreibung',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">LeavingCheck</string>
    <string name="widget_description">Zeigt auf dem Homescreen, ob alles geprüft wurde und wann zuletzt abgehakt wurde. Tippen öffnet LeavingCheck.</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values/colors.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'Adaptive Launcher-Icon-Hintergrundfarbe',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#1D4ED8</color>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values/themes.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'Material-Basis-Theme ohne ActionBar für Edge-to-Edge Jetpack Compose',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.LeavingCheck" parent="android:Theme.Material.Light.NoActionBar" />
</resources>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'Vektor-App-Icon',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M45.5,68.2 L32.8,55.5 L37.3,51 L45.5,59.2 L70.7,34 L75.2,38.5 Z" />
</vector>
`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'Adaptives Launcher-Icon für Android 8+',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'Rundes adaptives Launcher-Icon',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  },
  {
    path: 'README.md',
    category: 'APK-CI-Pipeline',
    language: 'markdown',
    summary: 'Ausführliche GitHub-Dokumentation für raphuchur/LeaveCheck inkl. Homescreen-Widget & Karenzzeit',
    content: `# LeavingCheck (Android App)

**Repository:** [github.com/raphuchur/LeaveCheck](https://github.com/raphuchur/LeaveCheck)

**LeavingCheck** ist eine schlanke, vollständig offline arbeitende Android-Checklisten-App in **Kotlin**, **Jetpack Compose** und **Material 3**. Sie hilft dir beim Verlassen der Wohnung sicherzugehen, dass Herd, Fenster, Licht oder Wohnungstür erledigt sind – per Fingertipp oder durch kurzes Dranhalten an einen **NFC-Sticker**.

---

## Inhaltsverzeichnis

1. [Funktionen im Überblick](#funktionen-im-überblick)
2. [APK herunterladen & installieren](#apk-herunterladen--installieren)
3. [Android Homescreen-Widget einrichten](#android-homescreen-widget-einrichten)
4. [Erste Schritte & NFC-Sticker nutzen](#erste-schritte--nfc-sticker-nutzen)
5. [Einstellungen & automatischer Reset](#einstellungen--automatischer-reset)
6. [Automatische Versionierung & APK-Build](#automatische-versionierung--apk-build)
7. [Häufige Fragen & Fehlerbehebung](#häufige-fragen--fehlerbehebung)

---

## Funktionen im Überblick

- **Klare Status-Karte oben:** Zeigt sofort in Amber (\`Noch X von Y Punkten offen\`) oder Grün (\`Alles geprüft – bereit zum Gehen\`), ob du startklar bist.
- **Android Homescreen-Widget (2×1 bis 4×2):** Zeigt direkt auf dem Startbildschirm, ob alles abgehakt wurde und wann zuletzt geprüft wurde (\`Heute, 08:15 Uhr\`). In größerer Ansicht (4×2) erscheinen zusätzlich die ersten noch offenen Punkte. Ein Tipp öffnet direkt die App zum Abhaken.
- **NFC Tap = Check & Auto-Create:**
  - **Bekannter Sticker:** Ein kurzer Tap hakt den zugehörigen Punkt sofort ab, speichert den Zeitstempel, gibt kurzes Vibrationsfeedback und zeigt eine Bestätigung.
  - **Neuer, unbekannter Sticker:** Legt den Prüfpunkt sofort automatisch an (bereits abgehakt) und öffnet ein fokussiertes Eingabefeld zur Benennung (z. B. *„Wohnungstür“*). Bei Abbruch bleibt der Eintrag unter \`NFC-Check #1\` gespeichert.
- **Smarter Heim-WLAN-Rückkehr-Reset mit Karenzzeit (Standard: 10 Min.):**
  - Ein WLAN-Reset erfolgt **ausschließlich beim Zurückkehren ins Heim-WLAN** – niemals unterwegs.
  - Die frei wählbare **Mindest-Abwesenheitszeit** (Standard 10 Minuten) verhindert, dass kurzes Müllrausbringen oder WLAN-Flackern im Treppenhaus deine Haken ungewollt zurücksetzt.
- **Täglicher Reset zur festen Uhrzeit:** Optionaler unabhängiger Reset einmal pro Tag ab einer frei wählbaren Uhrzeit (z. B. \`04:00 Uhr\`).
- **Verlauf bleibt erhalten:** Beim automatischen oder manuellen Reset werden nur die Haken (\`isChecked = false\`) zurückgesetzt – der letzte Prüfzeitpunkt bleibt als Historie sichtbar.
- **Design-Wahl:** Systemstandard, Heller Modus oder Dunkler Modus direkt in den Einstellungen.
- **100 % lokal & datensparsam:** Alle Daten liegen ausschließlich lokal in Android DataStore; es werden keine Daten an Server übertragen.

---

## APK herunterladen & installieren

### Weg 1: Fertige APK über GitHub Actions (ohne Android Studio)

1. Öffne [github.com/raphuchur/LeaveCheck](https://github.com/raphuchur/LeaveCheck) und wechsle in den Reiter **Actions**.
2. Wähle den neuesten erfolgreichen Lauf von **Build LeavingCheck APK**.
3. Scrolle nach unten zu **Artifacts** und lade das Paket \`leavingCheck_<Version>\` herunter.
4. Entpacke die Datei und übertrage \`leavingCheck_<Version>.apk\` (z. B. \`leavingCheck_1.0.5.apk\`) auf dein Android-Smartphone.
5. Tippe die APK-Datei auf dem Smartphone an und erlaube bei Bedarf *„Aus dieser Quelle installieren“*.

### Weg 2: Lokal in Android Studio / Terminal bauen

1. Projektordner in **Android Studio (Ladybug oder neuer)** öffnen und den Gradle Sync abwarten.
2. Über **Build → Build Bundle(s) / APK(s) → Build APK(s)** oder im Terminal über \`gradle assembleDebug\` bauen.
3. Die fertig benannte APK liegt anschließend unter:
   \`app/build/outputs/apk/debug/leavingCheck_<Version>.apk\`

---

## Android Homescreen-Widget einrichten

1. Halte auf deinem Android-Homescreen eine freie Stelle gedrückt und wähle **Widgets**.
2. Suche nach **LeavingCheck** und ziehe das Widget auf deinen Homescreen.
3. Ziehe die Ränder des Widgets nach Wunsch auf deine bevorzugte Größe:
   - **Kompakt (2×1):** Status-Icon, *„Alles geprüft“* bzw. *„X von Y offen“* und Zeitstempel des zuletzt abgehakten Punkts (z. B. \`Heute, 08:15 Uhr\`).
   - **Mittel (4×2):** Zeigt zusätzlich eine kompakte Vorschau der ersten noch offenen Prüfpunkte.
4. Tippe jederzeit auf das Widget, um **LeavingCheck** direkt zum Abhaken zu öffnen. Das Widget aktualisiert sich automatisch nach jedem Check, NFC-Scan und Reset.

---

## Erste Schritte & NFC-Sticker nutzen

1. **Prüfpunkte pflegen:** Tippe auf das **+** unten rechts, um manuell einen Punkt anzulegen. Über das **⋮**-Menü an jedem Eintrag kannst du Punkte umbenennen, löschen oder eine NFC-Verknüpfung entfernen.
2. **NFC-Sticker verknüpfen (ohne extra Schreib-App):**
   - Du brauchst keine Daten auf den Sticker zu schreiben – LeavingCheck liest direkt die eindeutige Hardware-UID des NFC-Chips (\`NfcA\`, \`Ndef\`, \`MifareUltralight\` usw.).
   - Halte einen neuen Sticker einfach an die Rückseite deines Smartphones (NFC muss in den Android-Schnelleinstellungen aktiv sein).
   - Die App öffnet sich automatisch (oder reagiert im Vordergrund), hakt den neuen Punkt ab und fragt nach dem Namen.
3. **Im Alltag abhaken:** Beim Verlassen der Wohnung hältst du dein Handy kurz an die beklebten Stellen (z. B. Herd, Balkontür, Haustür) oder tippst die verbleibenden Punkte manuell an, bis die Status-Karte grün wird.

---

## Einstellungen & automatischer Reset

Tippe oben rechts auf das **Zahnrad-Symbol (Einstellungen)**, um alle Automatik- und Design-Optionen zu konfigurieren:

| Einstellung | Funktion & Erklärung |
| :--- | :--- |
| **Reset bei Rückkehr ins Heim-WLAN** | Setzt alle Haken automatisch zurück, sobald du nach einer Abwesenheit wieder mit deinem gespeicherten Heim-WLAN verbunden bist. Kein Dauer-Reset zu Hause und kein Reset unterwegs. |
| **Mindest-Abwesenheitszeit (Karenzzeit)** | Legt fest, wie lange du mindestens außerhalb des Heim-WLANs gewesen sein musst (Standard: **10 Minuten**, wählbar \`0 / 5 / 10 / 15 / 30 / 60 Min.\`), bevor bei Rückkehr zurückgesetzt wird. Verhindert unnötige Resets beim kurzen Müllrausbringen. |
| **Heim-WLAN-Name (SSID)** | Hinterlege dein Heim-WLAN manuell oder tippe auf *„Aktuelles WLAN“*. |
| **Täglicher Reset zur festen Uhrzeit** | Setzt alle Haken einmal pro Tag ab der gewählten Uhrzeit (z. B. \`04:00 Uhr\`) automatisch zurück – völlig unabhängig vom WLAN. |
| **Erscheinungsbild (Dark Mode)** | Wähle zwischen **System**, **Hell** und **Dunkel**. |
| **Kurzanleitung & GitHub-Link** | Kompakte Hilfe direkt in der App sowie Direktlink zu [github.com/raphuchur/LeaveCheck](https://github.com/raphuchur/LeaveCheck). |

### Warum verlangt Android die Standortfreigabe für das Heim-WLAN?

Ab Android 10 stuft Google den Namen eines verbundenen WLANs (SSID) als standortbezogene Information ein. Ohne **Genauer Standort** (und für den Hintergrund-Check via WorkManager **Standort immer zulassen**) liefert Android der App lediglich \`<unknown ssid>\`. LeavingCheck verarbeitet oder speichert keinerlei GPS-Koordinaten, sondern vergleicht lokal ausschließlich den WLAN-Namen.

---

## Automatische Versionierung & APK-Build

- **Dateiname:** Jede erzeugte APK heißt automatisch \`leavingCheck_<Version>.apk\`.
- **Automatische Version in GitHub Actions:**
  - Bei jedem Push auf \`main\`/\`master\` erhöht sich die Version automatisch auf \`1.0.<GITHUB_RUN_NUMBER>\` (z. B. \`leavingCheck_1.0.4.apk\`).
  - Beim Pushen eines Git-Tags wie \`v1.2.0\` übernimmt der Workflow automatisch den Tag-Namen → \`leavingCheck_1.2.0.apk\`.
- **Automatische Version lokal:** Ohne übergebene Parameter ermittelt \`app/build.gradle.kts\` die Commit-Anzahl über \`git rev-list --count HEAD\` und erzeugt daraus automatisch \`versionCode\` und \`versionName = "1.0.<Commits>"\`.

---

## Häufige Fragen & Fehlerbehebung

- **NFC-Sticker wird nicht erkannt:** Prüfe, ob NFC in den Android-Systemeinstellungen aktiviert ist und der Bildschirm entsperrt ist (Android blockiert NFC-Scans bei gesperrtem Bildschirm aus Sicherheitsgründen).
- **Aktuelles WLAN wird nicht ausgelesen:** Stelle sicher, dass sowohl die App-Berechtigung *Genauer Standort* als auch der allgemeine Android-**Standort-Schalter (GPS)** in den Schnelleinstellungen aktiviert sind.
- **Hintergrund-Reset verzögert sich:** Android führt periodische \`WorkManager\`-Aufgaben frühestens im 15-Minuten-Takt aus. Falls dein Hersteller aggressive Akku-Sparfunktionen nutzt (z. B. Xiaomi/Samsung), stelle LeavingCheck unter *App-Info → Akku* auf **Uneingeschränkt**.
`,
  },
];
