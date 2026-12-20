# Append CSV headers

Appends a row of CSV column headers to a file.

## Example

```blocks
storage.internal.appendCSVHeaders("data.csv", ["Name", "Score"])
```

## Parameters

### filename

The CSV file name.

Example:

```typescript
"data.csv"
```

### headers

Array of header names to append.

## Notes

* CSV values are separated using the currently selected CSV separator.
* Use `set CSV separator` to change the separator.
* `.csv` files are not displayed in the EV3 file browser.

## See also

* [Storage](/reference/storage)
* [CSV files](/reference/storage/csv-files)
* [Set CSV separator](/reference/storage/set-csv-separator)
* [Overwrite CSV headers](/reference/storage/overwrite-csv-headers)
* [Append CSV](/reference/storage/append-csv)

```package
storage
```
