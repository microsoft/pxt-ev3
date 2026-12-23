# Image

An *Image* is a monochrome pixel bitmap used to draw graphics or display sprites on the @boardname@ screen.

## #intro

The @boardname@ screen is `178` pixels wide by `128` pixels high. Each pixel in an `Image` is either clear (`0`) or black (`1`).

You can create an image using the pixel editor block ``||images:sprite image||`` or create an empty offscreen image buffer of a custom size with ``||images:create image||``.

```blocks
let smiley = images.createImage(16, 16)
brick.drawCircle(smiley, 8, 8, 6, 1)
brick.drawImage(images.screenImage(), smiley, 10, 10)
```

## Drawing and transforming

You can draw shapes, lines, and other images onto an `Image` buffer, measure its dimensions, or transform it by cloning, flipping, rotating, or clearing.

## See also

[Images reference](/reference/images), [create image](/reference/images/create), [sprite image](/reference/images/sprite-image), [draw image](/reference/brick/draw-image)
