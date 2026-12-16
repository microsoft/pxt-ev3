# USB serial connected

Check whether a USB Serial device is currently open and active on the @boardname@ USB-A Host port.

```sig
usbSerial.isConnected()
```

## Returns

* a [boolean](/types/boolean) value: `true` if a USB Serial device is connected, `false` otherwise.

## Example

Turn the brick status light green while a USB Serial device is connected.

```blocks
loops.forever(function () {
    if (usbSerial.isConnected()) {
        brick.setStatusLight(StatusLight.Green)
    } else {
        brick.setStatusLight(StatusLight.Orange)
    }
    pause(200)
})
```

## See also

[connect USB serial](/reference/usb-serial/connect),
[disconnect USB serial](/reference/usb-serial/disconnect),
[USB serial status](/reference/usb-serial/status),
[USB serial device info](/reference/usb-serial/device-info)

```package
usb-serial
```
