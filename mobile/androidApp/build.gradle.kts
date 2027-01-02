import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}

// Project properties take precedence over environment variables.
val appSlug = providers.gradleProperty("APP_SLUG")
    .orElse(providers.environmentVariable("APP_SLUG"))
    .getOrElse("blackpearl")
    .trim()
    .ifEmpty { "blackpearl" }
val appName = providers.gradleProperty("APP_NAME")
    .orElse(providers.environmentVariable("APP_NAME"))
    .getOrElse("BlackPearl")
    .trim()
    .ifEmpty { "BlackPearl" }
val apiBaseUrl = providers.gradleProperty("API_BASE_URL")
    .orElse(providers.environmentVariable("API_BASE_URL"))
val googleServerClientId = providers.gradleProperty("GOOGLE_SERVER_CLIENT_ID")
    .orElse(providers.environmentVariable("GOOGLE_SERVER_CLIENT_ID"))
val sentryDsn = providers.gradleProperty("SENTRY_DSN")
    .orElse(providers.environmentVariable("SENTRY_DSN"))

android {
    namespace = "id.blackpearl.mobile"
    compileSdk = libs.versions.android.compileSdk.get().toInt()

    defaultConfig {
        applicationId = "id.$appSlug.mobile"
        minSdk = libs.versions.android.minSdk.get().toInt()
        targetSdk = libs.versions.android.targetSdk.get().toInt()
        versionCode = 1
        versionName = "0.1.0"

        resValue("string", "app_name", appName)
        buildConfigField("String", "GOOGLE_SERVER_CLIENT_ID", javaString(googleServerClientId.getOrElse("")))
        buildConfigField("String", "SENTRY_DSN", javaString(sentryDsn.getOrElse("")))
        manifestPlaceholders["usesCleartextTraffic"] = "false"
    }

    buildTypes {
        debug {
            buildConfigField("String", "API_BASE_URL", javaString(apiBaseUrl.getOrElse("http://10.0.2.2:3000")))
            manifestPlaceholders["usesCleartextTraffic"] = "true"
        }
        release {
            // A release must be supplied with its deployment's HTTPS base URL.
            buildConfigField("String", "API_BASE_URL", javaString(apiBaseUrl.getOrElse("")))
        }
    }

    buildFeatures {
        buildConfig = true
        compose = true
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

dependencies {
    implementation(project(":shared"))
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.compose.foundation)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.lifecycle.runtimeCompose)
    implementation(libs.androidx.lifecycle.viewmodelCompose)
    implementation(libs.compottie)
    implementation(libs.androidx.credentials)
    implementation(libs.androidx.credentials.playServices)
    implementation(libs.androidx.splashscreen)
    implementation(libs.googleid)
}

fun javaString(value: String): String = "\"" + value
    .replace("\\", "\\\\")
    .replace("\"", "\\\"")
    .replace("\n", "\\n")
    .replace("\r", "\\r") + "\""
