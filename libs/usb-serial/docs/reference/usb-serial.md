# USB Serial

Send and receive serial data with external USB devices (USB CDC ACM and USB-UART adapters) plugged into the @boardname@ side **USB-A Host** port.

```cards
usbSerial.connect(UsbSerialBaudRate.Baud115200)
usbSerial.writeLine("hello")
usbSerial.onDataReceived(usbSerial.delimiters(UsbSerialDelimiters.NewLine), function () {
    brick.clearLine(1)
    brick.showString(usbSerial.readLine(), 1)
})
```

## Setup

1. Plug your USB serial device (such as an Arduino, BBC micro:bit, Raspberry Pi Pico, ESP32, STM32, or a CP210x / CH340 / FTDI USB-UART adapter) into the side **USB-A Host** port on the @boardname@ brick (next to the microSD slot), not the top **PC** Mini-USB port.
2. Optionally call ``||usbSerial:connect USB serial||`` to choose a baud rate (default is `115200`). Background auto-connect and hot-plug reconnect run automatically.
3. Read incoming lines with ``||usbSerial:USB serial on data received||`` / ``||usbSerial:USB serial read line||`` and send commands with ``||usbSerial:USB serial write line||``.

### ~ hint

#### Supported USB protocols

* **USB CDC ACM**: native USB virtual COM port devices (OpenMV, BBC micro:bit, Arduino, Raspberry Pi Pico, STM32 VCP, ESP32-S2/S3, MicroPython boards, etc.)
* **CP210x**: Silicon Labs USB-UART bridges
* **CH340 / CH341**: WCH USB-UART bridges
* **FTDI**: FT232 / FT2232 USB-UART bridges

### ~

## Limits

* Receive ring buffer holds up to `8192` bytes (older unread bytes are overwritten if full).
* Up to `16` distinct delimiter event handlers can be registered simultaneously.
* Uses the @boardname@ USB 1.1 Host port (`12` Mbps, `5` V up to `500` mA).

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
