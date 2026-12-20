# File exists

Checks whether a file exists.

## Example

```blocks
if (storage.internal.exists("log.rtf")) {
    brick.printString("Found", 1)
}
```

## Parameters

### filename

The file name to check.

## Notes

* Returns `true` if the file exists on the EV3 brick, or `false` otherwise.
* In the browser simulator, `exists` always returns `true` because the virtual filesystem proxy initializes entries on access.

## See also

* [Storage](/reference/storage)
* [File size](/reference/storage/size)
* [Read file](/reference/storage/read)
* [Remove file](/reference/storage/remove)

```package
storage
```
