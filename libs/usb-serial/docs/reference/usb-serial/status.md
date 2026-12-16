# USB serial status

Get the current connection state of the USB Serial host driver.

```sig
usbSerial.status()
```

## Returns

* a `UsbSerialStatus` value: `Disconnected` (`0`), `Searching` (`1`), `Connected` (`2`), or `Error` (`3`).

## Example

Check if the USB Serial driver encountered an error and show diagnostic info on the screen.

```blocks
if (usbSerial.status() == UsbSerialStatus.Error) {
    brick.clearLine(1)
    brick.showString(usbSerial.deviceInfo(), 1)
}
```

## See also

[USB serial connected](/reference/usb-serial/is-connected),
[USB serial device info](/reference/usb-serial/device-info),
[connect USB serial](/reference/usb-serial/connect)

```package
usb-serial
```
