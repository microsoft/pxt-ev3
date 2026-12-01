# clear Line

Clear a single line of text on the brick's screen.

```sig
brick.clearLine(1)
```

## Parameters

* **line**: the line [number](/types/number) on the screen to clear (`1` to `12`, starting at line `1`).

## Example

Show two lines of text on the screen, wait `2` seconds, and then clear only the first line.

```blocks
brick.showString("First line", 1);
brick.showString("Second line", 2);
pause(2000);
brick.clearLine(1);
```

## See also

[clear lines](/reference/brick/clear-lines), [clear screen](/reference/brick/clear-screen), [show string](/reference/brick/show-string)
