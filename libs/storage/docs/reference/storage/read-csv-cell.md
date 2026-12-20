# Read CSV cell

Reads a single cell from a CSV file as a string.

Before reading a CSV file, configure the separator that was used when the file was created.

## Example

```blocks
let value = storage.internal.readCSVCell("scores.csv", 0, 1)
```

## Parameters

### filename

The CSV file name.

### row

The zero-based row index (`0` is the first row).

### column

The zero-based column index (`0` is the first column).

## Notes

* Returns an empty string if `row` or `column` is negative or out of range.
* Calls `readCSVRow()` → `read()`, so on the EV3 brick a missing file is created empty.

## See also

* [Storage](/reference/storage)
* [CSV files](/reference/storage/csv-files)
* [Set CSV separator](/reference/storage/set-csv-separator)
* [Read CSV row](/reference/storage/read-csv-row)
* [CSV row count](/reference/storage/csv-row-count)

```package
storage
```
