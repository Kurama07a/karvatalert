/* Pin finder: a wiring check for the sensor box.

   Reads all six ESP32 pins that can measure a voltage while Wi-Fi is on (ADC1) and prints them
   10 times a second, in the order they sit on the board, starting from the 3V3 end:
       PF,36:<mV>,39:<mV>,34:<mV>,35:<mV>,32:<mV>,33:<mV>
   On the board these pins are labelled VP (36), VN (39), G34, G35, G32 and G33.
   Press a pad and watch which number rises: that is the pin the pad is really wired to.
   A pin with nothing connected may drift. A pin with its 10 kΩ resistor to GND sits at about 142.

   When you're done, upload sensor_box.ino again. */

const int PINS[6] = {36, 39, 34, 35, 32, 33};

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);
}

void loop() {
  Serial.print("PF");
  for (int p = 0; p < 6; p++) {
    long sum = 0;
    for (int i = 0; i < 16; i++) sum += (long)analogReadMilliVolts(PINS[p]);
    Serial.printf(",%d:%ld", PINS[p], sum / 16);
  }
  Serial.println();
  delay(100);
}
