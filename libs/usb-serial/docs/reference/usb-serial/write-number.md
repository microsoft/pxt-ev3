# USB serial write number

Send a number formatted as text to the connected USB Serial device (without a trailing newline).

```sig
usbSerial.writeNumber(0)
```

## Parameters

* **value**: the [number](/types/number) to send.

## Example

Send the current gyro angle followed by a newline.

```blocks
usbSerial.writeNumber(sensors.gyro1.angle())
usbSerial.writeLine("")
```

## See also

[USB serial write value](/reference/usb-serial/write-value),
[USB serial write numbers](/reference/usb-serial/write-numbers),
[USB serial write line](/reference/usb-serial/write-line)

```package
usb-serial
```
