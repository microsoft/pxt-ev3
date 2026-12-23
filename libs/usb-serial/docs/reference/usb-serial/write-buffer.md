# USB serial write buffer

Send a raw byte [buffer](/types/buffer) to the connected USB Serial device.

```sig
usbSerial.writeBuffer(control.createBuffer(4))
```

## Parameters

* **buf**: the [buffer](/types/buffer) of bytes to transmit over Bulk OUT.

## Example

Send a 4-byte binary command packet.

```typescript
let pkt = control.createBuffer(4)
pkt.setNumber(NumberFormat.UInt8LE, 0, 0x55)
pkt.setNumber(NumberFormat.UInt8LE, 1, 0xAA)
usbSerial.writeBuffer(pkt)
```

## See also

[USB serial read buffer](/reference/usb-serial/read-buffer),
[USB serial write string](/reference/usb-serial/write-string)

```package
usb-serial
```
