# CSV row count

Returns the number of rows in a CSV file.

The first row is usually the header row and is included in the count.

## Example

```blocks
let rows = storage.internal.csvRowCount("data.csv")
brick.printNumber(rows, 1)
```

## Parameters

### filename

The CSV file name.

## Notes

* Returns `0` if the file is empty.
* A trailing empty line caused by a final CRLF is ignored.
* Calls `read()`, so on the EV3 brick a missing file is created empty.

## See also

* [Storage](/reference/storage)
* [CSV files](/reference/storage/csv-files)
* [Append CSV](/reference/storage/append-csv)
* [Read CSV row](/reference/storage/read-csv-row)
* [Read CSV cell](/reference/storage/read-csv-cell)

```package
storage
```
