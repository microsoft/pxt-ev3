# Clone

Create an independent copy of an image.

```sig
images.screenImage().clone()
```

Modifying the cloned copy does not change the original image.

## Returns

* a new [Image](/types/image) containing a copy of the pixels from `picture`.

## Example

Clone an arrow sprite, flip the copy horizontally, and draw both arrows on the screen.

```blocks
let arrow = img`
    . . 1 . . . . .
    . . 1 1 . . . .
    1 1 1 1 1 . . .
    . . 1 1 . . . .
    . . 1 . . . . .
`
let flipped = arrow.clone()
flipped.flipX()
brick.drawImage(images.screenImage(), arrow, 40, 50)
brick.drawImage(images.screenImage(), flipped, 100, 50)
```

## See also

[create image](/reference/images/create), [flip horizontally](/reference/images/image/flip-x), [flip vertically](/reference/images/image/flip-y)
