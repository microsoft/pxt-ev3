# Draw Line

Draw a straight line between two points on an image or the screen.

```sig
images.drawLine(images.screenImage(), 0, 0, 10, 10, 1)
```

## Parameters

* **picture**: the target [Image](/types/image) to draw on (defaults to `screen`).
* **x0**: the horizontal starting coordinate (`0` to `177` on screen).
* **y0**: the vertical starting coordinate (`0` to `127` on screen).
* **x1**: the horizontal ending coordinate (`0` to `177` on screen).
* **y1**: the vertical ending coordinate (`0` to `127` on screen).
* **width**: *(optional)* the line thickness in pixels (`1` to `10`, defaults to `1`).

## Example

Draw a diagonal `3`-pixel thick line across the EV3 screen.

```blocks
images.drawLine(images.screenImage(), 10, 10, 167, 117, 3)
```

## See also

[draw rectangle](/reference/images/draw-rect), [draw circle](/reference/images/draw-circle), [draw image](/reference/brick/draw-image)
