# LeavingCheck ProGuard / R8 Rules
# Behält Kotlinx Serialization Serializer und den Android Homescreen-Widget-Provider intakt.

-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt

-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.leavingcheck.app.data.**$$serializer { *; }
-keepclassmembers class com.leavingcheck.app.data.** {
    *** Companion;
}
-keepclasseswithmembers class com.leavingcheck.app.data.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.leavingcheck.app.update.**$$serializer { *; }
-keepclassmembers class com.leavingcheck.app.update.** {
    *** Companion;
}
-keepclasseswithmembers class com.leavingcheck.app.update.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.leavingcheck.app.i18n.**$$serializer { *; }
-keepclassmembers class com.leavingcheck.app.i18n.** {
    *** Companion;
}
-keepclasseswithmembers class com.leavingcheck.app.i18n.** {
    kotlinx.serialization.KSerializer serializer(...);
}

-keep class com.leavingcheck.app.widget.LeavingCheckWidgetProvider { *; }
