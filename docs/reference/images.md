# Images

Create, draw, and transform monochrome images and graphics on the EV3 screen.

## Create

```cards
images._spriteImage(img`.`)
images.createImage(178, 128)
images.screenImage().clone()
image.getDimension(images.screenImage(), ImageDimension.Width)
```

## Draw

```cards
brick.drawImage(images.screenImage(), img`.`, 0, 0)
brick.drawLine(images.screenImage(), 0, 0, 10, 10, 1)
brick.drawRect(images.screenImage(), 0, 0, 20, 20, 1)
brick.fillRect(images.screenImage(), 0, 0, 20, 20)
brick.drawCircle(images.screenImage(), 10, 10, 5, 1)
brick.fillCircle(images.screenImage(), 10, 10, 5)
```

## Transform

```cards
images.screenImage().flipX()
images.screenImage().flipY()
images.screenImage().rotated(ImageRotation.Deg90)
images.screenImage().clear()
```

## See also

[sprite image](/reference/images/sprite-image),
[create image](/reference/images/create),
[clone](/reference/images/image/clone),
[get dimension](/reference/images/get-dimension),
[draw image](/reference/brick/draw-image),
[draw line](/reference/images/draw-line),
[draw rectangle](/reference/images/draw-rect),
[fill rectangle](/reference/images/fill-rect),
[draw circle](/reference/images/draw-circle),
[fill circle](/reference/images/fill-circle),
[flip horizontally](/reference/images/image/flip-x),
[flip vertically](/reference/images/image/flip-y),
[rotated](/reference/images/image/rotated),
[clear](/reference/images/clear)
