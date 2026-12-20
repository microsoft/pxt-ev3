# Read file

Reads text from a file.

## Example

```blocks
let text = storage.internal.read("log.rtf")
```

## Parameters

### filename

The file name to read from.

## Notes

* Returns the file contents as text.
* If the file does not exist on the EV3 brick, an empty file is created (along with its parent directory if missing, single level only) and an empty string is returned. If the file cannot be created or opened, the brick panics with code `906`.

## See also

* [Storage](/reference/storage)
* [File exists](/reference/storage/exists)
* [File size](/reference/storage/size)
* [Append text](/reference/storage/append)
* [Overwrite file](/reference/storage/overwrite)

```package
storage
```
