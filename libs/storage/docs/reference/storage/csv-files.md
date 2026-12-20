# CSV files

CSV (Comma-Separated Values) files store tabular data as plain text. Values are separated by commas or semicolons.

Use CSV files to save measurements, logs, sensor readings, or other data that can later be opened in spreadsheet applications.

## Creating a CSV file

```blocks
storage.internal.overwriteCSVHeaders("scores.csv", ["Time", "Score"])
```

## Writing headers

```blocks
storage.internal.appendCSVHeaders("scores.csv", ["Time", "Score"])
```

## Writing rows

```blocks
storage.internal.appendCSV("scores.csv", [10, 20])
```

## Reading rows

```blocks
let row = storage.internal.readCSVRow("scores.csv", 0)
```

## Reading cells

```blocks
let value = storage.internal.readCSVCell("scores.csv", 0, 1)
```

## Counting rows

```blocks
let rows = storage.internal.csvRowCount("scores.csv")
```

## Example

```blocks
storage.setCSVSeparator(CSVSeparator.Comma)
storage.internal.overwriteCSVHeaders("data.csv", ["Time", "Distance"])
storage.internal.appendCSV("data.csv", [1, 100])
let distance = storage.internal.readCSVCell("data.csv", 1, 1)
```

## Notes

* CSV files are stored as plain text.
* Creating a CSV file with **overwrite CSV headers** removes any existing contents.
* Unlike **append CSV headers**, **overwrite CSV headers** does not escape special characters (quotes, separators, or newlines) in header strings.
* The first row often contains column headers.
* Spreadsheet applications may use either commas or semicolons as separators depending on regional settings.
* Use **Set CSV separator** to select the separator used when reading and writing CSV files.
* CSV files are not displayed in the EV3 file browser.

## See also

* [Storage](/reference/storage)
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
