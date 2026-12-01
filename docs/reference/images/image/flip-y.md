# Flip Vertically

Mirror the pixels of an image vertically (top to bottom).

```sig
images.screenImage().flipY()
```

This operation modifies the image in place. If you want to keep the original image unchanged, make a copy first with [clone](/reference/images/image/clone).

## Example

Flip an arrow sprite vertically and draw it on the screen.

```blocks
let picture = img`
    . . 1 . . . . .
    . 1 1 1 . . . .
    1 1 1 1 1 . . .
    . . 1 . . . . .
    . . 1 . . . . .
`
picture.flipY()
brick.drawImage(images.screenImage(), picture, 60, 50)
```

## See also

[flip horizontally](/reference/images/image/flip-x), [clone](/reference/images/image/clone), [clear](/reference/images/clear)
