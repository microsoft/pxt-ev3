# USB serial read buffer

Read and remove up to `length` bytes from the USB Serial receive buffer as a [buffer](/types/buffer).

```sig
usbSerial.readBuffer(0)
```

Passing `0` (or a negative number) reads all currently available bytes in the buffer.

## Parameters

* **length**: maximum number of bytes to read, or `0` to read all buffered bytes.

## Returns

* a [buffer](/types/buffer) containing the bytes read (may be empty if no data is available).

## Example

Read up to `16` raw bytes whenever data is available.

```blocks
loops.forever(function () {
    if (usbSerial.available() > 0) {
        let data = usbSerial.readBuffer(16)
        brick.clearLine(1)
        brick.showValue("bytes", data.length, 1)
    }
    pause(50)
})
```

## See also

[USB serial write buffer](/reference/usb-serial/write-buffer),
[USB serial bytes available](/reference/usb-serial/available),
[clear USB serial buffer](/reference/usb-serial/clear-buffer)

```package
usb-serial
```
