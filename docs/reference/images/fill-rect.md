# Fill Rectangle

Draw a solid filled rectangle on an image or the screen.

```sig
images.fillRect(images.screenImage(), 0, 0, 20, 20)
```

## Parameters

* **picture**: the target [Image](/types/image) to draw on (defaults to `screen`).
* **x**: the horizontal coordinate of the top-left corner.
* **y**: the vertical coordinate of the top-left corner.
* **w**: the rectangle width in pixels.
* **h**: the rectangle height in pixels.

## Example

Draw a solid `60` by `30` bar on the EV3 screen.

```blocks
images.fillRect(images.screenImage(), 50, 45, 60, 30)
```

## See also

[draw rectangle](/reference/images/draw-rect), [fill circle](/reference/images/fill-circle), [draw line](/reference/images/draw-line)
