# USB serial read until

Read text from the USB Serial receive buffer up to the specified delimiter character without blocking.

```sig
usbSerial.readUntil(usbSerial.delimiters(UsbSerialDelimiters.Comma))
```

The matching delimiter character is consumed from the buffer. If the delimiter has not arrived yet, this returns an empty string `""`.

## Parameters

* **delimiter**: a [string](/types/string) whose first character acts as the delimiter (or pick a standard one from `UsbSerialDelimiters`).

## Returns

* a [string](/types/string) containing the bytes before the delimiter, or `""` if not found yet.

## Example

Read comma-separated values as they arrive.

```blocks
usbSerial.onDataReceived(usbSerial.delimiters(UsbSerialDelimiters.Comma), function () {
    let part = usbSerial.readUntil(usbSerial.delimiters(UsbSerialDelimiters.Comma))
    brick.clearLine(1)
    brick.showString(part, 1)
})
```

## See also

[USB serial read line](/reference/usb-serial/read-line),
[USB serial on data received](/reference/usb-serial/on-data-received),
[USB serial read string](/reference/usb-serial/read-string)

```package
usb-serial
```
