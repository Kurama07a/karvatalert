/* KarvatAlert sensor box: two RP-C18.3-ST thin-film pressure pads on an ESP32 DevKit.

   Sends one line 20 times a second over USB, at 115200 baud:
       KA,<pad 1 in mV>,<pad 2 in mV>
   The digital twin reads these lines through its "Connect sensor box" button (Chrome or Edge).

   Wiring, the same for each pad (a voltage divider):

       3V3 ──── pad ────┬──── GPIO34 (pad 1)  or  GPIO35 (pad 2)
                        │
                       10 kΩ
                        │
       GND ─────────────┘

   Untouched, a pad is above 10 MΩ, so its pin reads close to 0 mV. Pressing lowers the pad's
   resistance and the voltage rises, up to about 2–3 V for a hard press.
   Use 3V3, never 5V or VIN: the ESP32's pins take at most 3.3 V. */

const int PAD_PIN[2] = {34, 35};  // ADC1 pins: input only, and they keep working if Wi-Fi is turned on later
const int SAMPLES = 16;           // readings averaged per pad for each line, to smooth the ADC's noise
const int PERIOD_MS = 50;         // 20 lines a second; the twin assumes this rate (BOX_DT in src/sensor_box.js)

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);  // lets the ADC measure up to about 3.1 V
  Serial.println("KA-BOX ready");  // the twin ignores any line that doesn't start with "KA,"
}

void loop() {
  long mv[2];
  for (int p = 0; p < 2; p++) {
    long sum = 0;
    for (int i = 0; i < SAMPLES; i++) sum += (long)analogReadMilliVolts(PAD_PIN[p]);
    mv[p] = sum / SAMPLES;
  }
  Serial.printf("KA,%ld,%ld\n", mv[0], mv[1]);
  delay(PERIOD_MS);
}
