// Verify statusValue identity helper for all UsbSerialStatus values
control.assert(usbSerial.statusValue(UsbSerialStatus.Disconnected) == UsbSerialStatus.Disconnected, 1)
control.assert(usbSerial.statusValue(UsbSerialStatus.Searching) == UsbSerialStatus.Searching, 2)
control.assert(usbSerial.statusValue(UsbSerialStatus.Connected) == UsbSerialStatus.Connected, 3)
control.assert(usbSerial.statusValue(UsbSerialStatus.Error) == UsbSerialStatus.Error, 4)

control.assert(usbSerial.delimiters(UsbSerialDelimiters.NewLine) == "\n", 5)
control.assert(usbSerial.delimiters(UsbSerialDelimiters.Comma) == ",", 6)

let lastLine = ""

usbSerial.connect(UsbSerialBaudRate.Baud115200)

usbSerial.onDataReceived(usbSerial.delimiters(UsbSerialDelimiters.NewLine), function () {
    lastLine = usbSerial.readLine()
    console.log(lastLine)
})

usbSerial.onLineReceived(function (line) {
    lastLine = line
})

let connected = usbSerial.isConnected()
let st = usbSerial.status()
let info = usbSerial.deviceInfo()
let avail = usbSerial.available()
let polled = usbSerial.readLine()
let rawUntil = usbSerial.readUntil(usbSerial.delimiters(UsbSerialDelimiters.Comma))
let rawStr = usbSerial.readString()
let rawBufAll = usbSerial.readBuffer()
let rawBufN = usbSerial.readBuffer(8)

usbSerial.writeLine("hello")
usbSerial.writeNumber(42)
usbSerial.writeValue("x", 123)
usbSerial.writeString("raw")
usbSerial.writeNumbers([1, 2, 3])
usbSerial.writeBuffer(control.createBuffer(4))
usbSerial.clearBuffer()
usbSerial.disconnect()
