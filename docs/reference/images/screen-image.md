# Screen Image

Get the image buffer representing the EV3 brick screen (`178` by `128` pixels).

```sig
images.screenImage()
```

Drawing blocks use the screen image by default so shapes and sprites appear directly on the display.

## Returns

* the [Image](/types/image) for the EV3 brick screen.

## Example

Draw a line directly onto the brick screen.

```blocks
images.drawLine(images.screenImage(), 0, 0, 177, 127)
```

## See also

[draw image](/reference/brick/draw-image), [clear screen](/reference/brick/clear-screen)
