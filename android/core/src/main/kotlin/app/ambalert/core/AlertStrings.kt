package app.ambalert.core

enum class Language(val tag: String, val displayName: String) {
    EN("en-IN", "English"),
    HI("hi-IN", "हिन्दी (Hindi)"),
    TE("te-IN", "తెలుగు (Telugu)"),
    ;

    companion object {
        /** Default from the phone language (alert spec section 3); anything else falls back to English. */
        fun fromPhoneLanguage(isoCode: String?): Language = when (isoCode?.lowercase()) {
            "hi" -> HI
            "te" -> TE
            else -> EN
        }
    }
}

/**
 * Voice and banner wording, copied from docs/alert_message_spec.md section 3.
 * **DRAFT: the Hindi and Telugu text was drafted by a model and has NOT been checked by a native speaker.** The spec requires a 5-speaker test per
 * language before any real use. Never "move right" (alert spec rule 1); the tests enforce that no string contains a right-direction word.
 * Urdu is deliberately absent (moved to a later release, unreviewed).
 */
object AlertStrings {
    const val STATUS = "DRAFT - not reviewed by native speakers"

    /** Distances are spoken rounded to the nearest 50 m, never below 50 (spec section 3). */
    fun roundDistance(m: Double): Int = (Math.round(m / 50.0) * 50).toInt().coerceAtLeast(50)

    fun voice(case: AlertCase, lang: Language, distanceM: Int?): String {
        val d = (distanceM ?: 100).toString()
        return when (lang) {
            Language.EN -> when (case) {
                AlertCase.MOVE_LEFT -> "Ambulance behind you, $d metres. Move left if safe."
                AlertCase.STAY_PUT -> "Ambulance behind you. Stay where you are."
                AlertCase.MOVE_LEFT_STOP -> "Ambulance close behind. Move left and stop."
                AlertCase.PASSED -> "Ambulance has passed."
            }
            Language.HI -> when (case) {
                AlertCase.MOVE_LEFT -> "एम्बुलेंस आपके पीछे, $d मीटर। सुरक्षित हो तो बाईं ओर हो जाइए।"
                AlertCase.STAY_PUT -> "एम्बुलेंस पीछे है। अपनी जगह रुके रहिए।"
                AlertCase.MOVE_LEFT_STOP -> "एम्बुलेंस बहुत पास है। बाईं ओर होकर रुकिए।"
                AlertCase.PASSED -> "एम्बुलेंस निकल गई।"
            }
            Language.TE -> when (case) {
                AlertCase.MOVE_LEFT -> "అంబులెన్స్ మీ వెనుక, $d మీటర్లు. వీలైతే ఎడమవైపుకు వెళ్లండి."
                AlertCase.STAY_PUT -> "అంబులెన్స్ మీ వెనుక ఉంది. ఉన్న చోటే ఉండండి."
                AlertCase.MOVE_LEFT_STOP -> "అంబులెన్స్ దగ్గరగా ఉంది. ఎడమకు వెళ్లి ఆగండి."
                AlertCase.PASSED -> "అంబులెన్స్ వెళ్లిపోయింది."
            }
        }
    }

    /** Banner text, at most 5 words (spec section 3, "Banner strings"). */
    fun banner(case: AlertCase, lang: Language): String = when (lang) {
        Language.EN -> when (case) {
            AlertCase.MOVE_LEFT -> "AMBULANCE. MOVE LEFT"
            AlertCase.STAY_PUT -> "AMBULANCE. STAY PUT"
            AlertCase.MOVE_LEFT_STOP -> "MOVE LEFT. STOP"
            AlertCase.PASSED -> "PASSED"
        }
        Language.HI -> when (case) {
            AlertCase.MOVE_LEFT -> "एम्बुलेंस। बाएँ"
            AlertCase.STAY_PUT -> "एम्बुलेंस। रुकिए"
            AlertCase.MOVE_LEFT_STOP -> "बाएँ। रुकिए"
            AlertCase.PASSED -> "निकल गई"
        }
        Language.TE -> when (case) {
            AlertCase.MOVE_LEFT -> "అంబులెన్స్. ఎడమకు"
            AlertCase.STAY_PUT -> "అంబులెన్స్. ఆగండి"
            AlertCase.MOVE_LEFT_STOP -> "ఎడమకు. ఆగండి"
            AlertCase.PASSED -> "వెళ్లింది"
        }
    }

    /** One word for the reduced two-wheeler screen (feature flag, OFF by default; alert spec 4b). */
    fun oneWord(case: AlertCase, lang: Language): String = when (lang) {
        Language.EN -> when (case) {
            AlertCase.MOVE_LEFT, AlertCase.MOVE_LEFT_STOP -> "LEFT"
            AlertCase.STAY_PUT -> "STOP"
            AlertCase.PASSED -> "PASSED"
        }
        Language.HI -> when (case) {
            AlertCase.MOVE_LEFT, AlertCase.MOVE_LEFT_STOP -> "बाएँ"
            AlertCase.STAY_PUT -> "रुकिए"
            AlertCase.PASSED -> "निकल गई"
        }
        Language.TE -> when (case) {
            AlertCase.MOVE_LEFT, AlertCase.MOVE_LEFT_STOP -> "ఎడమకు"
            AlertCase.STAY_PUT -> "ఆగండి"
            AlertCase.PASSED -> "వెళ్లింది"
        }
    }
}
