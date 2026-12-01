# Sprite Image

An image literal or asset created with the pixel art editor.

```sig
images._spriteImage(img`.`)
```

Click on the image slot in the block to open the pixel art editor and draw monochrome graphics, or choose a built-in image from the gallery or "My Assets".

## Returns

* an [Image](/types/image) containing the sprite pixel data.

## Example

Store a custom smiley image in a variable and draw it on the screen.

```blocks
let smiley = img`
    . . 1 1 1 1 . .
    . 1 . . . . 1 .
    1 . 1 . . 1 . 1
    1 . . . . . . 1
    1 . 1 . . 1 . 1
    1 . . 1 1 . . 1
    . 1 . . . . 1 .
    . . 1 1 1 1 . .
`
brick.drawImage(images.screenImage(), smiley, 20, 20)
```

## See also

[create image](/reference/images/create), [draw image](/reference/brick/draw-image)
