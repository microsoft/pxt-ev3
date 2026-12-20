# Set CSV separator

Sets the separator character used for CSV files.

Different spreadsheet applications and regional settings may require different separators.

By default, a comma is used.

## Example

```blocks
storage.setCSVSeparator(CSVSeparator.Semicolon)
```

## Parameters

### sep

The CSV separator type.

Available values:

* `CSVSeparator.Comma`
* `CSVSeparator.Semicolon`

## Notes

* The separator affects:

  * `overwrite CSV headers`
  * `append CSV headers`
  * `append CSV`
  * `read CSV row`
  * `read CSV cell`
* Many European regional settings use semicolons instead of commas.

## See also

* [Storage](/reference/storage)
* [CSV files](/reference/storage/csv-files)
* [Overwrite CSV headers](/reference/storage/overwrite-csv-headers)
* [Append CSV headers](/reference/storage/append-csv-headers)
* [Append CSV](/reference/storage/append-csv)
* [Read CSV row](/reference/storage/read-csv-row)
* [Read CSV cell](/reference/storage/read-csv-cell)

```package
storage
```
