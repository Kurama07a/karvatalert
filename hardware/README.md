# Sensor box: two pressure pads that drive the digital twin

A shoebox with two thin-film pressure pads on top, read by an ESP32 and plugged into the laptop by USB.
Press a pad and the twin puts more weight on that spot of the body: the sacrum or a heel goes red, the bed softens
the cells under it, and the reading comes down even while you keep pressing. Let go and the spot returns to calm.

## Parts

| Part | Notes |
|---|---|
| ESP32 DevKit (38-pin, ESP-WROOM-32) | Any ESP32 DevKit works. |
| 2 × RP-C18.3-ST thin-film pressure pads | 18.3 mm round, 20 g to 6 kg. Same as DFRobot SEN0294. |
| 2 × 10 kΩ resistors | Brown, black, orange bands. |
| Breadboard | Half size is enough. |
| Jumper wires | 4 male-to-female for the ESP32. 4 female-to-male, 20 cm or longer, for the pads. 4 short male-to-male. |
| Micro-USB **data** cable | Some cables only charge, and the laptop won't see the board through them. |
| For the box | A shoebox, a few small balloons, a sheet of stiff cardboard, 2 squares of foam or felt about 4 cm across, tape. |

## Wiring

Each pad is a resistor whose resistance falls when pressed: above 10 MΩ untouched, a few kΩ pressed hard.
With a 10 kΩ resistor it forms a voltage divider, so the ESP32 reads about 0 V untouched and 2–3 V for a hard press.

```
        3V3 ───────┬──────────────┐
                   │              │
                 pad 1          pad 2
                   │              │
   GPIO34 ─────────┤              ├───────── GPIO35
                   │              │
                 10 kΩ          10 kΩ
                   │              │
        GND ───────┴──────────────┘
```

The simplest layout keeps the ESP32 off the breadboard and runs 4 wires from it. The board is wide and covers
most of a breadboard's holes.

| ESP32 pin (label on the board) | Goes to |
|---|---|
| **3V3** | the breadboard's + rail |
| **GND** | the breadboard's − rail |
| **34** (may be labelled D34, G34 or IO34) | pad 1 row |
| **35** (D35, G35, IO35) | pad 2 row |

On the breadboard, for each pad:
1. Put the pad's two wires into two separate rows, say rows 10 and 11. Push female-to-male jumpers onto the pad's
   pins so the pad can sit in the box. Either way round works, because a pad has no polarity.
2. Connect row 10 to the + rail (3V3).
3. Connect row 11 to the ESP32's pin 34, and put a 10 kΩ resistor from row 11 to the − rail (GND).
4. Do the same for pad 2 in rows 20 and 21, with row 21 going to pin 35.

On long breadboards the + and − rails are often split halfway: there is a gap in the red and blue lines. If yours
has a gap, bridge it with a jumper, or keep everything on one half. Also make sure the GND wire lands on the same
rail as the resistors.

**Important:**
- Use **3V3**, never **5V** or **VIN**. The ESP32's pins take at most 3.3 V.
- Don't solder onto the pad's pins: the plastic film melts.
- Don't bend the pad's tail close to the round head.

## Building the box

1. Line the shoebox with half-inflated balloons. These are the air cells.
2. Lay the stiff cardboard on top. The pads need a firm surface under them to read reliably.
3. Tape the pads onto the cardboard and label them, for example "Sacrum" and "Heel".
4. Tape a foam or felt square over each pad. A palm press then spreads onto the pad's small 18 mm disc, like a
   body does.
5. Run the wires out through a hole in the side, and tape the breadboard and ESP32 to the outside.

## Putting the sketch on the ESP32

The sketch is [sensor_box/sensor_box.ino](sensor_box/sensor_box.ino). It sends `KA,<pad 1 mV>,<pad 2 mV>`
20 times a second.

1. **Linux only, once:** let your user open serial ports, then log out and back in:
   `sudo usermod -aG dialout $USER`. Check with `groups`: it should list `dialout`.
2. Install **Arduino IDE 2**, from arduino.cc or with `flatpak install flathub cc.arduino.IDE2`.
3. Add ESP32 support:
   - Open *File → Preferences → Additional boards manager URLs* and add
     `https://espressif.github.io/arduino-esp32/package_esp32_index.json`.
   - In *Tools → Board → Boards Manager*, search **esp32** and install **esp32 by Espressif Systems**.
4. Plug in the ESP32. Choose *Tools → Board → esp32 → **ESP32 Dev Module***, and *Tools → Port →*
   `/dev/ttyUSB0`, or `/dev/ttyACM0` on boards with a CH9102 USB chip (on Windows, a COM port).
5. Open `sensor_box.ino` and click **Upload** (the → arrow). If it sits at `Connecting....`, hold the board's
   **BOOT** button until the upload starts.
6. **Check it:**
   - Open *Tools → Serial Monitor* at **115200** baud. You should see `KA,0,0` lines.
   - Press pad 1: the first number rises to roughly 1000–2500.
   - **Close the Serial Monitor before connecting the twin.** Only one program can use the port at a time.

## Connecting to the twin

Use **Chrome or Edge**. Firefox and Safari have no Web Serial.

1. Open the twin: run `python3 serve.py` and go to http://localhost:8000 (the phone link also needs this), or
   open `index.html` directly.
2. Click **Connect sensor box**, then **Connect**, and pick the board's port.
3. Click **Calibrate**:
   - keep your hands off the pads for 1.5 s;
   - then press each pad, one after the other, as hard as you will in the demo.

   That press now reads 60 mmHg. The calibration is remembered in this browser.
4. Choose which spot each pad stands for. Defaults: pad 1 the sacrum, pad 2 the right heel.

A press takes over from a playing scenario, as a slider does. When nothing is pressed, the box leaves the
scenarios and sliders alone.

## Every time after that

The sketch stays on the ESP32, so there's nothing to upload again. You can unplug the board at any time.
1. Plug the ESP32 in. It starts sending readings within a second.
2. Open the twin the same way as before, for example `python3 serve.py` and then http://localhost:8000.
3. Click **Connect sensor box**, then **Connect**, and pick the port.

The calibration and each pad's spot are remembered, but only in the same browser at the same address. Calibrate
again on a new laptop, in another browser, or when you open the page from the `.html` file.

Before a demo, open the Sensor box dialog and press each pad. Its mV number should rise. Jumpers work loose
when a breadboard is carried around.

## Troubleshooting

| What you see | Try |
|---|---|
| No port in the list | Use a data cable, not a charge-only one. On Linux, check `groups` for `dialout`, and log out and back in after adding it. |
| The port appears, then vanishes a second later (Linux) | The braille driver may be grabbing the USB chip: `sudo dnf remove brltty`, or `sudo apt remove brltty`. |
| Upload stuck at `Connecting....` | Hold **BOOT** while it connects. |
| Twin: "Could not open the port" | Close the Arduino Serial Monitor. |
| Twin: "No readings yet" | Upload the sketch, then press **EN** on the board to restart it. |
| The number stays near 0 when you press | Check that the pad's row goes to 3V3, the other row to pin 34 or 35, and the resistor to GND. |
| The number goes **down** when you press | The pad and resistor are swapped: the pad goes to 3V3, the resistor to GND. |
| A light press barely registers | Use 22 kΩ or 47 kΩ resistors instead of 10 kΩ, then calibrate again. |
| Readings jump around | Press through the foam square, and check for loose jumpers. |
