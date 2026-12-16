# USB serial bytes available

Get the number of unread bytes currently waiting in the USB Serial receive buffer.

```sig
usbSerial.available()
```

## Returns

* a [number](/types/number) from `0` to `8192` representing buffered unread bytes.

## Example

Show the receive buffer fill count on line 1 of the screen.

```blocks
loops.forever(function () {
    brick.clearLine(1)
    brick.showValue("RX buf", usbSerial.available(), 1)
    pause(50)
})
```

## See also

[USB serial read buffer](/reference/usb-serial/read-buffer),
[USB serial read string](/reference/usb-serial/read-string),
[clear USB serial buffer](/reference/usb-serial/clear-buffer)

```package
usb-serial
```
