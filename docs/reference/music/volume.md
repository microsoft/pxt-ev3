# volume

Get the current output volume of the sound synthesizer.

```sig
music.volume()
```

## Returns

* a [number](/types/number) representing the current volume level, from `0` (silent) to `100` (maximum volume).

## Example

Show the current sound volume on the brick screen, then set it to `75` and show the updated value.

```blocks
brick.showValue("before", music.volume(), 1)
music.setVolume(75)
brick.showValue("after", music.volume(), 2)
```

## See also

[set volume](/reference/music/set-volume), [play sound effect](/reference/music/play-sound-effect), [play tone](/reference/music/play-tone)
