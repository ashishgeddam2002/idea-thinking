# Study materials: participant sheet, consent, lab script, roadside observer sheet, interview guide

**DRAFT TEMPLATES. Drafted 16 Dec 2026. Nothing here is approved.**

- **No ethics approval exists.** Do not recruit, test, record or pay anyone from these materials until the institute ethics committee (or the body your supervisor names) has approved the final text. Every ethics-related passage is marked `[to be replaced with text approved by the institute ethics committee]`.
- **Not legal advice.** Lawyer questions are in [privacy_design.md §8](privacy_design.md#8-questions-for-a-lawyer).
- **Non-English text is a draft.** Every Hindi and Telugu passage is marked `DRAFT, needs review by a native speaker`. The pilot languages are English, Hindi and Telugu only; Urdu is out of scope ([alert_message_spec.md §3](alert_message_spec.md#3-wording-by-language-draft-native-speaker-review-needed)).
- **Placeholders** look like `[this]`. Fill them in; do not guess.

Labels: **FACT** (with link), **ESTIMATE** (assumption shown), **OPINION** (judgement), **UNVERIFIED** (do not repeat as fact), **DRAFT** (needs native-speaker or test validation).

## 0. Review checklist before any use

| Item | Who reviews | Status |
|---|---|---|
| Ethics approval of every file in this document, including the study title and the ethics body itself | Institute ethics committee (body not yet confirmed: [project_plan.md §1](project_plan.md#1-assumptions-from-the-founders-answers-change-these-first-if-they-are-wrong) and [paper_plan.md §7](paper_plan.md#7-ethics-and-approvals)) | Not started. No approval exists. |
| Hindi and Telugu text (all sections) | Native speaker, not the founder alone. Spec asks for 5 speakers per language ([alert_message_spec.md §3](alert_message_spec.md#3-wording-by-language-draft-native-speaker-review-needed)). | Not started |
| Recorded siren and volume cap for the lab | Supervisor, with a sound meter reading. Cap value `[to set]` | Not started |
| Legal check L1 (two-wheeler screen) | Lawyer or CBIT legal cell ([alert_message_spec.md §4c](alert_message_spec.md#4c-blocking-legal-check-l1-phone-screens-while-riding-or-driving)) | Open, **UNVERIFIED** |
| Roadside test permission | Institute and local police, in writing ([paper_plan.md §7.4](paper_plan.md#7-ethics-and-approvals)) | Not requested |
| Any video or audio recording | Ethics committee; participant's separate opt-in | Not decided |

**Rule carried through every section:** the two-wheeler arm uses voice and vibration only. The reduced handlebar screen is not shown to any participant unless legal check L1 has passed ([alert_message_spec.md §4c](alert_message_spec.md#4c-blocking-legal-check-l1-phone-screens-while-riding-or-driving)).

**Rule for wording:** never say "move right". Use the approved strings only ([alert_message_spec.md §2](alert_message_spec.md#2-direction-logic-decision-table)).

---

## 1. Participant information sheet (English template)

> **Participant information sheet: DRAFT TEMPLATE**
> Version `[0.1]`, date `[dd mmm yyyy]`
>
> **Study title:** `[study title, to confirm with supervisor]`
> **Researcher:** `[name]`, M.Tech student, `[institute]`
> **Supervisor:** `[name]`
> **Ethics approval reference:** `[to be replaced with text approved by the institute ethics committee]`
>
> **What is this study about?**
> We are studying how short voice and screen messages about an approaching ambulance are understood. These messages would tell drivers and riders to move left if it is safe, or to stay where they are. **We are testing the message, not you.**
>
> **Who can take part?**
> Adults aged 18 or older who ride a two-wheeler or drive a car, auto or cab, and who can follow English, Hindi or Telugu. `[to be replaced with text approved by the institute ethics committee]`
>
> **What will you do?**
> - **Part A (indoor, about `[30-45]` minutes, ESTIMATE):** you sit at a table and listen to recorded messages and short sound clips, and say what you would do. No vehicle is used.
> - **Part B (optional, roadside, about `[20]` minutes, ESTIMATE):** on a closed or low-traffic road, a test vehicle with no siren and no lights passes you. There is no real ambulance. You can decline Part B and still take part in Part A.
> - **Part C (about 10 minutes, ESTIMATE):** a short interview with 10 questions.
>
> **Risks.** You may feel tired or a little startled by sounds. In Part B there is a small risk from traffic. We stop the session at once if anything unsafe happens. `[to be replaced with text approved by the institute ethics committee]`
>
> **Benefits.** You will not get a direct benefit. What we learn may help make future alerts clearer and safer.
>
> **Payment.** No payment is promised at this stage. If a thank-you amount is offered after approval, it will be fixed in advance, it will not depend on finishing the tasks or on your answers, and you will be told before you agree. `[to be replaced with text approved by the institute ethics committee]`
>
> **Voluntary.** Taking part is your choice. You can stop at any time, for any reason, and you do not have to answer any question. Stopping has no effect on your job, your platform account, your employer or anyone else.
>
> **Privacy.** We do not record your name with your answers. You get a participant code. The study does not log your phone's location. We keep the study data for `[retention period to be set with the ethics committee; the privacy design proposes 6 months for pilot research logs, ESTIMATE]`, then delete or combine it. You can ask us to delete your data within `[30]` days of withdrawing (ESTIMATE, from [privacy_design.md §3](privacy_design.md#3-pilot-data-research-and-measurement)). `[to be replaced with text approved by the institute ethics committee]`
>
> **Audio and video.** Audio or video is recorded only if you tick the separate box on the consent form.
>
> **Your questions and complaints.** Contact `[researcher name, phone, email]`. For concerns about how your data is handled, contact `[responsible person, email, to fill]`. You can also complain to the Data Protection Board of India. `[to be replaced with text approved by the institute ethics committee]`
>
> **Age.** You must be 18 or older to take part.

### 1b. Hindi version (DRAFT, needs review by a native speaker)

> **सूचना पत्र (DRAFT, needs review by a native speaker)**
> **अध्ययन का विषय:** `[शीर्षक, supervisor से पुष्टि करें]`
> **शोधकर्ता:** `[नाम]`, M.Tech छात्र, `[संस्थान]`
> **नैतिकता अनुमोदन:** `[to be replaced with text approved by the institute ethics committee]`
>
> **यह अध्ययन किस बारे में है?** हम देख रहे हैं कि एम्बुलेंस आने पर फ़ोन से आने वाले छोटे संदेश ("सुरक्षित हो तो बाईं ओर हो जाइए" या "अपनी जगह रुके रहिए") लोग कितनी जल्दी और सही तरीके से समझते हैं। **हम संदेश की जाँच कर रहे हैं, आपकी नहीं।**
>
> **कौन भाग ले सकता है?** 18 वर्ष या उससे अधिक उम्र के वे लोग जो दोपहिया चलाते हैं या कार, ऑटो या कैब चलाते हैं, और जो हिंदी, तेलुगु या अंग्रेज़ी समझते हैं। `[to be replaced with text approved by the institute ethics committee]`
>
> **आपको क्या करना होगा?** भाग A (घर के अंदर, लगभग `[30-45]` मिनट): आप रिकॉर्डेड संदेश और आवाज़ें सुनेंगे और बताएँगे कि आप क्या करेंगे। भाग B (वैकल्पिक, सड़क पर): बंद या कम ट्रैफ़िक वाली सड़क पर एक टेस्ट वाहन आपके पास से गुज़रेगा। इसमें न सायरन होगा, न लाइट, और न कोई असली एम्बुलेंस। भाग C: 10 सवालों का छोटा इंटरव्यू।
>
> **जोखिम।** आप थकान या आवाज़ से थोड़ा चौंक सकते हैं। सड़क पर ट्रैफ़िक से छोटा जोखिम है। कुछ भी असुरक्षित लगे तो हम तुरंत रोक देंगे। `[to be replaced with text approved by the institute ethics committee]`
>
> **स्वैच्छिक।** भाग लेना आपकी मर्ज़ी है। आप कभी भी, बिना कारण बताए, रुक सकते हैं। इसका आपकी नौकरी या किसी प्लेटफ़ॉर्म पर कोई असर नहीं होगा।
>
> **गोपनीयता।** आपका नाम आपके जवाबों के साथ दर्ज नहीं होगा; आपको एक कोड दिया जाएगा। यह अध्ययन आपके फ़ोन की लोकेशन दर्ज नहीं करता। अध्ययन का डेटा `[अवधि, ethics committee तय करेगी]` तक रखा जाएगा, फिर हटाया या जोड़ा जाएगा। `[to be replaced with text approved by the institute ethics committee]`
>
> **शिकायत या सवाल।** संपर्क: `[शोधकर्ता का नाम, फ़ोन, ईमेल]`। डेटा के बारे में चिंता हो तो: `[ज़िम्मेदार व्यक्ति, ईमेल]`। आप भारत के Data Protection Board से भी शिकायत कर सकते हैं। `[to be replaced with text approved by the institute ethics committee]`
>
> **उम्र।** भाग लेने के लिए आपकी उम्र 18 वर्ष या उससे अधिक होनी चाहिए।

### 1c. Telugu version (DRAFT, needs review by a native speaker)

> **సమాచార పత్రం (DRAFT, needs review by a native speaker)**
> **అధ్యయన శీర్షిక:** `[శీర్షిక, supervisor తో నిర్ధారించాలి]`
> **పరిశోధకుడు:** `[పేరు]`, M.Tech విద్యార్థి, `[సంస్థ]`
> **నైతిక ఆమోదం:** `[to be replaced with text approved by the institute ethics committee]`
>
> **ఈ అధ్యయనం దేని గురించి?** అంబులెన్స్ దగ్గరకు వస్తున్నప్పుడు ఫోన్ నుండి వచ్చే చిన్న సందేశాలు ("వీలైతే ఎడమకు వెళ్లండి" లేదా "ఉన్న చోటే ఉండండి") ప్రజలు ఎంత త్వరగా, సరిగ్గా అర్థం చేసుకుంటారో చూస్తున్నాము. **మేము సందేశాన్ని పరీక్షిస్తున్నాము, మిమ్మల్ని కాదు.**
>
> **ఎవరు పాల్గొనవచ్చు?** 18 ఏళ్లు లేదా అంతకంటే ఎక్కువ వయసున్న, ద్విచక్ర వాహనం నడిపేవారు లేదా కారు, ఆటో, క్యాబ్ నడిపేవారు, తెలుగు, హిందీ లేదా ఇంగ్లీష్ అర్థం చేసుకోగలవారు. `[to be replaced with text approved by the institute ethics committee]`
>
> **మీరు ఏమి చేయాలి?** భాగం A (లోపల, సుమారు `[30-45]` నిమిషాలు): రికార్డ్ చేసిన సందేశాలు, శబ్దాలు వింటారు; మీరు ఏం చేస్తారో చెప్తారు. భాగం B (ఐచ్ఛికం, రోడ్డు మీద): తక్కువ ట్రాఫిక్ ఉన్న రోడ్డులో పరీక్షా వాహనం దాటుతుంది. సైరన్ ఉండదు, లైట్లు ఉండవు, నిజమైన అంబులెన్స్ ఉండదు. భాగం C: 10 ప్రశ్నలతో చిన్న ఇంటర్వ్యూ.
>
> **ప్రమాదాలు.** అలసట లేదా శబ్దం వల్ల కొద్దిగా ఉలికిపాటు రావచ్చు. రోడ్డు మీద ట్రాఫిక్ వల్ల చిన్న ప్రమాదం ఉంది. ఏదైనా అసురక్షితంగా అనిపిస్తే వెంటనే ఆపేస్తాము. `[to be replaced with text approved by the institute ethics committee]`
>
> **స్వచ్ఛందం.** పాల్గొనడం మీ ఇష్టం. ఎప్పుడైనా, కారణం చెప్పకుండానే ఆపవచ్చు. దీనివల్ల మీ ఉద్యోగంపై, ప్లాట్‌ఫామ్ ఖాతాపై, యజమానిపై ఎలాంటి ప్రభావం ఉండదు.
>
> **గోప్యత.** మీ పేరు మీ సమాధానాలతో నమోదు కాదు; మీకు ఒక కోడ్ ఇస్తాము. ఈ అధ్యయనం మీ ఫోన్ లొకేషన్‌ను నమోదు చేయదు. అధ్యయన డేటాను `[కాలవ్యవధి, ethics committee నిర్ణయిస్తుంది]` వరకు ఉంచి, తరువాత తొలగిస్తాము లేదా కలిపేస్తాము. `[to be replaced with text approved by the institute ethics committee]`
>
> **ప్రశ్నలు, ఫిర్యాదులు.** సంప్రదించండి: `[పరిశోధకుడి పేరు, ఫోన్, ఈమెయిల్]`. డేటా గురించి ఆందోళన ఉంటే: `[బాధ్యుడైన వ్యక్తి, ఈమెయిల్]`. భారత డేటా ప్రొటెక్షన్ బోర్డుకు కూడా ఫిర్యాదు చేయవచ్చు. `[to be replaced with text approved by the institute ethics committee]`
>
> **వయసు.** పాల్గొనాలంటే 18 ఏళ్లు లేదా అంతకంటే ఎక్కువ ఉండాలి.

---

## 2. Consent form (template)

Tick each box yourself, or the researcher ticks it while reading it to you. Keep one copy for the participant. `[to be replaced with text approved by the institute ethics committee]`

| # | English | Required? |
|---|---|---|
| 1 | I have read the participant information sheet, version `[0.1]`, or it was read to me. I had a chance to ask questions. | Required |
| 2 | I understand that taking part is voluntary and that I can stop at any time, for any reason, with no effect on my job, platform account or employer. | Required |
| 3 | I understand that the study does not record my phone's location. | Required |
| 4 | I understand my name will not be written with my answers, and I will get a code. | Required |
| 5 | I agree that my anonymous answers are kept for `[period]` and used for research and to improve the alert design. | Required |
| 6 | I understand that any thank-you amount is fixed in advance, is not tied to finishing the tasks or to my answers, and will be confirmed before I agree. | Required if any payment is offered |
| 7 | I agree to audio recording of my answers. Yes ☐ No ☐ | Optional |
| 8 | I agree to video recording. Yes ☐ No ☐ | Optional |
| 9 | I agree to take part in Part B, the roadside test (no real ambulance, no siren). Yes ☐ No ☐ | Optional |
| 10 | I agree to be contacted about a future study. Yes ☐ No ☐ | Optional |
| 11 | I am 18 years of age or older. | Required |

Participant name `[printed]`, signature or thumb impression `[ ]`, date `[ ]`.
Witness (needed if the participant signs with a thumb impression or cannot read) name `[ ]`, signature `[ ]`.
Researcher name `[ ]`, signature `[ ]`, date `[ ]`.

**Consent form, Hindi (DRAFT, needs review by a native speaker):**
1. मैंने सूचना पत्र पढ़ लिया है (या मुझे पढ़कर सुनाया गया है)। मेरे सवाल पूछने का मौका मिला। ☐
2. मैं समझता/समझती हूँ कि भाग लेना स्वैच्छिक है, मैं कभी भी रुक सकता/सकती हूँ, और इसका मेरी नौकरी या प्लेटफ़ॉर्म खाते पर असर नहीं होगा। ☐
3. मैं समझता/समझती हूँ कि यह अध्ययन मेरे फ़ोन की लोकेशन दर्ज नहीं करता। ☐
4. मैं समझता/समझती हूँ कि मेरा नाम मेरे जवाबों के साथ नहीं लिखा जाएगा। ☐
5. मैं सहमत हूँ कि मेरे गुमनाम जवाब `[अवधि]` तक रखे जाएँ और शोध और अलर्ट सुधारने में उपयोग हों। ☐
6. मैं समझता/समझती हूँ कि कोई भी राशि पहले से तय होगी, काम पूरा करने या मेरे जवाबों पर निर्भर नहीं होगी। ☐ (यदि लागू हो)
7. मैं अपने जवाबों की ऑडियो रिकॉर्डिंग के लिए सहमत हूँ। हाँ ☐ नहीं ☐ (वैकल्पिक)
8. मैं वीडियो रिकॉर्डिंग के लिए सहमत हूँ। हाँ ☐ नहीं ☐ (वैकल्पिक)
9. मैं भाग B (सड़क पर परीक्षण, कोई असली एम्बुलेंस नहीं, कोई सायरन नहीं) में भाग लेने के लिए सहमत हूँ। हाँ ☐ नहीं ☐ (वैकल्पिक)
10. मैं भविष्य के अध्ययन के लिए संपर्क किए जाने पर सहमत हूँ। हाँ ☐ नहीं ☐ (वैकल्पिक)
11. मेरी उम्र 18 वर्ष या उससे अधिक है। ☐

**Consent form, Telugu (DRAFT, needs review by a native speaker):**
1. నేను సమాచార పత్రం చదివాను (లేదా నాకు చదివి వినిపించారు). నేను ప్రశ్నలు అడగగలిగాను. ☐
2. ఇది స్వచ్ఛందమని, నేను ఎప్పుడైనా ఆపగలనని, దీనివల్ల నా ఉద్యోగం లేదా ప్లాట్‌ఫామ్ ఖాతాపై ప్రభావం ఉండదని అర్థమైంది. ☐
3. ఈ అధ్యయనం నా ఫోన్ లొకేషన్‌ను నమోదు చేయదని అర్థమైంది. ☐
4. నా పేరు నా సమాధానాలతో రాయబడదని అర్థమైంది. ☐
5. నా అజ్ఞాత సమాధానాలు `[కాలవ్యవధి]` వరకు ఉంచి, పరిశోధన, అలర్ట్ మెరుగుదల కోసం వాడటానికి అంగీకరిస్తున్నాను. ☐
6. ఏ చెల్లింపు ఉన్నా అది ముందే నిర్ణయించినదని, పనులు పూర్తి చేయడంపై లేదా నా సమాధానాలపై ఆధారపడదని అర్థమైంది. ☐ (వర్తిస్తే)
7. నా సమాధానాల ఆడియో రికార్డింగ్‌కు అంగీకరిస్తున్నాను. అవును ☐ కాదు ☐ (ఐచ్ఛికం)
8. వీడియో రికార్డింగ్‌కు అంగీకరిస్తున్నాను. అవును ☐ కాదు ☐ (ఐచ్ఛికం)
9. భాగం B (రోడ్డు పరీక్ష, నిజమైన అంబులెన్స్ లేదు, సైరన్ లేదు)లో పాల్గొనడానికి అంగీకరిస్తున్నాను. అవును ☐ కాదు ☐ (ఐచ్ఛికం)
10. భవిష్యత్ అధ్యయనం కోసం సంప్రదించడానికి అంగీకరిస్తున్నాను. అవును ☐ కాదు ☐ (ఐచ్ఛికం)
11. నా వయసు 18 ఏళ్లు లేదా అంతకంటే ఎక్కువ. ☐

---

## 3. Lab usability-test script (Part A)

Scope: the seated lab mock-up in [alert_message_spec.md §8.1](alert_message_spec.md#8-usability-test-plan-20-participants). The video or simulator task (§8.2) and the roadside test (§8.3) each need their own script. **Not covered here.**

### 3.1 Before the session

1. Confirm ethics approval is on file for this exact version of the script. If not, do not start.
2. Confirm age: ask "Are you 18 or older?" If no, end the session politely, record nothing, and do not pay anything.
3. Ask the participant's preferred language: English, Hindi or Telugu. Use the matching sheet and the approved alert strings.
4. Confirm the participant has read or heard the information sheet and has signed or given the consent form (§2). Give a copy.
5. Ask about hearing and colour vision in a yes or no question: "Do you have any trouble hearing or telling colours apart?" Record the answer. Do not refuse people for this; record it for analysis.
6. Set the audio volume with a sound meter at the cap the supervisor sets. Cap: `[to set; ESTIMATE, to be measured]`.
7. Equipment check: screen, speakers, timer or software log, observer sheet, and one spare copy of the script.

### 3.2 Steps

| Step | Researcher does | Participant hears or sees | Time (ESTIMATE) |
|---|---|---|---|
| 1 | Greets and explains. Reads the purpose from the sheet. | Nothing yet | 3 min |
| 2 | Explains the rules: "You will hear a short message as if an ambulance is coming behind you. Tell me the one thing you would do. Say 'left', 'stay', 'stop' or 'nothing'. Say 'resume' when the message says it has passed." | Nothing | 2 min |
| 3 | Runs 2 practice trials. These are neutral trials with a different siren clip. Gives no feedback on wording. | Practice trials, each starting with "Test." | 3 min |
| 4 | Runs the 20 main trials (see 3.3) in the random order from the session file. Starts each trial with the test prefix. | Recorded alert, then the participant answers aloud | 15 min |
| 5 | Asks the 10 interview questions (§5). | Nothing | 10 min |
| 6 | Debriefs: "The messages were test messages. No ambulance was near you. Thank you. You can ask me anything now." | Nothing | 2 min |

**Test prefix:** every alert in the study starts with "Test." ([alert_message_spec.md §8, roadside step 2](alert_message_spec.md#8-usability-test-plan-20-participants)). Participants should never confuse a study alert with a real one.

### 3.3 Trial set (per participant)

| Trial type | Alert case ([spec §2](alert_message_spec.md#2-direction-logic-decision-table)) | Display mode | Repeats | Trials |
|---|---|---|---|---|
| A | Case 3: move left if safe | Voice only; voice plus banner | 2 each | 4 |
| B | Case 4: stay where you are | Voice only; voice plus banner | 2 each | 4 |
| C | Case 5: move left and stop | Voice only; voice plus banner | 2 each | 4 |
| D | "Passed" (case 6), after an A or B trial | Voice only | 4 | 4 |
| E | Catch trial: no alert (siren off) | None | 4 | 4 |
| | | | **Total** | **20** |

Rules for the set: randomise order within the participant's session file. Two-wheeler participants see voice only plus vibration, with no screen, unless legal check L1 has passed ([alert_message_spec.md §4c](alert_message_spec.md#4c-blocking-legal-check-l1-phone-screens-while-riding-or-driving)). Car and auto participants see voice and banner, as the spec allows.

### 3.4 Coding each response

| Case | Correct response | Also record |
|---|---|---|
| Case 3 | LEFT | Whether they said "if safe" back or slowed |
| Case 4 | STAY | Whether they moved left anyway (wrong) |
| Case 5 | LEFT and STOP | Both parts. One of two = partly correct |
| Passed | RESUME (or "nothing") | Whether they kept stopped after the pass cue (wrong) |
| Catch | NOTHING | Any action = false alert (wrong) |

**Mapping:** this coding is an **OPINION** from the spec. The supervisor should confirm it before the first session.

Record per trial: participant code, trial number, trial type, response word, correct (Y/N), time from alert start to first clear response (seconds), and any comment. Time comes from the software log. If there is no log, use a stopwatch and the video `[only if consented]`.

### 3.5 Pass gate (from the spec, for the mock-up only)

At least 90% correct and a median under 2 seconds, in each language ([alert_message_spec.md §8.1.2](alert_message_spec.md#8-usability-test-plan-20-participants)). **ESTIMATE**: a proposed gate, not a validated threshold. Report the numbers as measured. Do not round them up to meet it.

### 3.6 Stop rules (lab)

Stop the trial and go to the debrief if any of these happen:

1. The participant asks to stop, at any time. Stop at once. Say "That's fine. Thank you."
2. Distress, dizziness, headache, nausea, or a strong startle reaction.
3. The participant says they can't hear properly, or the sound is too loud. Turn it down, then check the cap.
4. The participant believes a real alert or a real ambulance is nearby. Stop, explain it is a test, and check they are calm before continuing.
5. Any sign that the participant is under 18. End the session, delete the record, and do not pay anything.
6. A researcher error: the wrong alert plays, or the wrong sheet is used. Stop, note it on the sheet, and restart from the next trial with a new random order.

The researcher stops and reports to the supervisor the same day for any stop under rules 2 to 5.

### 3.7 What to say (English; Hindi and Telugu versions must be made from the approved sheets)

- Opening: "Thank you for coming. This is a test. The messages are not real and no ambulance is coming. We are testing the message. You can stop at any time."
- Instruction: "After each message, say the one thing you would do: left, stay, stop, resume, or nothing. There are no wrong people, only clear and unclear messages."
- Between trials: "Ready for the next one?" Wait for a yes.
- Closing: "Thank you. Do you have any questions?" Then the interview.

**Do not:** give hints, explain the correct answer during a trial, or say "move right" for any reason.

---

## 4. Roadside observer sheet (Part B)

**Scope:** a closed or low-traffic road, a decoy test vehicle, **no real ambulance, no siren, no flasher, and no claim to be an ambulance** ([alert_message_spec.md §8.3](alert_message_spec.md#8-usability-test-plan-20-participants)). If the road cannot be closed, do not run this part.

### 4.1 Go or no-go (complete before every session)

| Check | Yes or no | Notes |
|---|---|---|
| Written permission from the institute, on file | | `[to confirm]` |
| Written permission from local police, on file | | `[to confirm]` |
| Ethics approval covers Part B at this exact site | | |
| Road is closed or low-traffic, chosen with the police | | |
| No real emergency vehicle is due on this route (check with police) | | |
| Decoy vehicle has no siren, no flasher, and no ambulance markings | | |
| At least 2 trained people on site: one observer, one marshal for traffic | | |
| Stop signal agreed with the marshal (for example a raised arm) | | |
| Weather is dry and daylight | | |
| Participant has signed the consent form, including box 9 | | |
| Participant has a helmet on (two-wheelers) and is willing to ride safely | | |

If any box is "no", do not start.

### 4.2 Per-run record

| Field | Entry |
|---|---|
| Date and start time | |
| Site (approved name) | |
| Route ID | |
| Participant code | |
| Vehicle type | Two-wheeler / car / auto / cab |
| Earphones or helmet audio | Wired / Bluetooth / none |
| Language | English / Hindi / Telugu |
| Alert case (from the session file) | Case 3 / Case 4 / Case 5 |
| Trigger time (from the decoy vehicle log) | |
| Lane position before the alert | |
| Lane position after the alert | |
| Shifted left within 10 s? | Yes / No |
| Slowed within 10 s? | Yes / No (speed from the observer's estimate or the speedometer, if allowed) |
| Near-miss? | Yes / No. If yes, stop and describe below. |
| Traffic (light, medium, heavy) | |
| Other notes | |

### 4.3 Stop rules (roadside)

Stop the test at once, and clear the road, if any of these happen:

1. **Any near-miss.** The spec says the test stops on any near-miss ([alert_message_spec.md §8.3.3](alert_message_spec.md#8-usability-test-plan-20-participants)). No exceptions.
2. The participant feels unsafe, or asks to stop.
3. The marshal or police give an instruction.
4. Traffic builds up or a real emergency vehicle is seen or heard.
5. Weather or light changes so that the road is no longer safe.

### 4.4 Gate

No near-miss, and at least 50% of riders shift left or slow within 10 seconds ([alert_message_spec.md §8.3.4](alert_message_spec.md#8-usability-test-plan-20-participants)). **ESTIMATE**: a proposed gate.

### 4.5 Observer notes (what not to record)

Do not record licence plates, faces, or anyone else's details. The observer records lane position and speed behaviour only.

---

## 5. Post-test interview guide (10 questions)

Ask each question in the participant's language. Record the answer as close to their words as you can. Do not correct or argue with what they say.

1. What did you hear or see first, and what did you do?
2. In your own words, what did the message ask you to do?
3. Was any part of the message confusing? Which part?
4. Did the voice or the banner help you more? Why?
5. When the message said "stay where you are", what did you think was happening?
6. Would you trust an alert like this? Why or why not?
7. How did it feel to be given this message while riding or driving?
8. Would you want to switch it off sometimes? When?
9. Did anything about the alert worry you, such as privacy, being watched, or being blamed if something went wrong?
10. If you could change one thing to make it clearer or safer, what would it be?

**Hindi (DRAFT, needs review by a native speaker):** the same 10 questions, asked in Hindi. Questions to be translated after the Telugu and Hindi reviewers are confirmed.

**Telugu (DRAFT, needs review by a native speaker):** the same 10 questions, asked in Telugu. Same note as above.

---

## 6. Recruitment message (for ethics review; do not send before approval)

**Channel rules:**
- Recruit directly and voluntarily. **Do not** recruit through a gig platform, an employer, or a platform's rider app. The app does not report to a platform ([privacy_design.md §6](privacy_design.md#6-gig-worker-law-and-rider-surveillance)).
- Any recruitment through a union needs written consent from the union, and no pressure from platforms ([privacy_design.md §6, design rule 4](privacy_design.md#6-gig-worker-law-and-rider-surveillance)).
- Do not message anyone under 18. Check the age in the message.

**English (DRAFT template):**

> Are you 18 or older, and do you ride a two-wheeler or drive a car, auto or cab in Hyderabad?
>
> We are a student research team at `[institution, to confirm]`. We are studying how a short voice message about an approaching ambulance is understood. We are testing the message, not you.
>
> Taking part is voluntary. You can stop at any time. No payment is promised yet. If a thank-you amount is offered after approval, it will be fixed in advance and will not depend on finishing or on your answers.
>
> The indoor part takes about `[30-45]` minutes (ESTIMATE). A roadside part is optional. We do not record your phone's location.
>
> `[to be replaced with text approved by the institute ethics committee]`
>
> To ask questions or to sign up, contact `[name, phone, email]`.

**Hindi (DRAFT, needs review by a native speaker):**

> क्या आपकी उम्र 18 वर्ष या उससे अधिक है, और आप हैदराबाद में दोपहिया चलाते हैं या कार, ऑटो या कैब चलाते हैं?
>
> हम `[संस्थान, पुष्टि करें]` के एक छात्र शोध दल से हैं। हम देख रहे हैं कि एम्बुलेंस आने पर फ़ोन से आने वाला छोटा संदेश कैसे समझा जाता है। हम संदेश की जाँच कर रहे हैं, आपकी नहीं।
>
> भाग लेना स्वैच्छिक है। आप कभी भी रुक सकते हैं। अभी कोई राशि का वादा नहीं है। यदि मंज़ूरी के बाद कोई राशि दी जाए, तो वह पहले से तय होगी और काम पूरा करने या आपके जवाबों पर निर्भर नहीं होगी।
>
> `[to be replaced with text approved by the institute ethics committee]`
>
> सवाल या पंजीकरण के लिए: `[नाम, फ़ोन, ईमेल]`।

**Telugu (DRAFT, needs review by a native speaker):**

> మీకు 18 ఏళ్లు లేదా అంతకంటే ఎక్కువ వయసు ఉందా, మరియు మీరు హైదరాబాద్‌లో ద్విచక్ర వాహనం లేదా కారు, ఆటో, క్యాబ్ నడుపుతారా?
>
> మేము `[సంస్థ, నిర్ధారించాలి]` నుండి విద్యార్థి పరిశోధన బృందం. అంబులెన్స్ వస్తున్నప్పుడు వచ్చే చిన్న సందేశాన్ని ఎలా అర్థం చేసుకుంటారో అధ్యయనం చేస్తున్నాము. మేము సందేశాన్ని పరీక్షిస్తున్నాము, మిమ్మల్ని కాదు.
>
> పాల్గొనడం స్వచ్ఛందం. ఎప్పుడైనా ఆపవచ్చు. ఇప్పటికి ఏ చెల్లింపు హామీ లేదు. ఆమోదం తర్వాత ఏదైనా చెల్లింపు ఇస్తే, అది ముందే నిర్ణయించబడుతుంది, పనులు పూర్తి చేయడంపై లేదా మీ సమాధానాలపై ఆధారపడదు.
>
> `[to be replaced with text approved by the institute ethics committee]`
>
> ప్రశ్నలు లేదా నమోదు కోసం: `[పేరు, ఫోన్, ఈమెయిల్]`.

---

## 7. Privacy notice reminder box

Source: the one-page notice in [privacy_design.md §7](privacy_design.md#7-plain-language-privacy-notice-draft-one-page). This box restates it for the study. It must not say anything §7 does not. If §7 changes, change this box.

> **Privacy reminder for this study** (DRAFT; matches [privacy_design.md §7](privacy_design.md#7-plain-language-privacy-notice-draft-one-page); not legal advice; not approved by an ethics committee)
>
> - **Your phone's location is not recorded in this study.** The lab part uses no location. The roadside part is watched by an observer, not logged by an app.
> - **The app's research sharing is not used here.** Any research sharing in the app is a separate choice, offered only in the app, with its own consent. It is not part of this study's consent form.
> - **We never sell your data**, and we never tell your employer or a platform what you did.
> - **We never use your answers to rate, pay or punish you.**
> - **We do not collect patient information.**
> - **You can stop at any time** with no effect on your job or account. You can ask us to see, fix or delete your data. We answer within 90 days ([privacy_design.md §3](privacy_design.md#3-pilot-data-research-and-measurement), point 5; the Rules allow up to 90 days, [PIB note](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf)).
> - **Contact:** `[name, email, address, to fill]`. You can also complain to the Data Protection Board of India.
> - **You must be 18 or older to take part.**
>
> `[to be replaced with text approved by the institute ethics committee]`

**Note for the researcher:** the 6-month and 30-day periods in this study are **ESTIMATES** from [privacy_design.md §3](privacy_design.md#3-pilot-data-research-and-measurement). The ethics committee sets the final ones.

---

## 8. Open items for the founder

1. Confirm the ethics body and whether it covers Part A (lab) before Part B (roadside), per [paper_plan.md §7](paper_plan.md#7-ethics-and-approvals) and [questions_for_founder.md §2](questions_for_founder.md#2-still-open-re-ranked).
2. Confirm the study title and the supervisor's name (not yet recorded in the docs).
3. Get the native-speaker reviewers for Hindi and Telugu (at least 5 speakers per language for the alert strings, per the spec).
4. Decide whether a thank-you amount is offered at all. The spec's ₹300 figure is an **ESTIMATE** that depends on a grant ([alert_message_spec.md §8](alert_message_spec.md#8-usability-test-plan-20-participants), [paper_plan.md §8](paper_plan.md#8-resources-and-funding-added-28-nov-2026)).
5. Confirm the coding in §3.4 and the lab volume cap in §3.1 with the supervisor.
6. Lawyer or CBIT legal cell: legal check L1 must pass before the two-wheeler screen is shown to any participant ([alert_message_spec.md §4c](alert_message_spec.md#4c-blocking-legal-check-l1-phone-screens-while-riding-or-driving)).
