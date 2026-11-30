# Flip Horizontally

Mirror the pixels of an image horizontally (left to right).

```sig
images.screenImage().flipX()
```

This operation modifies the image in place. If you want to keep the original image unchanged, make a copy first with [clone](/reference/images/image/clone).

## Example

Flip an arrow sprite horizontally and draw it on the screen.

```blocks
let picture = img`
    . . 1 . . . . .
    . . 1 1 . . . .
    1 1 1 1 1 . . .
    . . 1 1 . . . .
    . . 1 . . . . .
`
picture.flipX()
brick.drawImage(images.screenImage(), picture, 60, 50)
```

## See also

[flip vertically](/reference/images/image/flip-y), [clone](/reference/images/image/clone), [clear](/reference/images/clear)
