# USB Serial

Send and receive serial data with external USB devices (USB CDC ACM and USB-UART adapters) plugged into the @boardname@ side **USB-A Host** port.

## Configuration

```cards
usbSerial.connect(UsbSerialBaudRate.Baud115200)
usbSerial.disconnect()
usbSerial.isConnected()
usbSerial.status()
usbSerial.statusValue(UsbSerialStatus.Connected)
usbSerial.deviceInfo()
```

## Write

```cards
usbSerial.writeLine("hello")
usbSerial.writeNumber(0)
usbSerial.writeValue("x", 0)
usbSerial.writeString("hi")
usbSerial.writeNumbers([0, 1])
usbSerial.writeBuffer(control.createBuffer(4))
```

## Read

```cards
usbSerial.onDataReceived(usbSerial.delimiters(UsbSerialDelimiters.NewLine), function () {
    brick.clearLine(1)
    brick.showString(usbSerial.readLine(), 1)
})
usbSerial.onLineReceived(function (line) {
    brick.clearLine(1)
    brick.showString(line, 1)
})
usbSerial.readLine()
usbSerial.readUntil(usbSerial.delimiters(UsbSerialDelimiters.Comma))
usbSerial.readString()
usbSerial.readBuffer(0)
usbSerial.available()
usbSerial.clearBuffer()
```

## Setup

1. Plug your USB serial device (such as an Arduino, BBC micro:bit, Raspberry Pi Pico, NodeMCU, ESP32, STM32, OpenCM9.04, or a CH9102 / CP210x / CH340 / FTDI USB-UART adapter) into the side **USB-A Host** port on the @boardname@ brick (next to the microSD slot), not the top **PC** Mini-USB port.
2. Optionally call ``||usbSerial:connect USB serial||`` to choose a baud rate (default is `115200`). Background auto-connect and hot-plug reconnect run automatically.
3. Read incoming lines with ``||usbSerial:USB serial on data received||`` / ``||usbSerial:USB serial read line||`` and send commands with ``||usbSerial:USB serial write line||``.

### ~ hint

#### Supported USB protocols

* **USB CDC ACM**: native USB virtual COM port devices (BBC micro:bit, Arduino, Raspberry Pi Pico, NodeMCU / ESP32 with CH9102, STM32, OpenCM9.04, OpenMV, LEGO SPIKE Essential, ESP32-S2/S3, etc.)
* **CP210x**: Silicon Labs USB-UART bridges (CP2102 NodeMCU / ESP32, etc.)
* **CH340 / CH341**: WCH USB-UART bridges (Arduino clones, Wemos D1 mini, ESP32-CAM, etc.)
* **FTDI**: FT232 / FT2232 USB-UART bridges (FT232RL Arduino clones, USB-TTL adapters, etc.)

### ~

## Limits

* Receive ring buffer holds up to `8192` bytes (older unread bytes are overwritten if full).
* Up to `16` distinct delimiter event handlers can be registered simultaneously.

### ~ reminder

#### USB-A Host power & speed

The @boardname@ side **USB-A Host** port is **USB 1.1 (`12` Mbps)** and supplies **`5` V up to `500` mA**. Power high-current loads (such as servos or motors) from a separate `5` V supply with a shared `GND` to prevent brownouts or USB disconnects.

### ~

## Examples

### OpenMV H7 (Color Tracking + RGB LED Control)

On OpenMV H7 (firmware `v5.0.1`, `main.py` saved to the camera): tracks the largest round red object using the `csi` API, streams `x,y,fps\n` to @boardname@, and switches the onboard RGB LED on `R`, `G`, `B`, `OFF` commands.

https://youtu.be/X5ZRSgeiwOQ

```python-ignore
import csi, time, pyb

csi0 = csi.CSI()
csi0.reset()
csi0.pixformat(csi.RGB565)
csi0.framesize(csi.QQVGA)  # 160x120
csi0.snapshot(time=500)    # skip frames (replaces skip_frames)
csi0.auto_whitebal(False)
csi0.auto_gain(False)

usb = pyb.USB_VCP()
leds = (pyb.LED(1), pyb.LED(2), pyb.LED(3))  # Red, Green, Blue
clock = time.clock()

RED_THRESHOLD = (5, 95, 7, 25, 2, 25)

MIN_PIXELS = 60
MIN_AREA = 80
MIN_ROUNDNESS = 0.55


def set_led(r, g, b):
    leds[0].on() if r else leds[0].off()
    leds[1].on() if g else leds[1].off()
    leds[2].on() if b else leds[2].off()


def pick_ball(blobs):
    candidates = []
    for b in blobs:
        aspect = b.w / max(1, b.h)
        if aspect < 0.55 or aspect > 1.8:
            continue
        if hasattr(b, "roundness") and b.roundness < MIN_ROUNDNESS:
            continue
        candidates.append(b)
    if not candidates:
        return None
    return max(candidates, key=lambda b: b.pixels)


rx_buf = bytearray()

while True:
    clock.tick()
    img = csi0.snapshot()

    blobs = img.find_blobs(
        [RED_THRESHOLD],
        pixels_threshold=MIN_PIXELS,
        area_threshold=MIN_AREA,
        merge=True,
    )

    cx, cy = -1, -1
    ball = pick_ball(blobs)
    if ball is not None:
        cx, cy = ball.cx, ball.cy

    while usb.any():
        chunk = usb.read(usb.any())
        if chunk:
            rx_buf.extend(chunk)
            while b"\n" in rx_buf:
                line, _, rest = rx_buf.partition(b"\n")
                rx_buf = bytearray(rest)
                cmd = line.strip().upper()
                if cmd == b"OFF":
                    set_led(0, 0, 0)
                elif cmd == b"R":
                    set_led(1, 0, 0)
                elif cmd == b"G":
                    set_led(0, 1, 0)
                elif cmd == b"B":
                    set_led(0, 0, 1)

    if usb.isconnected():
        try:
            print("%d,%d,%d" % (cx, cy, int(clock.fps())))
        except OSError:
            pass
```

On @boardname@:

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

### BBC micro:bit (Icons, Telemetry & Buttons)

On BBC micro:bit (at `115200` baud over USB DAPLink): displays icons, arrows, or a light-level bar graph on commands from @boardname@ (`HEART`, `HAPPY`, `LEFT`, `RIGHT`, `TEMP`), and sends back temperature/light telemetry plus `BTN_A`, `BTN_B`, `BTN_AB`, and `SHAKE` events.

https://youtu.be/oVaGssApdJk

```ts-ignore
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

On @boardname@:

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

### Raspberry Pi Pico (LED & Button)

On Raspberry Pi Pico (CircuitPython `code.py` on `CIRCUITPY`): controls an LED on `GP16` via `ON` / `OFF` / `TOGGLE` commands from @boardname@, and sends `BTN_GP15` when a button on `GP15` (`Pull.UP`, active-low to `GND`) is pressed.

https://youtu.be/eSdtMGVs5fM

```python-ignore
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

On @boardname@:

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

### Arduino Uno (Potentiometer & Geekservo 360)

On Arduino Uno (at `115200` baud): reads a potentiometer on `A0`, maps it to motor speed `-100..100` (`±8` deadband), streams it to @boardname@ every `50` ms, and drives a continuous-rotation Geekservo 360 on pin `9` (`0` = left, `180` = right, `90` = stop) on `L` / `R` / `S` commands.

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

On @boardname@:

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

## See also

[connect USB serial](/reference/usb-serial/connect),
[disconnect USB serial](/reference/usb-serial/disconnect),
[USB serial connected](/reference/usb-serial/is-connected),
[USB serial status](/reference/usb-serial/status),
[USB serial device info](/reference/usb-serial/device-info),
[USB serial write line](/reference/usb-serial/write-line),
[USB serial write number](/reference/usb-serial/write-number),
[USB serial write value](/reference/usb-serial/write-value),
[USB serial write string](/reference/usb-serial/write-string),
[USB serial write numbers](/reference/usb-serial/write-numbers),
[USB serial write buffer](/reference/usb-serial/write-buffer),
[USB serial read line](/reference/usb-serial/read-line),
[USB serial read until](/reference/usb-serial/read-until),
[USB serial on data received](/reference/usb-serial/on-data-received),
[on USB serial line received](/reference/usb-serial/on-line-received),
[USB serial read string](/reference/usb-serial/read-string),
[USB serial read buffer](/reference/usb-serial/read-buffer),
[USB serial bytes available](/reference/usb-serial/available),
[clear USB serial buffer](/reference/usb-serial/clear-buffer)

```package
usb-serial
```
