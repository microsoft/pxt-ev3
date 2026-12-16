# USB serial write line

Send a line of text followed by a newline character (`\n`) to the connected USB Serial device.

```sig
usbSerial.writeLine("")
```

## Parameters

* **text**: the [string](/types/string) to write over USB Serial.

## Example

Send `"LED1"` when the Up button is pressed.

```blocks
brick.buttonUp.onEvent(ButtonEvent.Pressed, function () {
    usbSerial.writeLine("LED1")
})
```

## See also

[USB serial write string](/reference/usb-serial/write-string),
[USB serial write value](/reference/usb-serial/write-value),
[USB serial read line](/reference/usb-serial/read-line)

```package
usb-serial
```
