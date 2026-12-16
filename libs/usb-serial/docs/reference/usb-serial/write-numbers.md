# USB serial write numbers

Send an array of numbers as a comma-separated line ending with `\n`.

```sig
usbSerial.writeNumbers([0, 1])
```

## Parameters

* **values**: an [array](/types/array) of numbers to format as `a,b,c\n`.

## Example

Send two motor angles in one line.

```blocks
usbSerial.writeNumbers([motors.largeB.angle(), motors.largeC.angle()])
```

## See also

[USB serial write number](/reference/usb-serial/write-number),
[USB serial write value](/reference/usb-serial/write-value),
[USB serial write line](/reference/usb-serial/write-line)

```package
usb-serial
```
