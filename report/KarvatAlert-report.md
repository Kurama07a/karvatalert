# KarvatAlert

**A smart honeycomb air mattress that eases pressure exactly where it builds, before a bedsore starts**

Technical report and presentation manual

GENESIS KGMU Med-Tech Hackathon 2026 · Problem 3: Preventing bedsores<br>
Team: Srishti Singh, Sparsh Gautam, Prakhar Shukla<br>
19 December 2026

> **Concept stage.** KarvatAlert is a product concept. The numbers in this report come from our interactive simulation (the "digital twin") and are illustrative; the thresholds are example rules that would need clinical validation.

![The KarvatAlert digital twin: the 3D mattress, the recorded scenarios and the nurse's phone app](img/03_hero_sacrum_relief.jpg)

*The KarvatAlert digital twin. Left: recorded scenarios. Centre: the mattress in X-ray view, easing pressure under the sacrum. Right: what the nurse sees on their phone.*

---

## Contents

1. Summary
2. The problem
3. The product
4. How it works
5. Safety and edge cases
6. The digital twin (simulation)
7. Presentation manual and script
8. Questions the jury may ask
9. Limitations and next steps
10. References

---

## 1. Summary

KarvatAlert is a hospital air mattress made of **187 small hexagonal air cells**, each about 10 cm across, under a wipe-clean quilted cover. A thin **pressure-map sheet** over the cells measures the pressure under every cell. When one spot of the body (an elbow, a heel, the sacrum) stays above the patient's limit, the bed lets air out of **only the few cells under that spot**, about a 3 cm dip, and firms up the **ring of cells around it** a little. The rest of the mattress does not move.

After a rest the cells refill and the bed re-checks. If it cannot bring the pressure down by itself, it does not pretend: the nurse's phone gets an alert, and the nurse can **tilt the patient from the phone**. The mattress inflates gradually from one side to the other, making a smooth slope with no lifting and no pillows.

| | |
|---|---|
| Air cells | 187 hexagonal cells, 10 cm across, 22 rows |
| Valves | 69, one per cell group: single cells under the head, elbows and heels; pairs under the sacrum, buttocks and shoulder blades; groups of up to 4 elsewhere |
| Sensing | Pressure-map sheet over every cell; temperature and humidity under the sacrum and heels; one air-pressure sensor on the manifold |
| Control | ESP32 controller, rules based on measured pressure × time, Braden-based limit |
| Nurse interface | Phone app with a live pressure map, hotspot list, alerts, tilt control and a handover log |
| Safety | Valves hold air in a power cut, battery keeps sensing and alarms running, over-pressure guard, leak and sensor-fault detection |

---

## 2. The problem

Bedsores (pressure injuries) form when skin and tissue over bone are squeezed for too long. They are common, painful and largely preventable.

| Figure | What it means |
|---|---|
| **15.4%** | of adults in a central-India public hospital ICU developed a new pressure injury (Aug–Oct 2024) [5] |
| **21.7%** | of immobile orthopaedic patients in India developed bedsores when given written advice only [2] |
| **1:20+** | nurse-to-patient ratio reported in Indian district hospitals, against about 1:3 advised [6] |
| **5–8 days** | extra hospital stay for each pressure injury [8] |

Why current care falls short:

1. **Turning depends on memory.** In an ICU trial, only 54% of turns were done on time without a sensor [1].
2. **One schedule for everyone.** A fixed two-hourly timer ignores where pressure actually builds.
3. **Early damage is hard to see,** especially on darker skin.
4. **Active mattresses are costly.** Alternating-pressure air mattresses cost at least £1,000 per bed in the UK [7], and cheaper alternating pads cycle on a fixed timer without knowing where the weight is.

Sensing helps: in a 1,312-patient ICU trial, sensor-guided turning cut new pressure injuries from 2.3% to 0.7% and raised on-time turns from 54% to 67% [1].

---

## 3. The product

### 3.1 What is inside the mattress

![Exploded view: patient, cover, pressure-map sheet, honeycomb cells, then the air system under the bed](img/13_exploded.jpg)

*Exploded view. From the top: patient, quilted cover, pressure-map sheet, the honeycomb of 187 air cells with foam walls and base, and the air system under the bed.*

From the top down:

1. **Quilted, wipe-clean cover**, stitched in the same honeycomb as the cells under it.
2. **Pressure-map sheet.** A thin sensing layer (Velostat-type or fabric pressure sensor) that reads the pressure over every cell.
3. **Honeycomb of 187 air cells**, 10 cm across, in 22 rows of 9 and 8. Foam side and end walls hold the shape; a foam base sits underneath.
4. **Temperature and humidity sensors** (SHT31) under the sacrum and under the heels.
5. **Under the bed:** an air pump, an air manifold, a bank of 69 valves with one thin tube per cell group, one air-pressure sensor on the manifold, the ESP32 controller, a backup battery, and a bedside light and buzzer.

![The honeycomb in X-ray view, coloured by pressure](img/02_honeycomb_xray.jpg)

*X-ray view of a calm patient: each cell is coloured by the pressure the sheet reads over it. The sacrum and heels carry the most.*

### 3.2 Why a honeycomb, and how the valves are grouped

Big zones move too much body. If a whole "shoulder zone" deflates because the elbow is under pressure, the trunk drops with it. With small cells the bed can act on **just the spot that needs it**: one cell under an elbow, one under a heel, a few under the sacrum.

One valve per cell (187 valves) would be the finest control but costs the most. KarvatAlert uses a middle way: **the sheet reads every cell, and the valves drive small groups**. Groups are smallest where bedsores form most.

| Where | Cells per valve | Groups |
|---|---|---|
| Back of the head, both elbows, both heels | 1 | 22 |
| Sacrum, buttocks, shoulder blades | 2 | 11 |
| Everywhere else | 3 to 4 | 36 |
| **Total** | **187 cells** | **69 valves** |

Cells in one group share air, so they rise and fall together. The pressure-map sheet still reads every cell separately.

### 3.3 Sensing

- **Pressure over every cell.** The pressure-map sheet gives a reading in mmHg for each of the 187 cells, many times a minute. This is the pressure on the skin side, which is what matters for bedsores.
- **Air pressure.** One sensor on the manifold checks a group's air pressure whenever its valve opens. It confirms the pump did its job, spots leaks, and is the over-pressure guard.
- **Skin microclimate.** Temperature and humidity under the sacrum and heels. Warm, wet skin breaks down faster, and warming can come before visible redness.
- **Presence.** When every cell loses its load at once, the patient has left the bed.

### 3.4 Air system

![Air system under the bed: pump, valve bank, controller and battery](img/14_air_system.jpg)

*Under the bed: the pump feeds one manifold; a bank of 69 valves sends air through thin tubes up through the bed base into each cell group.*

- **Pump and manifold:** one pump fills any group through its valve.
- **Valves:** each group's valve opens to fill or to let air out. Valves are normally closed, so cells keep their air in a power cut.
- **Battery:** keeps sensing, the light, the buzzer and the phone alerts running when mains power fails.

### 3.5 Nurse phone app

<p>
<img src="img/08_phone_elbow.jpg" alt="Phone app: pressure map with the left elbow off-loaded" width="31%">
<img src="img/11_phone_tilt_alert.jpg" alt="Phone app: alert asking the nurse to tilt the patient" width="31%">
<img src="img/16_phone_shift_log.jpg" alt="Phone app: shift KPIs and handover log" width="31%">
</p>

*Left: the live pressure map, with the softened cell under the left elbow outlined dark blue and its firmer ring light blue. Centre: an alert asking the nurse to tilt the patient. Right: shift numbers and the handover log.*

The nurse gets a companion app on their own phone, not a desktop dashboard:

- **Ward:** every bed with a coloured status dot.
- **Bed:** status line (for example "Easing pressure: left elbow"), a live honeycomb pressure map, a hotspots list ("Left elbow · 38 → 14 mmHg · easing"), Tilt left / Flat / Tilt right, and buttons for *Skin checked* and *Pad changed*.
- **Alerts:** push notifications with one-tap actions.
- **Shift:** hotspots eased, nurse alerts, tilts, repositions, skin checks, pad changes, and a handover log that can be copied.

---

## 4. How it works

### 4.1 The weight never changes

The patient's weight is fixed (65 kg in our examples). Pressure on a spot is the weight resting on it divided by the contact area. So the bed cannot make weight disappear. It can only:

- **spread it**: a softer cell lets the body sink in a little, so the contact area grows, and
- **move it**: a softer cell pushes back less, so the cells around it carry more of that body part's weight.

Every reading in the simulation obeys this, and the "Try it yourself" panel shows the total on the mattress staying at 65.0 kg whatever you do. When one spot gets more weight (a patient leaning on an elbow, or sliding down the bed onto the sacrum), every other spot gets a little lighter.

### 4.2 The limit

Each patient gets a pressure limit from their **Braden score** (risk of pressure injury). Higher risk means a lower limit. The example rule we use:

| Braden score | Bed acts above |
|---|---|
| 12 or lower (high risk) | 30 mmHg |
| 13–14 | 32 mmHg |
| 15–18 | 34 mmHg |
| 19 or higher | 36 mmHg |

In the real bed the trigger is **pressure × time**: a spot must stay above the limit long enough for this patient. In the simulation it takes about 1.6 seconds so you can watch it happen. These values are an example and would be set with clinicians.

### 4.3 The algorithm: one hotspot at a time, each with its own ring

All decisions use **measured** pressures from the sheet.

1. **Find the hotspot.** Cell groups that have stayed above the limit, and any neighbours already close to it (within 85%), form one hotspot.
2. **Check the ring.** The groups around the hotspot will take its weight. The bed predicts how much each would carry and **leaves out any that would reach their own limit**. If nothing is left in the ring, it escalates (step 7).
3. **Make a small dip.** Let air out of only the hotspot's cells (to 70% fill, about a 3 cm dip; gentler, 80%, under the head) and firm up the ring a little (112%). Nothing else moves.
4. **Re-measure.** If the hotspot is now under the limit: success, logged with the ring's new values. If not, refill and escalate.
5. **Rest.** The hotspot rests: about 30 minutes in the real bed, 7 seconds in the simulation. If a ring cell carrying the extra weight reaches its own limit, the rest ends early.
6. **Refill and re-check.** The cells refill slowly. Under the limit: back to normal. Over the limit again: relieve again; a second failure in a row escalates.
7. **Escalate.** A red alert on the nurse's phone with the right action: *tilt the patient* (sacrum, buttocks, shoulder blades), *move the arm* (elbow), *reposition the legs* (heels), or *reposition the head*.

Several hotspots are handled **at the same time**, each with its own ring.

![Only the cell under the left elbow dips](img/07_elbow_xray.jpg)

*Pressure on the elbow: one cell (blue) under the left elbow has softened. Left elbow 37 → 13 mmHg; everything else is unchanged.*

![The cover over the elbow dip](img/06_elbow_cover.jpg)

*The same moment without X-ray: the arm settles slightly into its dip; the back and pelvis do not move.*

### 4.4 Results in the simulation

Patient 65 kg, Braden 12 (limit 30 mmHg). Calm readings: head 16, shoulder blades 20, sacrum 26, buttocks 20, elbows 18, calves 12, heels 22 mmHg.

| Situation | Bed's response | Result |
|---|---|---|
| Patient leans on the left elbow: 38 mmHg | Softens 1 cell (1 valve), firms the ring | Elbow → about 11 mmHg; ring 12–16 |
| Both heels: 38 mmHg | Softens the cell under each heel | Heels → about 14 mmHg |
| Slides down the bed, sacrum 38 mmHg | Softens 6 cells (3 valves), firms 14 around them | Sacrum → 20 mmHg or less; ring about 23 |
| Leans on the left shoulder blade: 36 mmHg | Softens 2 cell pairs, firms the ring | Shoulder blade → about 16 mmHg |
| Right elbow 36 and left heel 37 together | Two separate dips, each with its own ring | 11 and 14 mmHg |
| Heavy patient sinking, sacrum 44 mmHg | Softens, re-measures: still 42 → refills and alerts the nurse | Nurse taps Tilt left: 15° tilt, sacrum 23, left buttock 21 |

Every scenario returns to normal afterwards, with the weight on the mattress staying at 65.0 kg throughout.

![Two dips at once](img/10_two_spots_top.jpg)

*Two spots at once, seen from above in X-ray: the right elbow and the left heel each get their own dip and ring.*

![Sacrum relief](img/05_sacrum_xray.jpg)

*Sacrum pressure builds up: the cells under the sacrum soften and the ring around them takes the weight (38 → 20 mmHg).*

### 4.5 Tilting without lifting

When local relief is not enough, the nurse taps **Tilt left** or **Tilt right** on the phone. Each cell group's fill is graded across the width of the mattress, from 40% on the down side to 135% on the up side. The head cells stay level. This forms a **smooth slope** that rolls the patient about 15°. No lifting and no pillows. Weight moves to the down side and the sacrum's load rolls onto the lower buttock. In our example the sacrum goes from 44 to 23 mmHg. The phone then asks for a skin check, and the nurse levels the mattress (Flat) once the patient has settled.

![Mattress tilt](img/12_tilt_foot.jpg)

*From the foot of the bed: the mattress has tilted the patient 15° to the left as a smooth slope.*

### 4.6 Skin microclimate

The bed cannot dry or cool skin by itself, so it tells the nurse:

- Humidity under the sacrum or heels at 75% or more: **"Skin wet: change the pad and dry the skin."**
- Skin warming 1.5 °C above this patient's normal: **"Skin warming: check the skin."**

The nurse taps *Pad changed* or *Skin checked*, which is logged.

---

## 5. Safety and edge cases

| Situation | What the bed does |
|---|---|
| **Relief not enough** | Refills, raises a red alert with the right action (tilt, move the arm, reposition the legs or head). Never claims success it did not measure. |
| **Ring near its own limit** | Leaves those cells out of the ring before acting; ends a rest early if the ring reaches the limit. |
| **Patient leaves the bed** | Every cell loses its load at once: red "Bed 12 is empty" fall-risk alert. |
| **A cell group leaks** | The pump tops it up when it drops below 80% of its target; after the first top-up the phone reports a possible leak. |
| **Power cut** | Valves stay shut so every cell keeps its air; the battery keeps sensing, the light, the buzzer and alerts running; if pressure builds on battery, the phone asks the nurse to reposition by hand. Low battery is a red alert. |
| **Sensor sheet fault** | Readings that make no sense are ignored, not acted on; the phone asks for the sheet to be reconnected. |
| **Pump stuck on** | The over-pressure guard cuts the pump at 45 mmHg air pressure and vents the cells; the phone asks for a service. |
| **Tilt** | Smooth slope of about 15°, head level, no lifting. Not possible on battery (pump off). |

The bedside light shows green (all well), amber (check) or red (act now), with an optional buzzer.

---

## 6. The digital twin (simulation)

### 6.1 What it is

An interactive 3D model of KarvatAlert that runs in a web browser. A skinned figure of a 65 kg patient rests on the mattress; a gravity and joint-limit solver lets the body settle into the cells, so dips, clearances and tilts look realistic. The phone app beside it shows exactly what the nurse would see. A small tag reads "Concept simulation · illustrative values" at all times.

- **Live:** see the repository README for the public link.
- **Offline copy:** `KarvatAlert-digital-twin-offline.html` works with no internet (three.js is built in). Use this on the venue laptop.

![The full simulation page](img/01_full_calm.jpg)

### 6.2 How to use it

- **Camera:** Overview, Side, Air system, Heels, Foot end, Top. Drag to turn, scroll or pinch to zoom, hover any part for a label.
- **X-ray:** makes the cover see-through and colours every cell by pressure.
- **Exploded:** lifts the layers apart: patient, cover, sheet, cells, air system.
- **Scenarios tab:** 13 recorded situations with captions. Each step waits for the bed to finish its action, so the captions always match. Use Back / Next / Pause, or the arrow keys and space bar.
- **Try it yourself tab:** sliders for 12 spots (head, both shoulder blades, sacrum, both buttocks, both elbows, both calves, both heels), skin humidity and temperature, events (leaves bed, air leak, power cut, sheet fault, pump stuck) and *Reset to a calm patient*. Drag a slider above the limit and watch the bed act; the slider comes back down by itself.
- **Phone:** tap the tabs (Ward, Bed 12, Alerts, Shift) and the buttons (Tilt, Skin checked, Pad changed, alert actions); they work.
- **Braden score:** change it on the phone to see the limit change.

The 13 scenarios: sacrum pressure builds up · pressure on the elbow · heels under pressure · two spots at once · relief isn't enough · weight on the left shoulder blade · wet pad · skin warming · patient leaves the bed · a cell group loses air · power cut · sheet fault · pump stuck on.

![Try it yourself](img/15_try_it_yourself.jpg)

*Try it yourself: the left elbow and right heel pushed above the limit; both sliders show "bed acting" while the weight on the mattress stays at 65.0 kg.*

### 6.3 How it is built

- One self-contained HTML page; three.js r128 for the 3D view. No server.
- `src/model.js`: honeycomb layout, valve groups, body contact spots, the weight-conserving pressure model, the rules, events and the tick loop.
- `src/scene3d.js`: the skinned patient and nurse, the body-settling solver, the instanced honeycomb cells, the cover, the sheet, the air system and the labels.
- `src/ui.js`: the phone app, the scenarios and the sliders.
- Tested headlessly in Chromium: all 13 scenarios end back at normal, the weight on the mattress stays at 65.0 kg, and there are no errors.

---

## 7. Presentation manual and script

### 7.1 Plan

Adjust to your slot. This plan assumes about **10 minutes**: 6 minutes of slides, 3 minutes of live demo, 1 minute to close, then questions.

| Time | Slide or demo | Speaker (suggested) |
|---|---|---|
| 0:00–0:30 | 1. Title | Srishti |
| 0:30–1:30 | 2. The problem | Srishti |
| 1:30–2:15 | 3. Why current care falls short | Srishti |
| 2:15–3:15 | 4. Our solution | Sparsh |
| 3:15–4:30 | 5. How it works | Sparsh |
| 4:30–5:30 | 6. The pressure-relief loop | Sparsh |
| 5:30–6:15 | 7. The nurse's phone app | Prakhar |
| 6:15–9:15 | Live demo (simulation) | Prakhar drives, Sparsh narrates |
| 9:15–10:00 | 8. Thank you | Srishti |

### 7.2 Before you go on

- Laptop charged, the **offline copy** open in Chrome in full screen (F11). Do not rely on venue Wi-Fi.
- Close other tabs; turn notifications off; buzzer sound off unless you want it.
- Run *Reset to a calm patient* once, then switch to the Scenarios tab.
- Practise the three demo scenarios end to end at least twice. Know the keys: → next step, ← back, space pause, Esc close.
- One person drives the laptop, one narrates, one watches the jury and the time.

### 7.3 Slide-by-slide script

**Slide 1 – Title (Srishti, 30 s)**
"Good morning. We are Srishti, Sparsh and Prakhar. Our problem is bedsores. Our answer is KarvatAlert: a smart air mattress that finds where pressure builds and eases it exactly there, before a bedsore starts."

**Slide 2 – The problem (Srishti, 60 s)**
"Bedsores are common and preventable. In a central-India ICU, 15.4% of adults got a new one. Among immobile orthopaedic patients given only written advice, it was 21.7%. Our wards run at one nurse to twenty patients or more, and each bedsore adds five to eight days in hospital. The care is simple — move the pressure — but at 2 a.m. with twenty patients, it does not happen on time."

**Slide 3 – Why current care falls short (Srishti, 45 s)**
"Turning depends on memory: without a sensor, only about half of turns happen on time. A two-hour timer treats every patient and every spot the same. Early damage is hard to see, especially on darker skin. And active mattresses are expensive, while cheap alternating pads cycle blindly without knowing where the weight is."

**Slide 4 – Our solution (Sparsh, 60 s)**
"KarvatAlert is a mattress of 187 small air cells in a honeycomb, each about ten centimetres across, under a normal wipe-clean cover. A thin pressure-map sheet reads the pressure under every cell. Valves drive small groups: one cell per valve under the head, elbows and heels, where bedsores form most. Temperature and humidity sensors sit under the sacrum and heels, and the nurse gets everything on their phone."

**Slide 5 – How it works (Sparsh, 75 s)**
"Here is the idea in one picture. The patient leans on the left elbow: 38 millimetres of mercury, above this patient's limit of 30. The bed lets air out of only the one cell under the elbow — about a three-centimetre dip — and firms up the ring of cells around it a little. The elbow drops to about 11. The back and pelvis do not move. The patient's weight never disappears: it moves onto the ring, and the bed checks the ring can take it before it acts."

**Slide 6 – The pressure-relief loop (Sparsh, 60 s)**
"The loop runs all the time. Sense every cell. Track pressure × time against a limit set from the Braden score. When a spot stays over its limit, check the ring, make a small dip, and re-measure. If it worked, the cells rest — about thirty minutes — then refill slowly and re-check. If it did not work, the bed does not pretend: it alerts the nurse with the right action, like tilting the patient, which the mattress can do itself from the phone."

**Slide 7 – The nurse's phone app (Prakhar, 45 s)**
"The nurse does not need another screen at the station. Their phone shows every bed, a live pressure map, the hotspots being eased, and alerts with one-tap actions: tilt left or right, skin checked, pad changed. The shift view counts hotspots eased and alerts, and writes the handover log for them. Let us show you."

**Live demo (Prakhar drives, Sparsh narrates, about 3 minutes)** — see 7.4.

**Slide 8 – Thank you (Srishti, 45 s)**
"So: small cells, measured pressure, local relief, and the nurse in the loop when the bed cannot do it alone. KarvatAlert moves pressure off the body before a bedsore starts. Thank you — we would love your questions."

### 7.4 Live demo choreography

Use the simulation in full screen. Read the caption box if you lose your place; it always matches the bed.

**1. Pressure on the elbow (about 70 s).** Scenarios tab → *2 Pressure on the elbow*.

- Step 1 (X-ray): "Each elbow rests on a single cell with its own valve."
- Step 2: "The patient leans on the left elbow: 38. Watch the phone." Point at the phone status.
- Step 3 (no X-ray): "Only the cell under the elbow softens. The arm settles; the back doesn't move."
- Step 4 (X-ray): "Elbow down to about 11. The blue cell is the one that softened." Point at the phone map's blue outline.
- Press → to finish: "After the rest it refills and re-checks. Back to normal."

**2. Two spots at once (about 40 s).** *4 Two spots at once*. "The right elbow and the left heel at the same time: two small dips, each with its own ring. Nothing else changes."

**3. Relief isn't enough (about 70 s).** *5 Relief isn't enough*.

- "A heavier patient sinks: the sacrum is at 44. The bed tries — and the body sinks with the cells."
- When the red alert appears: "The bed doesn't pretend. The nurse's phone asks for a tilt." Point at the phone alert.
- "The nurse taps Tilt left. The cells inflate gradually across the bed: a smooth 15° slope. No lifting, no pillows. Sacrum below the limit."
- "Skin check, then level the bed. Back to normal."

**4. Optional, if time allows (20 s each).** Press *Exploded* to show the layers, or *Air system* to show the pump and the 69 valves. Or invite a judge: Try it yourself → drag any slider above 30 and watch the bed bring it back.

If anything misbehaves: press *Close*, then *Reset to a calm patient* (Try it yourself tab), and restart the scenario. Every scenario starts from a calm patient.

---

## 8. Questions the jury may ask

**How do you measure pressure?**
A thin pressure-map sheet over the cells (Velostat-type or a fabric pressure sensor) gives a reading for each of the 187 cells. One air-pressure sensor on the manifold checks each group's air when its valve opens, catches leaks, and guards against over-pressure.

**Why a honeycomb instead of a few big zones?**
Big zones move too much body: softening a whole shoulder zone drops the trunk. Small cells let the bed act on just the elbow, heel or sacrum, so relief is local and the rest of the body is undisturbed.

**Why 69 valves and not 187?**
Cost and reliability. The sheet still reads every cell, but valves drive small groups, and groups are single cells where bedsores form most (head, elbows, heels). One valve per cell is a future high-end option.

**Where does the weight go when a cell softens?**
Onto the ring around it. The bed predicts the ring's new pressure and leaves out any cell that would go over its own limit before it acts. If there is nowhere to put the weight, it alerts the nurse instead.

**What if the bed cannot bring the pressure down?**
It refills the cells and raises a red alert with the right action. For the sacrum, the nurse can tilt the patient from the phone; the mattress does the tilting.

**Is the tilt safe?**
It is a gentle, smooth slope of about 15°, built by grading the fill across the bed; the head cells stay level and nothing lifts the patient. Dips are about 3 cm. An over-pressure guard cuts the pump at 45 mmHg air pressure.

**What happens in a power cut?**
Valves are normally closed, so every cell keeps its air. The battery keeps sensing, the light, the buzzer and phone alerts running.

**Does pressure alone cause bedsores?**
No: shear, moisture, heat and nutrition matter too. That is why we track humidity and skin temperature under the sacrum and heels, and why the bed supports the nurse rather than replacing turning and skin checks.

**Where do the limits come from?**
From the Braden score, using an example rule (30–36 mmHg). Real limits and times would be set with clinicians and validated.

**How is this different from an alternating air mattress?**
Alternating mattresses inflate and deflate fixed sets of cells on a timer. KarvatAlert measures where the weight is, acts only there, checks the result, and tells the nurse when it cannot cope.

**Hygiene?**
The cells are sealed inside a wipe-clean cover, like existing hospital air mattresses.

**What does the simulation show, and what is illustrative?**
The simulation shows the product's behaviour and control logic, with a weight-conserving pressure model. The specific pressure numbers are illustrative; real values would come from testing with a pressure-mapping system on volunteers.

---

## 9. Limitations and next steps

- **Numbers are illustrative.** Pressures in the simulation come from a simplified model of a 65 kg patient. Next: pressure mapping on volunteers to tune cell size, dip depth and ring firmness.
- **Thresholds need clinical input.** The Braden-based limits and the rest time are examples. Next: agree them with wound-care nurses and clinicians.
- **Sensing accuracy.** Low-cost pressure-sensitive sheets drift and vary with temperature. Next: compare against a reference pressure-mapping system and calibrate.
- **Shear and moisture.** Only partly addressed (microclimate alerts). Next: explore a breathable, low-friction cover.
- **Cost and manufacturing.** A honeycomb bladder with 69 valve groups must be made cheaply and reliably. Next: costed bill of materials, a moulded valve manifold, and a single-bed pilot.
- **Clinical evidence.** Next: a pilot on a ward measuring time above the limit, nurse alerts answered on time, and new pressure injuries per 1,000 patient-days.

---

## 10. References

1. Pickham D, et al. *International Journal of Nursing Studies*, 2018. PMID 29331656. Wearable-sensor randomised trial, 1,312 ICU patients.
2. Kathirvel S, et al. *Journal of Family Medicine and Primary Care*, 2021. PMID 34041164. Immobile orthopaedic patients, India.
3. Chauhan VS, et al. *Journal of Wound Care*, 2005. PMID 15656466. Pressure-ulcer prevalence in an Indian university hospital.
4. EPUAP / NPIAP / PPPIA. International Pressure Injury Guideline 2025: Heels. internationalguideline.com/heels
5. Central-India public hospital ICU cohort, Aug–Oct 2024 (15.4% new pressure injuries), reported by EMJ Reviews.
6. Nurse-to-patient ratios in Indian district hospitals, Deccan Herald.
7. PRESSURE 2 trial: air vs foam mattresses, University of Leeds.
8. Extra length of stay per pressure injury: HFMA, 2021.
