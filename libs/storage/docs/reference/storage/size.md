# File size

Returns the file size in bytes.

## Example

```blocks
let bytes = storage.internal.size("log.rtf")
```

## Parameters

### filename

The file name to inspect.

## Notes

* Returns the file size in bytes.
* Returns `-1` if the file does not exist on the EV3 brick.
* In the browser simulator, returns `0` for non-existent files.

## See also

* [Storage](/reference/storage)
* [File exists](/reference/storage/exists)
* [File limit](/reference/storage/limit)
* [Read file](/reference/storage/read)

```package
storage
```
