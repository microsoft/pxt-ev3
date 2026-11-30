# Draw Circle

Draw a circle outline on an image or the screen.

```sig
images.drawCircle(images.screenImage(), 10, 10, 5, 1)
```

## Parameters

* **picture**: the target [Image](/types/image) to draw on (defaults to `screen`).
* **cx**: the horizontal coordinate of the circle center.
* **cy**: the vertical coordinate of the circle center.
* **r**: the radius of the circle in pixels.
* **width**: *(optional)* the line thickness in pixels (`1` to `10`, defaults to `1`).

## Example

Draw concentric circles with `1`-pixel and `3`-pixel outlines at the center of the screen.

```blocks
images.drawCircle(images.screenImage(), 89, 64, 40, 3)
images.drawCircle(images.screenImage(), 89, 64, 20, 1)
```

## See also

[fill circle](/reference/images/fill-circle), [draw rectangle](/reference/images/draw-rect), [draw line](/reference/images/draw-line)
