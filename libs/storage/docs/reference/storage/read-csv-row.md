# Read CSV row

Reads a row from a CSV file as an array of strings.

Before reading a CSV file, configure the separator that was used when the file was created.

## Example

```blocks
let row = storage.internal.readCSVRow("scores.csv", 0)
```

## Parameters

### filename

The CSV file name.

### row

The zero-based row index to read (`0` is the first row).

## Notes

* Returns an empty array if `row` is negative, out of range, or the line is empty.
* Calls `read()`, so on the EV3 brick a missing file is created empty.

## See also

* [Storage](/reference/storage)
* [CSV files](/reference/storage/csv-files)
* [Set CSV separator](/reference/storage/set-csv-separator)
* [Read CSV cell](/reference/storage/read-csv-cell)
* [CSV row count](/reference/storage/csv-row-count)

```package
storage
```
