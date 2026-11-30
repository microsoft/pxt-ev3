# Clear

Erase all pixels in an image buffer by filling it with `0` (blank/white).

```sig
images.screenImage().clear()
```

Use `clear` to reset an offscreen `Image` variable before drawing the next frame. To clear the EV3 brick display itself, you can also use [clear screen](/reference/brick/clear-screen).

## Example

Create an offscreen image, draw a circle, clear it, and draw a rectangle instead.

```blocks
let picture = images.createImage(40, 40)
images.drawCircle(picture, 20, 20, 15)
picture.clear()
images.drawRect(picture, 5, 5, 30, 30)
brick.drawImage(images.screenImage(), picture, 60, 40)
```

## See also

[create image](/reference/images/create), [clear screen](/reference/brick/clear-screen), [draw image](/reference/brick/draw-image)
