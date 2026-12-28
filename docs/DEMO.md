# 2-minute demo script

For a GDG event. One person plays the patient, another plays the doctor.

Bhanwari Devi is made up. Never use a real patient's details. The Marwadi below was not written by a native speaker, so **ask one to check it before the event**.

## Before you start

- Run `pnpm dev --port 3001`, open http://localhost:3001 and allow the microphone.
- Keep the default model, Gemini Live 1.
- Do one full practice run on the event's internet. The assistant may ask in a different order or skip a question, so answer what it asks.

Say to the audience: "Many village patients speak Marwadi, and the doctor may not. This assistant listens in Marwadi, writes the doctor a note, and speaks the doctor's reply back in Marwadi. It does not diagnose."

## 1. The patient talks (about 60 seconds)

Start the call and let Dhapu greet you.

| When asked about | Patient says | English |
| --- | --- | --- |
| Name | म्हारो नाम भंवरी देवी है सा। | My name is Bhanwari Devi. |
| Age and village | म्हारी उमर बावन बरस है। जोधपुर कनै एक गांव में रैवूं। | I am 52. I live in a village near Jodhpur. |
| The trouble | म्हनै दो दिन सूं, नीं नीं, पांच दिन सूं ताव है। खांसी भी आवै है। | I have had fever for two days, no no, five days. I also have a cough. |
| Medicines | ताव आवै जद पेरासिटामोल री गोळी लेऊं। | I take a paracetamol tablet when the fever comes. |
| Reactions | नीं सा, कोई दवाई सूं कदै तकलीफ कोनी हुई। | No, no medicine has ever given me trouble. |
| Old illnesses | हां सा, म्हनै शुगर री बीमारी है। | Yes, I have sugar (diabetes). |
| Read-back | हां सा, सब सही है। | Yes, that is all correct. |

Press **बात पूरी हुई · End call**.

## 2. The doctor reads the note (about 20 seconds)

The note opens in Hindi. Press **English** if the audience needs it; the button names below are the English ones. Point out:

- Fever is noted as **five days**, not two. The assistant kept the correction.
- Allergies say **None (asked)**. If nobody had asked, it would say **Not asked**.
- If the call missed something, such as her age, **Still to ask** lists it for the doctor.

If something is wrong, say so. That is why the doctor confirms the note with the patient.

## 3. The doctor replies (about 40 seconds)

Paste this. It is sample text for the demo, not medical advice.

> Take paracetamol 500 mg, 1 tablet after food, 3 times a day for 3 days. Drink plenty of water. Get a blood sugar test tomorrow morning before eating. Come back if the fever is not gone in 3 days.

1. Press **Explain in Marwadi**.
2. Read the back-translation aloud. Check 500, 1 and 3. If a number went missing, a red box names it.
3. Press **I checked it**, then **Play to patient**.

## Optional: the emergency banner

Do this in a separate call, so it does not end up in Bhanwari Devi's note. Tell the audience it is acting. Never tap the 108 button during a demo, because it can place a real call.

| Patient says | English |
| --- | --- |
| म्हारी छाती में घणो दरद है, अर सांस कोनी आवै। | My chest hurts a lot and I can't breathe. |

The red banner should show chest pain and trouble breathing, with 108. The assistant should also stop its questions and tell the patient to call 108.

## Finish with the limits

"This is a demo, not a medical device. Nothing is saved, but the call is processed by Google and Agora. Real patients would need consent, a privacy review and a clinical review first."
