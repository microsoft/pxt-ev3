# Fill Circle

Draw a solid filled circle on an image or the screen.

```sig
images.fillCircle(images.screenImage(), 10, 10, 5)
```

## Parameters

* **picture**: the target [Image](/types/image) to draw on (defaults to `screen`).
* **cx**: the horizontal coordinate of the circle center.
* **cy**: the vertical coordinate of the circle center.
* **r**: the radius of the circle in pixels.

## Example

Draw a filled circle of radius `25` at the center of the EV3 screen.

```blocks
images.fillCircle(images.screenImage(), 89, 64, 25)
```

## See also

[draw circle](/reference/images/draw-circle), [fill rectangle](/reference/images/fill-rect), [draw line](/reference/images/draw-line)
