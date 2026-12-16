# on USB serial line received

Run code with the received line whenever a newline-terminated (`\n`) message arrives over USB Serial.

```sig
usbSerial.onLineReceived(function (line) {
	
})
```

This handler automatically drains all complete `\n`-terminated lines currently in the receive buffer and passes each line (without `\r\n`) into `line`.

## Parameters

* **handler**: code to run for each incoming line, receiving `line` as a [string](/types/string).

## Example

Show the latest line received from a USB Serial device on line 1 of the screen.

```blocks
usbSerial.onLineReceived(function (line) {
    brick.clearLine(1)
    brick.showString(line, 1)
})
```

## See also

[USB serial on data received](/reference/usb-serial/on-data-received),
[USB serial read line](/reference/usb-serial/read-line),
[USB serial read until](/reference/usb-serial/read-until)

```package
usb-serial
```
