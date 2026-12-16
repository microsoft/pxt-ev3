# USB serial device info

Get diagnostic text or the `VID:PID` and device path of the last USB Serial connection attempt.

```sig
usbSerial.deviceInfo()
```

## Returns

* a [string](/types/string) describing the connected chip and USB device (for example, `"CDC-ACM 37c5:1204 /dev/bus/usb/001/002"`), `"no usb serial device"`, or an error reason.

## Example

Display the USB Serial diagnostic string on line 1 of the brick screen.

```blocks
loops.forever(function () {
    brick.clearLine(1)
    brick.showString(usbSerial.deviceInfo(), 1)
    pause(500)
})
```

## See also

[USB serial status](/reference/usb-serial/status),
[USB serial connected](/reference/usb-serial/is-connected),
[connect USB serial](/reference/usb-serial/connect)

```package
usb-serial
```
