# USB Serial

Userspace USB Host Serial extension for LEGO® MINDSTORMS® EV3 (`pxt-ev3`).

Automatically discovers and connects (with hot-plug reconnect) to USB Serial devices plugged into the EV3's side **USB-A Host** port via Linux `usbfs` / `devio` (`/dev/bus/usb`, `/proc/bus/usb`, or `/sys/bus/usb/devices`), without requiring kernel modules (`cdc-acm`, `cp210x`, `ch341`).

## Supported USB protocols
- **USB CDC ACM**: native USB virtual COM port devices (BBC micro:bit, Arduino, Raspberry Pi Pico, NodeMCU / ESP32 with CH9102, STM32, OpenCM9.04, OpenMV, LEGO SPIKE Essential, ESP32-S2/S3, etc.)
- **CP210x**: Silicon Labs USB-UART bridges (CP2102 NodeMCU / ESP32, etc.)
- **CH340 / CH341**: WCH USB-UART bridges (Arduino clones, Wemos D1 mini, ESP32-CAM, etc.)
- **FTDI**: FT232 / FT2232 USB-UART bridges (FT232RL Arduino clones, USB-TTL adapters, etc.)

## Example (OpenMV: Color Tracking + RGB LED Control)

On OpenMV (`main.py` saved to the camera): tracks the largest red object (no external ROMFS/cascade files needed), streams `x,y,fps\n` to EV3, and changes the onboard RGB LED color on commands from EV3 (`R`, `G`, `B`, `OFF`).

https://youtu.be/X5ZRSgeiwOQ

```python
import sensor, time, pyb

sensor.reset()
sensor.set_pixformat(sensor.RGB565)
sensor.set_framesize(sensor.QQVGA) # 160x120
sensor.skip_frames(time=500)

usb = pyb.USB_VCP()
leds = (pyb.LED(1), pyb.LED(2), pyb.LED(3)) # Red, Green, Blue
clock = time.clock()
RED_THRESHOLD = (30, 100, 15, 127, 15, 127)

def set_led(r, g, b):
    leds[0].on() if r else leds[0].off()
    leds[1].on() if g else leds[1].off()
    leds[2].on() if b else leds[2].off()

while True:
    clock.tick()
    img = sensor.snapshot()
    blobs = img.find_blobs([RED_THRESHOLD], pixels_threshold=40, area_threshold=40, merge=True)

    cx, cy = -1, -1
    if blobs:
        biggest = max(blobs, key=lambda b: b.pixels())
        cx, cy = biggest.cx(), biggest.cy()

    if usb.any():
        cmd = usb.readline()
        if cmd:
            if b"R" in cmd:
                set_led(1, 0, 0)
            elif b"G" in cmd:
                set_led(0, 1, 0)
            elif b"B" in cmd:
                set_led(0, 0, 1)
            elif b"OFF" in cmd:
                set_led(0, 0, 0)

    if usb.isconnected():
        usb.send("%d,%d,%d\n" % (cx, cy, int(clock.fps())))
```

In BrickCode:

```blocks
let lastLine = ""

usbSerial.onDataReceived(usbSerial.delimiters(UsbSerialDelimiters.NewLine), function () {
    lastLine = usbSerial.readLine()
})

usbSerial.connect(UsbSerialBaudRate.Baud115200)

brick.buttonLeft.onEvent(ButtonEvent.Pressed, function () {
    usbSerial.writeLine("R")
})

brick.buttonUp.onEvent(ButtonEvent.Pressed, function () {
    usbSerial.writeLine("G")
})

brick.buttonRight.onEvent(ButtonEvent.Pressed, function () {
    usbSerial.writeLine("B")
})

brick.buttonDown.onEvent(ButtonEvent.Pressed, function () {
    usbSerial.writeLine("OFF")
})

loops.forever(function () {
    if (!usbSerial.isConnected()) {
        brick.clearLines([1, 2])
        brick.showString("Waiting for USB...", 1)
        brick.showString(usbSerial.deviceInfo(), 2)
        pause(300)
        return
    }

    let parts = lastLine.split(",")
    if (parts.length >= 3) {
        brick.clearLines([1, 2])
        brick.showString("Obj X:" + parts[0] + " Y:" + parts[1], 1)
        brick.showString("FPS:" + parts[2], 2)
    } else {
        brick.clearLines([1, 2])
        brick.showString("USB OK buf:" + usbSerial.available(), 1)
        brick.showString(usbSerial.deviceInfo(), 2)
    }
    pause(50)
})
```

## Example (BBC micro:bit: Icons, Telemetry & Buttons)

On BBC micro:bit (at `115200` baud over USB DAPLink): displays icons, arrows, or a light-level bar graph on commands from EV3 (`HEART`, `HAPPY`, `LEFT`, `RIGHT`, `TEMP`), and sends back temperature/light telemetry plus `BTN_A`, `BTN_B`, `BTN_AB`, and `SHAKE` events.

https://youtu.be/oVaGssApdJk

```ts
let cmd = ""

serial.redirectToUSB()

serial.onDataReceived(serial.delimiters(Delimiters.NewLine), function () {
    cmd = serial.readUntil(serial.delimiters(Delimiters.NewLine))
    if (cmd == "HEART") {
        basic.showIcon(IconNames.Heart)
        serial.writeLine("ICON:HEART")
    } else if (cmd == "HAPPY") {
        basic.showIcon(IconNames.Happy)
        serial.writeLine("ICON:HAPPY")
    } else if (cmd == "LEFT") {
        basic.showArrow(ArrowNames.West)
        serial.writeLine("ARROW:LEFT")
    } else if (cmd == "RIGHT") {
        basic.showArrow(ArrowNames.East)
        serial.writeLine("ARROW:RIGHT")
    } else if (cmd == "TEMP") {
        led.plotBarGraph(input.lightLevel(), 255)
        serial.writeLine("T:" + input.temperature() + " L:" + input.lightLevel())
    } else {
        basic.showString(cmd)
        serial.writeLine("ECHO:" + cmd)
    }
})

input.onButtonPressed(Button.A, function () {
    basic.showString("A")
    serial.writeLine("BTN_A")
})

input.onButtonPressed(Button.B, function () {
    basic.showString("B")
    serial.writeLine("BTN_B")
})

input.onButtonPressed(Button.AB, function () {
    basic.clearScreen()
    serial.writeLine("BTN_AB")
})

input.onGesture(Gesture.Shake, function () {
    basic.showIcon(IconNames.Skull)
    serial.writeLine("SHAKE")
})

basic.showIcon(IconNames.Yes)
serial.writeLine("MB_READY")
```

In BrickCode:

```blocks
let lastLine = ""
let lastTx = ""
let rxCount = 0

usbSerial.onDataReceived(usbSerial.delimiters(UsbSerialDelimiters.NewLine), function () {
    lastLine = usbSerial.readLine()
    rxCount += 1
    if (lastLine == "SHAKE") {
        brick.setStatusLight(StatusLight.RedFlash)
    } else if (lastLine == "BTN_A") {
        brick.setStatusLight(StatusLight.Green)
    } else if (lastLine == "BTN_B") {
        brick.setStatusLight(StatusLight.Orange)
    } else {
        brick.setStatusLight(StatusLight.GreenPulse)
    }
})

usbSerial.connect(UsbSerialBaudRate.Baud115200)

brick.buttonUp.onEvent(ButtonEvent.Pressed, function () {
    lastTx = "HEART"
    usbSerial.writeLine(lastTx)
})

brick.buttonDown.onEvent(ButtonEvent.Pressed, function () {
    lastTx = "HAPPY"
    usbSerial.writeLine(lastTx)
})

brick.buttonLeft.onEvent(ButtonEvent.Pressed, function () {
    lastTx = "LEFT"
    usbSerial.writeLine(lastTx)
})

brick.buttonRight.onEvent(ButtonEvent.Pressed, function () {
    lastTx = "RIGHT"
    usbSerial.writeLine(lastTx)
})

brick.buttonEnter.onEvent(ButtonEvent.Pressed, function () {
    lastTx = "TEMP"
    usbSerial.writeLine(lastTx)
})

loops.forever(function () {
    if (!usbSerial.isConnected()) {
        brick.clearLines([1, 2, 3, 4])
        brick.showString("Waiting for USB...", 1)
        brick.showString(usbSerial.deviceInfo(), 2)
        pause(300)
        return
    }

    brick.clearLines([1, 2, 3, 4])
    brick.showString(usbSerial.deviceInfo(), 1)
    brick.showString("TX: " + lastTx, 2)
    brick.showString("RX: " + lastLine, 3)
    brick.showString("PKT: " + rxCount, 4)
    pause(100)
})
```

## Example (Raspberry Pi Pico: LED & Button)

On Raspberry Pi Pico (CircuitPython `code.py` on `CIRCUITPY`): controls an LED on `GP16` via commands from EV3 (`ON`, `OFF`, `TOGGLE`), and sends `BTN_GP15` when a button on `GP15` (with `Pull.UP`, active-low to `GND`) is pressed.

https://youtu.be/eSdtMGVs5fM

```python
import time
import sys
import board
import digitalio
import supervisor

led = digitalio.DigitalInOut(board.GP16)
led.direction = digitalio.Direction.OUTPUT
led.value = False

btn = digitalio.DigitalInOut(board.GP15)
btn.direction = digitalio.Direction.INPUT
btn.pull = digitalio.Pull.UP

last_pressed = False

while True:
    while supervisor.runtime.serial_bytes_available:
        line = sys.stdin.readline().strip()
        if line == "ON":
            led.value = True
            print("LED:ON")
        elif line == "OFF":
            led.value = False
            print("LED:OFF")
        elif line == "TOGGLE":
            led.value = not led.value
            print("LED:ON" if led.value else "LED:OFF")

    pressed = not btn.value
    if pressed and not last_pressed:
        print("BTN_GP15")
        time.sleep(0.05)
    last_pressed = pressed

    time.sleep(0.02)
```

In BrickCode:

```blocks
let lastLine = ""
let lastTx = ""
let rxCount = 0
let ev3Light = false

usbSerial.onDataReceived(usbSerial.delimiters(UsbSerialDelimiters.NewLine), function () {
    lastLine = usbSerial.readLine()
    rxCount += 1
    if (lastLine == "BTN_GP15") {
        ev3Light = !ev3Light
        if (ev3Light) {
            brick.setStatusLight(StatusLight.Red)
        } else {
            brick.setStatusLight(StatusLight.Off)
        }
    } else if (lastLine == "LED:ON") {
        brick.setStatusLight(StatusLight.Green)
    } else if (lastLine == "LED:OFF") {
        brick.setStatusLight(StatusLight.Off)
    }
})

usbSerial.connect(UsbSerialBaudRate.Baud115200)

brick.buttonUp.onEvent(ButtonEvent.Pressed, function () {
    lastTx = "ON"
    usbSerial.writeLine(lastTx)
})

brick.buttonDown.onEvent(ButtonEvent.Pressed, function () {
    lastTx = "OFF"
    usbSerial.writeLine(lastTx)
})

brick.buttonEnter.onEvent(ButtonEvent.Pressed, function () {
    lastTx = "TOGGLE"
    usbSerial.writeLine(lastTx)
})

loops.forever(function () {
    if (!usbSerial.isConnected()) {
        brick.clearLines([1, 2, 3, 4])
        brick.showString("Waiting for USB...", 1)
        brick.showString(usbSerial.deviceInfo(), 2)
        pause(300)
        return
    }

    brick.clearLines([1, 2, 3, 4])
    brick.showString(usbSerial.deviceInfo(), 1)
    brick.showString("TX: " + lastTx, 2)
    brick.showString("RX: " + lastLine, 3)
    brick.showString("PKT: " + rxCount, 4)
    pause(100)
})
```

## Example (Arduino Uno: Potentiometer & Geekservo 360)

On Arduino Uno (at `115200` baud): reads a potentiometer on `A0` (`0..1023`), maps it to motor speed `-100..100` with a center deadband (`±8`), streams it to EV3 every `50` ms, and drives a continuous-rotation Geekservo 360 on pin `9` (`0` = left, `180` = right, `90` = stop) on `L` / `R` / `S` commands from EV3.

https://youtu.be/OHOQxhWyjeE

```cpp
#include <Servo.h>

Servo geekServo;

const int POT_PIN = A0;
const int SERVO_PIN = 9;

String rxBuf = "";
unsigned long lastSendMs = 0;

void setup() {
  Serial.begin(115200);
  geekServo.attach(SERVO_PIN);
  geekServo.write(90); // stop for 360 continuous rotation servo
}

void loop() {
  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    if (c == '\n' || c == '\r') {
      rxBuf.trim();
      if (rxBuf == "L") {
        geekServo.write(0);
      } else if (rxBuf == "R") {
        geekServo.write(180);
      } else if (rxBuf == "S") {
        geekServo.write(90);
      }
      rxBuf = "";
    } else {
      rxBuf += c;
    }
  }

  unsigned long now = millis();
  if (now - lastSendMs >= 50) {
    lastSendMs = now;
    int raw = analogRead(POT_PIN);
    int speed = map(raw, 0, 1023, -100, 100);
    if (speed > -8 && speed < 8) {
      speed = 0;
    }
    Serial.println(speed);
  }
}
```

In BrickCode:

```blocks
let lastLine = ""
let speed = 0

usbSerial.onDataReceived(usbSerial.delimiters(UsbSerialDelimiters.NewLine), function () {
    lastLine = usbSerial.readLine()
    speed = parseInt(lastLine)
    if (speed >= -100 && speed <= 100) {
        if (speed == 0) {
            motors.largeB.stop()
        } else {
            motors.largeB.run(speed)
        }
    } else {
        speed = 0
        motors.largeB.stop()
    }
})

usbSerial.connect(UsbSerialBaudRate.Baud115200)

brick.buttonLeft.onEvent(ButtonEvent.Pressed, function () {
    usbSerial.writeLine("L")
})

brick.buttonRight.onEvent(ButtonEvent.Pressed, function () {
    usbSerial.writeLine("R")
})

brick.buttonDown.onEvent(ButtonEvent.Pressed, function () {
    usbSerial.writeLine("S")
})

loops.forever(function () {
    if (!usbSerial.isConnected()) {
        motors.largeB.stop()
        brick.clearLines([1, 2])
        brick.showString("Waiting for USB...", 1)
        brick.showString(usbSerial.deviceInfo(), 2)
        pause(300)
        return
    }

    brick.clearLines([1, 2])
    brick.showString(usbSerial.deviceInfo(), 1)
    brick.showString("Motor B: " + speed + "%", 2)
    pause(50)
})
```
