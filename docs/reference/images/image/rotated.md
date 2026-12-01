# Rotated

Return a new image rotated by `90°`, `180°`, or `-90°`.

```sig
images.screenImage().rotated(ImageRotation.Deg90)
```

This operation does not modify the original image.

## Parameters

* **deg**: the rotation angle (`90°`, `180°`, or `-90°`).

## Returns

* a new rotated [Image](/types/image).

## Example

Rotate an arrow sprite `90°` clockwise and draw both versions on the screen.

```blocks
let arrow = img`
    . . 1 . . . . .
    . . 1 1 . . . .
    1 1 1 1 1 . . .
    . . 1 1 . . . .
    . . 1 . . . . .
`
let turned = arrow.rotated(ImageRotation.Deg90)
brick.drawImage(images.screenImage(), arrow, 40, 50)
brick.drawImage(images.screenImage(), turned, 90, 50)
```

## See also

[flip horizontally](/reference/images/image/flip-x), [flip vertically](/reference/images/image/flip-y), [clone](/reference/images/image/clone)
