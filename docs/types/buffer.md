# Buffer

A *Buffer* is a fixed-size sequence of raw bytes (`0` to `255` per byte).

## #intro

Buffers are useful when working with binary data such as raw packets over USB Serial, files, or low-level memory and hardware commands.

In JavaScript/TypeScript, you can create a buffer with `control.createBuffer` or `pins.createBuffer`, and read or write integers using `getNumber` and `setNumber`.

```typescript
let buf = control.createBuffer(4)
buf.setNumber(NumberFormat.UInt8LE, 0, 0x55)
buf.setNumber(NumberFormat.UInt8LE, 1, 0xAA)
let first = buf.getNumber(NumberFormat.UInt8LE, 0)
```

## See also

[USB serial read buffer](/reference/usb-serial/read-buffer), [USB serial write buffer](/reference/usb-serial/write-buffer)
