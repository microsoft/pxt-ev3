# Draw Image

Draw an image onto another image or the brick's screen at specified coordinates.

```sig
brick.drawImage(images.screenImage(), null, 0, 0)
```

You can draw an image directly on the screen (or onto another [Image](/types/image) buffer) at specified X and Y coordinates. The sprite editor lets you draw custom monochrome pixel art, or you can supply an image asset created in the Asset Editor.

## Parameters

* **picture**: the target [Image](/types/image) (defaults to `screen`).
* **image**: an [Image](/types/image) to draw. Click on the image parameter in the block to open the pixel art editor, or select an asset from "My Assets".
* **x**: the horizontal position to start drawing (0 to 177 on screen).
* **y**: the vertical position to start drawing (0 to 127 on screen).

## Example

Draw a custom smiley face image at position `(30, 20)` on the screen.

```blocks
brick.drawImage(images.screenImage(), img`
    . . . . . . . . . . . . . . . .
    . . . . 1 1 1 1 1 1 . . . . . .
    . . 1 1 . . . . . . 1 1 . . . .
    . 1 . . . . . . . . . . 1 . . .
    . 1 . 1 1 . . . . 1 1 . 1 . . .
    1 . . 1 1 . . . . 1 1 . . 1 . .
    1 . . . . . . . . . . . . 1 . .
    1 . . . . . . . . . . . . 1 . .
    1 . . 1 . . . . . . 1 . . 1 . .
    1 . . . 1 . . . . 1 . . . 1 . .
    . 1 . . . 1 1 1 1 . . . 1 . . .
    . 1 . . . . . . . . . . 1 . . .
    . . 1 1 . . . . . . 1 1 . . . .
    . . . . 1 1 1 1 1 1 . . . . . .
    . . . . . . . . . . . . . . . .
    . . . . . . . . . . . . . . . .
`, 30, 20)
```

## See also

[show image](/reference/brick/show-image), [image dimension](/reference/brick/image-dimension), [clear screen](/reference/brick/clear-screen)
