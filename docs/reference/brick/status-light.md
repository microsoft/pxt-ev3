# status Light

Get the current light pattern of the brick status light.

```sig
brick.statusLight()
```

## Returns

* a `StatusLight` value representing the current pattern shown on the brick status light.

## Example

Set the brick status light to green, then check the current pattern and show its numeric value on the screen.

```typescript
brick.setStatusLight(StatusLight.Green)
brick.showValue("light", brick.statusLight(), 1)
```

## See also

[set light](/reference/brick/set-status-light)
