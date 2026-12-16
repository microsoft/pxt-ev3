/**
 * Connection status of the USB Serial host driver.
 */
const enum UsbSerialStatus {
    //% block="disconnected" blockIdentity=usbSerial.statusValue
    Disconnected = 0,
    //% block="searching" blockIdentity=usbSerial.statusValue
    Searching = 1,
    //% block="connected" blockIdentity=usbSerial.statusValue
    Connected = 2,
    //% block="error" blockIdentity=usbSerial.statusValue
    Error = 3
}

/**
 * Common baud rates for USB Serial devices.
 */
const enum UsbSerialBaudRate {
    //% block="115200"
    Baud115200 = 115200,
    //% block="57600"
    Baud57600 = 57600,
    //% block="38400"
    Baud38400 = 38400,
    //% block="19200"
    Baud19200 = 19200,
    //% block="9600"
    Baud9600 = 9600
}

/**
 * Standard delimiters for reading and receiving USB Serial data.
 */
const enum UsbSerialDelimiters {
    //% block="new line (\\n)"
    NewLine = 10,
    //% block=","
    Comma = 44,
    //% block="$"
    Dollar = 36,
    //% block=":"
    Colon = 58,
    //% block="."
    Fullstop = 46,
    //% block="#"
    Hash = 35,
    //% block="carriage return (\\r)"
    CarriageReturn = 13,
    //% block="space"
    Space = 32,
    //% block="tab (\\t)"
    Tab = 9,
    //% block="|"
    Pipe = 124,
    //% block=";"
    SemiColon = 59
}

/**
 * USB Host Serial communication for external USB CDC ACM and USB-UART devices.
 */
//% block="USB Serial"
//% color="#671F81"
//% icon="\uf287"
//% weight=15
//% advanced=true
//% blockGap=8
//% groups='["Write", "Read", "Configuration"]'
//% help=usb-serial
namespace usbSerial {

    /**
     * Write a line of text followed by a newline character to the connected USB Serial device.
     * @param text text to send, eg: ""
     */
    //% blockId=usb_serial_write_line
    //% block="USB serial write line $text"
    //% weight=90
    //% blockGap=8
    //% group="Write"
    //% help=usb-serial/write-line
    export function writeLine(text: string): void {
        writeString(text + "\n");
    }

    /**
     * Write a number to the connected USB Serial device.
     * @param value number to write, eg: 0
     */
    //% blockId=usb_serial_write_number
    //% block="USB serial write number $value"
    //% weight=89
    //% blockGap=8
    //% group="Write"
    //% help=usb-serial/write-number
    export function writeNumber(value: number): void {
        writeString(value.toString());
    }

    /**
     * Write a name:value pair as a line of text to the connected USB Serial device.
     * @param name name of the value stream, eg: "x"
     * @param value number to write, eg: 0
     */
    //% blockId=usb_serial_write_value
    //% block="USB serial write value $name|= $value"
    //% weight=88
    //% blockGap=8
    //% group="Write"
    //% name.defl="x"
    //% help=usb-serial/write-value
    export function writeValue(name: string, value: number): void {
        if (name) {
            writeString(name + ":");
        }
        writeLine(value.toString());
    }

    /**
     * Write text to the connected USB Serial device.
     * @param text text to send, eg: ""
     */
    //% blockId=usb_serial_write_string
    //% block="USB serial write string $text"
    //% shim=usbSerial::writeString
    //% weight=87
    //% blockGap=8
    //% group="Write"
    //% help=usb-serial/write-string
    export function writeString(text: string): void {
        return;
    }

    /**
     * Write an array of numbers as a comma-separated line to the connected USB Serial device.
     * @param values array of numbers to write, eg: [0, 1]
     */
    //% blockId=usb_serial_write_numbers
    //% block="USB serial write numbers $values"
    //% weight=86
    //% group="Write"
    //% inlineInputMode=inline
    //% help=usb-serial/write-numbers
    export function writeNumbers(values: number[]): void {
        if (!values || values.length === 0) return;
        let out = "";
        for (let i = 0; i < values.length; i++) {
            if (i > 0) out += ",";
            out += values[i].toString();
        }
        writeLine(out);
    }

    /**
     * Read one newline-terminated line from USB Serial without blocking (returns empty string if no complete line yet).
     */
    //% blockId=usb_serial_read_line
    //% block="USB serial read line"
    //% weight=70
    //% blockGap=8
    //% group="Read"
    //% help=usb-serial/read-line
    export function readLine(): string {
        return readUntil("\n");
    }

    /**
     * Read text from USB Serial up to the specified delimiter without blocking (returns empty string if delimiter not received yet).
     * @param delimiter delimiter character
     */
    //% blockId=usb_serial_read_until
    //% block="USB serial read until $delimiter"
    //% shim=usbSerial::readUntil
    //% weight=69
    //% group="Read"
    //% delimiter.shadow=usb_serial_delimiter_conv
    //% help=usb-serial/read-until
    export function readUntil(delimiter: string): string {
        return "";
    }

    //% shim=usbSerial::_registerDelimiterHandler
    function _registerDelimiterHandler(delimiter: string): number {
        return -1;
    }

    /**
     * Run code when data ending with the specified delimiter is received over USB Serial.
     * @param delimiter delimiter character
     * @param handler code to run when the delimiter arrives
     */
    //% blockId=usb_serial_on_data_received
    //% block="USB serial on data received $delimiter"
    //% weight=68
    //% group="Read"
    //% delimiter.shadow=usb_serial_delimiter_conv
    //% help=usb-serial/on-data-received
    export function onDataReceived(delimiter: string, handler: () => void): void {
        const evSrc = _registerDelimiterHandler(delimiter);
        if (evSrc < 0) return;
        control.onEvent(evSrc, 1, handler);
    }

    /**
     * Read and remove all currently buffered bytes from USB Serial as text.
     */
    //% blockId=usb_serial_read_string
    //% block="USB serial read string"
    //% shim=usbSerial::readString
    //% weight=67
    //% group="Read"
    //% help=usb-serial/read-string
    export function readString(): string {
        return "";
    }

    /**
     * Return the corresponding delimiter string.
     * @param del standard delimiter
     */
    //% blockId="usb_serial_delimiter_conv"
    //% block="%del"
    //% weight=1
    //% blockHidden=true
    export function delimiters(del: UsbSerialDelimiters): string {
        return String.fromCharCode(del as number);
    }

    /**
     * Connect to a USB Serial device on the EV3 USB-A Host port at the given baud rate.
     * @param baudRate serial baud rate, eg: UsbSerialBaudRate.Baud115200
     */
    //% blockId=usb_serial_connect
    //% block="connect USB serial at $baudRate baud"
    //% shim=usbSerial::connect
    //% weight=50
    //% blockGap=8
    //% group="Configuration"
    //% baudRate.defl=UsbSerialBaudRate.Baud115200
    //% help=usb-serial/connect
    export function connect(baudRate: UsbSerialBaudRate = UsbSerialBaudRate.Baud115200): void {
        return;
    }

    /**
     * Returns true if a USB Serial device is currently connected.
     */
    //% blockId=usb_serial_is_connected
    //% block="USB serial connected"
    //% shim=usbSerial::isConnected
    //% weight=48
    //% group="Configuration"
    //% help=usb-serial/is-connected
    export function isConnected(): boolean {
        return false;
    }

    /**
     * Write raw bytes to the connected USB Serial device.
     * @param buf byte buffer to send
     */
    //% blockId=usb_serial_write_buffer
    //% block="USB serial write buffer $buf"
    //% shim=usbSerial::writeBuffer
    //% weight=90
    //% blockGap=8
    //% subcategory="more"
    //% group="Write"
    //% help=usb-serial/write-buffer
    export function writeBuffer(buf: Buffer): void {
        return;
    }

    /**
     * Read bytes from the USB Serial receive buffer as a Buffer (0 reads all available bytes).
     * @param length max number of bytes to read (0 for all), eg: 0
     */
    //% blockId=usb_serial_read_buffer
    //% block="USB serial read buffer $length"
    //% shim=usbSerial::readBuffer
    //% weight=85
    //% blockGap=8
    //% subcategory="more"
    //% group="Read"
    //% length.defl=0
    //% help=usb-serial/read-buffer
    export function readBuffer(length: number = 0): Buffer {
        return control.createBuffer(0);
    }

    /**
     * Returns the number of unread bytes in the USB Serial receive buffer.
     */
    //% blockId=usb_serial_available
    //% block="USB serial bytes available"
    //% shim=usbSerial::available
    //% weight=80
    //% blockGap=8
    //% subcategory="more"
    //% group="Read"
    //% help=usb-serial/available
    export function available(): number {
        return 0;
    }

    /**
     * Discard all unread bytes in the USB Serial receive buffer.
     */
    //% blockId=usb_serial_clear_buffer
    //% block="clear USB serial buffer"
    //% shim=usbSerial::clearBuffer
    //% weight=75
    //% blockGap=8
    //% subcategory="more"
    //% group="Read"
    //% help=usb-serial/clear-buffer
    export function clearBuffer(): void {
        return;
    }

    //% shim=usbSerial::_hasLine
    function _hasLine(): boolean {
        return false;
    }

    /**
     * Run code whenever a newline-terminated line arrives over USB Serial.
     * @param handler code to run with the received line
     */
    //% blockId=usb_serial_on_line_received
    //% block="on USB serial line received $line"
    //% weight=70
    //% subcategory="more"
    //% group="Read"
    //% draggableParameters=reporter
    //% help=usb-serial/on-line-received
    export function onLineReceived(handler: (line: string) => void): void {
        const evSrc = _registerDelimiterHandler("\n");
        if (evSrc < 0) return;
        control.onEvent(evSrc, 1, () => {
            while (_hasLine()) {
                handler(readLine());
            }
        });
    }

    /**
     * Disconnect from the currently open USB Serial device and pause auto-reconnect.
     */
    //% blockId=usb_serial_disconnect
    //% block="disconnect USB serial"
    //% shim=usbSerial::disconnect
    //% weight=50
    //% blockGap=8
    //% subcategory="more"
    //% group="Configuration"
    //% help=usb-serial/disconnect
    export function disconnect(): void {
        return;
    }

    /**
     * Returns the current status of the USB Serial driver.
     */
    //% blockId=usb_serial_status
    //% block="USB serial status"
    //% shim=usbSerial::status
    //% weight=45
    //% blockGap=8
    //% subcategory="more"
    //% group="Configuration"
    //% help=usb-serial/status
    export function status(): UsbSerialStatus {
        return UsbSerialStatus.Disconnected;
    }

    /**
     * A USB Serial status value.
     * @param status the status value, eg: UsbSerialStatus.Connected
     */
    //% blockId=usb_serial_status_value
    //% block="USB serial status $status"
    //% shim=TD_ID
    //% weight=44
    //% blockGap=8
    //% subcategory="more"
    //% group="Configuration"
    //% help=usb-serial/status
    export function statusValue(status: UsbSerialStatus): UsbSerialStatus {
        return status;
    }

    /**
     * Returns diagnostic information or VID:PID for the last USB Serial connection attempt.
     */
    //% blockId=usb_serial_device_info
    //% block="USB serial device info"
    //% shim=usbSerial::deviceInfo
    //% weight=40
    //% subcategory="more"
    //% group="Configuration"
    //% help=usb-serial/device-info
    export function deviceInfo(): string {
        return "";
    }
}
