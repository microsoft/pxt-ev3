# Create Image

Create a new empty image with the specified width and height.

```sig
images.createImage(16, 16)
```

You can draw shapes and sprites onto an offscreen image created with `create image`, and then display the finished buffer on the EV3 screen with [draw image](/reference/brick/draw-image).

## Parameters

* **width**: the width of the new image in pixels (e.g., `16`, or `178` for full screen width).
* **height**: the height of the new image in pixels (e.g., `16`, or `128` for full screen height).

## Returns

* a new blank [Image](/types/image) of size `width` by `height`.

## Example

Create a `40` by `40` image buffer, draw a rectangle inside it, and show it on the screen.

```blocks
let picture = images.createImage(40, 40)
images.drawRect(picture, 0, 0, 40, 40)
images.fillCircle(picture, 20, 20, 10)
brick.drawImage(images.screenImage(), picture, 60, 40)
```

## See also

[clone](/reference/images/image/clone), [draw image](/reference/brick/draw-image), [clear](/reference/images/clear)
