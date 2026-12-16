# connect USB serial

Set the serial baud rate, enable background auto-reconnect, and connect to a USB Serial device on the @boardname@ USB-A Host port.

```sig
usbSerial.connect(UsbSerialBaudRate.Baud115200)
```

If a USB Serial device is already connected, calling ``||usbSerial:connect USB serial||`` updates its line baud rate immediately. If the device is plugged in later or unplugged and reconnected, the background manager automatically reconnects every `500` ms until ``||usbSerial:disconnect USB serial||`` is called.

## Parameters

* **baudRate**: the serial baud rate (`115200`, `57600`, `38400`, `19200`, or `9600` in blocks; any value from `300` to `3000000` in JavaScript). For USB-UART bridges (`CP210x`, `CH340`, `FTDI`), this must match the device firmware's baud rate; for native USB CDC-ACM devices (`OpenMV`, `Raspberry Pi Pico`, `BBC micro:bit`), the default `115200` is sufficient.

## Example

Connect at `115200` baud and show the detected device info on the brick screen.

```blocks
usbSerial.connect(UsbSerialBaudRate.Baud115200)
brick.clearLine(1)
brick.showString(usbSerial.deviceInfo(), 1)
```

## See also

[disconnect USB serial](/reference/usb-serial/disconnect),
[USB serial connected](/reference/usb-serial/is-connected),
[USB serial status](/reference/usb-serial/status),
[USB serial device info](/reference/usb-serial/device-info)

```package
usb-serial
```
