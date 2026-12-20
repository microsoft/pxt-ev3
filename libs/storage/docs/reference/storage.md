# Storage

The Storage extension provides file access for the EV3 brick, including temporary, internal, and external storage.

## Read

```cards
storage.internal.exists("data.rtf")
storage.internal.size("data.rtf")
storage.internal.read("data.rtf")
```

## Write

```cards
storage.internal.overwrite("data.rtf", "Hello")
storage.internal.append("data.rtf", "Hello")
storage.internal.appendLine("data.rtf", "Hello")
```

## Manage

```cards
storage.internal.limit("data.rtf", 1024)
storage.internal.remove("data.rtf")
```

## CSV (Extra)

```cards
storage.internal.overwriteCSVHeaders("data.csv", ["Time", "Distance"])
storage.internal.appendCSVHeaders("data.csv", ["Time", "Distance"])
storage.internal.appendCSV("data.csv", [1, 100])
storage.internal.readCSVRow("data.csv", 0)
storage.internal.readCSVCell("data.csv", 0, 1)
storage.internal.csvRowCount("data.csv")
storage.setCSVSeparator(CSVSeparator.Comma)
```

## Storage locations

| Instance            | Path on EV3                           | Description                                                         |
| ------------------- | ------------------------------------- | ------------------------------------------------------------------- |
| `storage.temporary` | `/tmp/logs/`                          | Files stored in temporary memory and removed when the EV3 restarts. |
| `storage.internal`  | `/home/root/lms2012/prjs/BrkProg_SAVE/` (or `prjs/<path>` / absolute path) | Files stored in the EV3 internal file system. |
| `storage.external`  | `/media/card/`                        | Files stored on the SD card.                                        |

## File paths

### Temporary storage

Temporary files are stored in `/tmp/logs/` in memory and are automatically removed when the EV3 restarts. A leading `/` is stripped before prefixing `/tmp/logs/`.

Example:

```blocks
storage.temporary.append("log.rtf", "Hello")
```

### Internal storage

Files are stored in the EV3 internal file system.

A file name without a path is automatically stored in:

```text
/home/root/lms2012/prjs/BrkProg_SAVE/
```

Example:

```text
data.rtf → /home/root/lms2012/prjs/BrkProg_SAVE/data.rtf
```

A relative path is stored inside the EV3 projects directory:

```text
Logs/data.rtf → /home/root/lms2012/prjs/Logs/data.rtf
```

Absolute Linux paths are used without modification:

```text
/home/root/data.rtf → /home/root/data.rtf
```

When creating a missing file, only a single parent directory level is created automatically (directory creation is not recursive).

### External storage

Files are stored on the SD card in `/media/card/`. A leading `/` is stripped before prefixing `/media/card/`.

Example:

```blocks
storage.external.append("data.rtf", "Hello")
```

## File formats

### Text files

For files that should be visible and readable in the EV3 interface, use the `.rtf` extension.

Example:

```text
notes.rtf
```

### CSV files

CSV files can be used to store tabular data.

Example:

```text
data.csv
```

The EV3 file browser does not display CSV files.

## Automatic console logging

When the `storage` package is loaded, it automatically removes `console.txt` from `storage.temporary` and registers a listener that appends all `console` output to `storage.temporary` (`console.txt`), rotating the file with a `65536`-byte limit via `limit()`.

## TypeScript buffer methods

In addition to the block APIs above, each `storage.Storage` instance exposes the following TypeScript methods:

* `appendBuffer(filename: string, data: Buffer): void` — append raw bytes to a new or existing file.
* `overwriteWithBuffer(filename: string, data: Buffer): void` — replace file contents with raw bytes.
* `readAsBuffer(filename: string): Buffer` — read file contents as a `Buffer` (creates an empty file if it does not exist).
* `dirname(filename: string): string` — return the directory portion of `filename`.

## Simulator support

Some file operations behave differently in the browser simulator:

* `exists(filename)` always returns `true` in the simulator because the simulator `mmapRegistry` proxy creates a virtual file entry on access.
* `size(filename)` returns `0` for non-existent files in the simulator (on a real EV3 brick it returns `-1`).
* Directories are simulated flat in memory, and large files may behave differently than on real hardware.

Always test important storage code on a real EV3 brick.

## See also

* [Text files](/reference/storage/text-files)
* [CSV files](/reference/storage/csv-files)
* [Append text](/reference/storage/append)
* [Append line](/reference/storage/append-line)
* [Overwrite file](/reference/storage/overwrite)
* [Read file](/reference/storage/read)
* [File exists](/reference/storage/exists)
* [File size](/reference/storage/size)
* [File limit](/reference/storage/limit)
* [Remove file](/reference/storage/remove)
* [Set CSV separator](/reference/storage/set-csv-separator)
* [Overwrite CSV headers](/reference/storage/overwrite-csv-headers)
* [Append CSV headers](/reference/storage/append-csv-headers)
* [Append CSV](/reference/storage/append-csv)
* [Read CSV row](/reference/storage/read-csv-row)
* [Read CSV cell](/reference/storage/read-csv-cell)
* [CSV row count](/reference/storage/csv-row-count)

```package
storage
```
