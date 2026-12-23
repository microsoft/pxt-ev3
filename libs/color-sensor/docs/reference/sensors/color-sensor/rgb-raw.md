# rgb Raw

Get the current raw red, green, and blue light values from the color sensor as an array.

```sig
sensors.color1.rgbRaw()
```

The sensor switches to raw RGB mode and returns an array of three numbers `[red, green, blue]`. These raw measurements are useful when you want finer color separation than the preset ``||sensors:color||`` values provide.

## Returns

* an [array](/types/array) of three [number](/types/number) values representing the raw `[red, green, blue]` readings.

## Example

Continuously read the raw RGB values from ``color 1`` and display them on the brick screen.

```blocks
forever(function () {
    let rgb = sensors.color1.rgbRaw()
    brick.showValue("red", rgb[0], 1)
    brick.showValue("green", rgb[1], 2)
    brick.showValue("blue", rgb[2], 3)
})
```

## See also

[color](/reference/sensors/color-sensor/color), [light](/reference/sensors/color-sensor/light)
