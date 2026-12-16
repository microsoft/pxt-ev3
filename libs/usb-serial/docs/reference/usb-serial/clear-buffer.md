# clear USB serial buffer

Discard all unread bytes currently in the USB Serial receive buffer.

```sig
usbSerial.clearBuffer()
```

## Example

Clear any stale bytes from the buffer when the Center button is pressed.

```blocks
brick.buttonEnter.onEvent(ButtonEvent.Pressed, function () {
    usbSerial.clearBuffer()
})
```

## See also

[USB serial bytes available](/reference/usb-serial/available),
[USB serial read buffer](/reference/usb-serial/read-buffer),
[USB serial read string](/reference/usb-serial/read-string)

```package
usb-serial
```
