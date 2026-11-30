# Draw Rectangle

Draw a rectangle outline on an image or the screen.

```sig
images.drawRect(images.screenImage(), 0, 0, 20, 20, 1)
```

The border is drawn inward inside the specified `width` and `height` bounds.

## Parameters

* **picture**: the target [Image](/types/image) to draw on (defaults to `screen`).
* **x**: the horizontal coordinate of the top-left corner.
* **y**: the vertical coordinate of the top-left corner.
* **w**: the rectangle width in pixels.
* **h**: the rectangle height in pixels.
* **width**: *(optional)* the border thickness in pixels (`1` to `10`, defaults to `1`).

## Example

Draw a framed box with a `2`-pixel border on the EV3 screen.

```blocks
images.drawRect(images.screenImage(), 20, 20, 138, 88, 2)
```

## See also

[fill rectangle](/reference/images/fill-rect), [draw line](/reference/images/draw-line), [draw circle](/reference/images/draw-circle)
