# clear Lines

Clear multiple lines of text on the brick's screen.

```sig
brick.clearLines([1, 2, 3])
```

## Parameters

* **lines**: an [array](/types/array) of line numbers on the screen to clear (`1` to `12`, starting at line `1`).

## Example

Display four lines of text on the screen, pause for `2` seconds, and then clear lines `1` and `3`.

```blocks
brick.showString("Line 1", 1);
brick.showString("Line 2", 2);
brick.showString("Line 3", 3);
brick.showString("Line 4", 4);
pause(2000);
brick.clearLines([1, 3]);
```

## See also

[clear line](/reference/brick/clear-line), [clear screen](/reference/brick/clear-screen), [show string](/reference/brick/show-string)
