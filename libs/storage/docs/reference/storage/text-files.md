# Text files

The Storage extension can be used to read and write text files.

## Writing a file

Use the `overwrite` block to create or overwrite a file.

```blocks
storage.internal.overwrite("notes.rtf", "Hello EV3")
```

## Appending text

Use `append` to add new text to the end of the file.

```blocks
storage.internal.append("notes.rtf", "New line")
```

## Reading a file

```blocks
let text = storage.internal.read("notes.rtf")
```

## Removing a file

```blocks
storage.internal.remove("notes.rtf")
```

## Checking if a file exists

```blocks
if (storage.internal.exists("notes.rtf")) {
    brick.printString("Found", 1)
}
```

## See also

* [Storage](/reference/storage)
* [Append text](/reference/storage/append)
* [Append line](/reference/storage/append-line)
* [Overwrite file](/reference/storage/overwrite)
* [Read file](/reference/storage/read)
* [File exists](/reference/storage/exists)
* [Remove file](/reference/storage/remove)

```package
storage
```
