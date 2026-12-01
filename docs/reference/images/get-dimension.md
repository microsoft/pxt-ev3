# Get Dimension

Get the width or height of an image in pixels.

```sig
image.getDimension(images.screenImage(), ImageDimension.Width)
```

## Parameters

* **picture**: the [Image](/types/image) to measure.
* **dimension**: the dimension to get: `width` (`ImageDimension.Width`) or `height` (`ImageDimension.Height`).

## Returns

* a [number](/types/number) representing the width or height of the image in pixels.

## Example

Create an image, measure its width and height, and display both values on the screen.

```blocks
let myImage = img`
    . 1 1 . . .
    1 . . 1 . .
    1 . . 1 . .
    . 1 1 . . .
`
let w = image.getDimension(myImage, ImageDimension.Width)
let h = image.getDimension(myImage, ImageDimension.Height)
brick.showValue("width", w, 1)
brick.showValue("height", h, 2)
```

## See also

[create image](/reference/images/create), [clone](/reference/images/image/clone), [screen image](/reference/images/screen-image)
