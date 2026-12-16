# USB serial write string

Send raw UTF-8 text to the connected USB Serial device without appending a newline.

```sig
usbSerial.writeString("")
```

## Parameters

* **text**: the [string](/types/string) to write over USB Serial.

## Example

Send `"OK"` without a newline character.

```blocks
usbSerial.writeString("OK")
```

## See also

[USB serial write line](/reference/usb-serial/write-line),
[USB serial write buffer](/reference/usb-serial/write-buffer),
[USB serial read string](/reference/usb-serial/read-string)

```package
usb-serial
```
