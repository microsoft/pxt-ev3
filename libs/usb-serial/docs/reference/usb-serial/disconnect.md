# disconnect USB serial

Close the active USB Serial connection and pause background auto-reconnect.

```sig
usbSerial.disconnect()
```

Auto-reconnect remains paused until ``||usbSerial:connect USB serial||`` is called again.

## Example

Disconnect from the USB Serial device when the Down button is pressed.

```blocks
brick.buttonDown.onEvent(ButtonEvent.Pressed, function () {
    usbSerial.disconnect()
})
```

## See also

[connect USB serial](/reference/usb-serial/connect),
[USB serial connected](/reference/usb-serial/is-connected),
[USB serial status](/reference/usb-serial/status)

```package
usb-serial
```
