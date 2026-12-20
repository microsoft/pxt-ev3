# Overwrite CSV headers

Overwrites a CSV file and writes a new header row.

All existing contents of the file are removed before the headers are written.

## Example

```blocks
storage.internal.overwriteCSVHeaders("data.csv", ["Time", "Distance", "Speed"])
```

## Parameters

### filename

The CSV file name to overwrite.

### headers

Array of header names to write.

## Notes

* CSV values are separated using the currently selected CSV separator.
* Use `set CSV separator` to change the separator.
* Unlike **append CSV headers**, values are written directly without CSV quoting/escaping.
* `.csv` files are not displayed in the EV3 file browser.

## See also

* [Storage](/reference/storage)
* [CSV files](/reference/storage/csv-files)
* [Set CSV separator](/reference/storage/set-csv-separator)
* [Append CSV headers](/reference/storage/append-csv-headers)
* [Append CSV](/reference/storage/append-csv)

```package
storage
```
