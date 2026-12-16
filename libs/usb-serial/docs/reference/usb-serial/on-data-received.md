# USB serial on data received

Run code whenever the specified delimiter character arrives over USB Serial.

```sig
usbSerial.onDataReceived(usbSerial.delimiters(UsbSerialDelimiters.NewLine), function () {
	
})
```

Up to `16` distinct delimiter handlers can be registered. Inside the handler, call ``||usbSerial:USB serial read line||`` or ``||usbSerial:USB serial read until||`` to read the buffered message.

## Parameters

* **delimiter**: a [string](/types/string) whose first character triggers the event (for example, `new line (\n)` or `,`).
* **handler**: code to run when the delimiter is received.

## Example

Read and display each line sent by a connected USB Serial device.

```blocks
usbSerial.onDataReceived(usbSerial.delimiters(UsbSerialDelimiters.NewLine), function () {
    let line = usbSerial.readLine()
    brick.clearLine(1)
    brick.showString(line, 1)
})
```

## See also

[USB serial read line](/reference/usb-serial/read-line),
[USB serial read until](/reference/usb-serial/read-until),
[on USB serial line received](/reference/usb-serial/on-line-received)

```package
usb-serial
```
