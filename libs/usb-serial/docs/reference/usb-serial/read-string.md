# USB serial read string

Read and remove all currently buffered bytes from the USB Serial receive buffer as a string.

```sig
usbSerial.readString()
```

## Returns

* a [string](/types/string) containing all buffered bytes, or `""` if the buffer is empty.

## Example

Display any buffered text received over USB Serial every `100` ms.

```blocks
loops.forever(function () {
    let text = usbSerial.readString()
    if (text.length > 0) {
        brick.clearLine(1)
        brick.showString(text, 1)
    }
    pause(100)
})
```

## See also

[USB serial read line](/reference/usb-serial/read-line),
[USB serial read until](/reference/usb-serial/read-until),
[USB serial read buffer](/reference/usb-serial/read-buffer)

```package
usb-serial
```
