# Append file

Adds text to the end of a file.

## Example

```blocks
storage.internal.append("log.rtf", "New line")
```

## Parameters

### filename

The file name to append data to.

### data

The text to append.

## Notes

* The file is created automatically if it does not exist.
* Existing contents are preserved.
* `.rtf` files are visible in the EV3 file browser.

## See also

* [Storage](/reference/storage)
* [Append line](/reference/storage/append-line)
* [Overwrite file](/reference/storage/overwrite)
* [Read file](/reference/storage/read)

```package
storage
```
