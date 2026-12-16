plugins {
    alias(libs.plugins.android.application)
}

android {
    namespace = "app.ambalert"
    compileSdk = 36

    defaultConfig {
        applicationId = "app.ambalert.driver"
        // minSdk 26 (Android 8.0): notification channels, foreground-service API, VibrationEffect, AudioFocusRequest and
        // java.util.Base64 all exist from here, so no compat library is needed. Older phones are dropped on purpose (OPINION: the
        // pilot targets recent gig-rider and cab phones; share of Android 7 and older was not checked in this session).
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0-prototype"
        buildConfigField("boolean", "TWO_WHEELER_SCREEN", providers.gradleProperty("twoWheelerScreen").orElse("false").get())
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            isMinifyEnabled = false // kept off in the prototype: no signing config, nothing is distributed
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(project(":core"))
}
