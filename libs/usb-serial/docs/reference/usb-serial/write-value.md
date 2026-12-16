# USB serial write value

Send a `name:value` line to the connected USB Serial device.

```sig
usbSerial.writeValue("x", 0)
```

## Parameters

* **name**: a [string](/types/string) label for the value (if empty, only the number and newline are sent).
* **value**: the [number](/types/number) to send.

## Example

Stream the ultrasonic sensor distance every `100` ms.

```blocks
loops.forever(function () {
    usbSerial.writeValue("dist", sensors.ultrasonic1.distance())
    pause(100)
})
```

## See also

[USB serial write number](/reference/usb-serial/write-number),
[USB serial write line](/reference/usb-serial/write-line),
[USB serial write numbers](/reference/usb-serial/write-numbers)

```package
usb-serial
```
