# USB serial read line

Read one newline-terminated (`\n`) line from the USB Serial receive buffer without blocking.

```sig
usbSerial.readLine()
```

Trailing `\r` characters (for `\r\n` line endings) are stripped automatically. If no complete line is currently in the buffer, this returns an empty string `""`.

## Returns

* a [string](/types/string) containing the next complete line, or `""` if none is ready yet.

## Example

Display each incoming line inside ``||usbSerial:USB serial on data received||``.

```blocks
usbSerial.onDataReceived(usbSerial.delimiters(UsbSerialDelimiters.NewLine), function () {
    brick.clearLine(1)
    brick.showString(usbSerial.readLine(), 1)
})
```

## See also

[USB serial on data received](/reference/usb-serial/on-data-received),
[on USB serial line received](/reference/usb-serial/on-line-received),
[USB serial read until](/reference/usb-serial/read-until),
[USB serial read string](/reference/usb-serial/read-string)

```package
usb-serial
```
