# Append CSV

Appends a row of numeric CSV data to a file.

## Example

```blocks
storage.internal.appendCSV("data.csv", [10, 20, 30])
```

## Parameters

### filename

The CSV file name.

Example:

```typescript
"data.csv"
```

### data

Array of numeric values to append.

## Notes

* CSV values are separated using the currently selected CSV separator.
* Use `set CSV separator` to change the separator.
* `.csv` files are not displayed in the EV3 file browser.

## See also

* [Storage](/reference/storage)
* [CSV files](/reference/storage/csv-files)
* [Set CSV separator](/reference/storage/set-csv-separator)
* [Overwrite CSV headers](/reference/storage/overwrite-csv-headers)
* [Append CSV headers](/reference/storage/append-csv-headers)
* [Read CSV row](/reference/storage/read-csv-row)
* [CSV row count](/reference/storage/csv-row-count)

```package
storage
```
